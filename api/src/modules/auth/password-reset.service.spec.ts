import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import { DataSource, Repository } from 'typeorm';
import { AppException } from '../../common/errors/app.exception';
import { AppConfig } from '../../config/configuration';
import { MailService } from '../mail/mail.service';
import { User } from '../users/user.entity';
import { UsersService } from '../users/users.service';
import { PasswordResetToken } from './password-reset-token.entity';
import {
  hashResetToken,
  PasswordResetService,
  RESET_TOKEN_TTL_MINUTES,
} from './password-reset.service';

const manager: User = {
  id: 2,
  email: 'manager@prueba.local',
  role: 'manager',
  passwordHash: 'old-hash',
};

interface QueryBuilderMock {
  update: jest.Mock;
  set: jest.Mock;
  where: jest.Mock;
  andWhere: jest.Mock;
  returning: jest.Mock;
  execute: jest.Mock;
}

/** Minimal chainable stand-in for TypeORM's update query builder. */
const queryBuilder = (raw: unknown[]): QueryBuilderMock => {
  const qb = {} as QueryBuilderMock;
  for (const method of ['update', 'set', 'where', 'andWhere', 'returning'] as const) {
    qb[method] = jest.fn(() => qb);
  }
  qb.execute = jest.fn(() => Promise.resolve({ raw }));
  return qb;
};

const flush = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

describe('PasswordResetService', () => {
  let users: { findByEmail: jest.Mock };
  let tokens: { exists: jest.Mock; insert: jest.Mock };
  let mail: { sendPasswordReset: jest.Mock };
  let entityManager: { createQueryBuilder: jest.Mock; update: jest.Mock };
  let service: PasswordResetService;

  beforeEach(() => {
    users = { findByEmail: jest.fn() };
    tokens = { exists: jest.fn().mockResolvedValue(false), insert: jest.fn() };
    mail = { sendPasswordReset: jest.fn().mockResolvedValue(undefined) };
    entityManager = { createQueryBuilder: jest.fn(), update: jest.fn() };
    const dataSource = {
      transaction: jest.fn((work: (m: typeof entityManager) => Promise<void>) =>
        work(entityManager)
      ),
    };
    const config = { get: jest.fn(() => 'http://localhost:3001') };
    service = new PasswordResetService(
      users as unknown as UsersService,
      tokens as unknown as Repository<PasswordResetToken>,
      dataSource as unknown as DataSource,
      mail as unknown as MailService,
      config as unknown as ConfigService<AppConfig, true>
    );
  });

  describe('requestReset', () => {
    it('does nothing visible for an unknown email (no token, no email)', async () => {
      users.findByEmail.mockResolvedValue(null);
      await expect(service.requestReset('nadie@prueba.local', 'req-1')).resolves.toBeUndefined();
      expect(tokens.insert).not.toHaveBeenCalled();
      expect(mail.sendPasswordReset).not.toHaveBeenCalled();
    });

    it('stores only the hash of the token and emails the link with the token', async () => {
      users.findByEmail.mockResolvedValue(manager);
      await service.requestReset(manager.email, 'req-2');
      await flush();

      const [to, link, minutes] = mail.sendPasswordReset.mock.calls[0] as [string, string, number];
      expect(to).toBe('manager@prueba.local');
      expect(minutes).toBe(RESET_TOKEN_TTL_MINUTES);
      const token = new URL(link).searchParams.get('token')!;
      expect(link.startsWith('http://localhost:3001/reset-password?token=')).toBe(true);
      expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);

      const stored = (tokens.insert.mock.calls[0] as [Partial<PasswordResetToken>])[0];
      expect(stored.userId).toBe(2);
      expect(stored.tokenHash).toBe(hashResetToken(token));
      expect(stored.tokenHash).not.toContain(token);
      const minutesLeft = (stored.expiresAt!.getTime() - Date.now()) / 60_000;
      expect(minutesLeft).toBeGreaterThan(29);
      expect(minutesLeft).toBeLessThanOrEqual(30);
    });

    it('does not send another email during the 1 minute cooldown', async () => {
      users.findByEmail.mockResolvedValue(manager);
      tokens.exists.mockResolvedValue(true);
      await service.requestReset(manager.email, 'req-3');
      expect(tokens.insert).not.toHaveBeenCalled();
      expect(mail.sendPasswordReset).not.toHaveBeenCalled();
    });

    it('still answers normally if the email cannot be sent', async () => {
      users.findByEmail.mockResolvedValue(manager);
      mail.sendPasswordReset.mockRejectedValue(new Error('SMTP down'));
      await expect(service.requestReset(manager.email, 'req-4')).resolves.toBeUndefined();
      await flush();
    });
  });

  describe('resetPassword', () => {
    const token = 'A'.repeat(43);

    it('rejects a token that does not exist, was used or expired (400)', async () => {
      entityManager.createQueryBuilder.mockReturnValue(queryBuilder([]));
      const error = await service
        .resetPassword(token, 'NuevaClave1')
        .catch((e: unknown) => e as AppException);
      expect(error).toBeInstanceOf(AppException);
      expect((error as AppException).code).toBe('AUTH_RESET_TOKEN_INVALID');
      expect((error as AppException).getStatus()).toBe(400);
      expect(entityManager.update).not.toHaveBeenCalled();
    });

    it('consumes the token, stores a bcrypt hash and invalidates the other links', async () => {
      const consume = queryBuilder([{ user_id: 2 }]);
      const invalidateOthers = queryBuilder([]);
      entityManager.createQueryBuilder
        .mockReturnValueOnce(consume)
        .mockReturnValueOnce(invalidateOthers);

      await service.resetPassword(token, 'NuevaClave1');

      expect(consume.where).toHaveBeenCalledWith('token_hash = :tokenHash', {
        tokenHash: hashResetToken(token),
      });
      expect(consume.andWhere).toHaveBeenCalledWith('used_at IS NULL');
      expect(consume.andWhere).toHaveBeenCalledWith('expires_at > now()');

      const [entity, where, changes] = entityManager.update.mock.calls[0] as [
        unknown,
        { id: number },
        { passwordHash: string },
      ];
      expect(entity).toBe(User);
      expect(where).toEqual({ id: 2 });
      expect(changes.passwordHash).not.toBe('NuevaClave1');
      expect(await bcrypt.compare('NuevaClave1', changes.passwordHash)).toBe(true);

      expect(invalidateOthers.where).toHaveBeenCalledWith('user_id = :userId', { userId: 2 });
    });
  });
});
