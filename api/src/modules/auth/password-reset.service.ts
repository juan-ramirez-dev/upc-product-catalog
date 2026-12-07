import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomBytes } from 'node:crypto';
import { DataSource, MoreThan, Repository } from 'typeorm';
import { AppException } from '../../common/errors/app.exception';
import { AppConfig } from '../../config/configuration';
import { MailService } from '../mail/mail.service';
import { hashPassword } from '../users/password';
import { User } from '../users/user.entity';
import { UsersService } from '../users/users.service';
import { PasswordResetToken } from './password-reset-token.entity';

export const RESET_TOKEN_TTL_MINUTES = 30;
/** A user cannot get a new email before this, so the endpoint cannot be used to flood an inbox. */
export const RESET_REQUEST_COOLDOWN_MS = 60_000;

export const hashResetToken = (token: string): string =>
  createHash('sha256').update(token).digest('hex');

@Injectable()
export class PasswordResetService {
  private readonly logger = new Logger(PasswordResetService.name);

  constructor(
    private readonly usersService: UsersService,
    @InjectRepository(PasswordResetToken) private readonly tokens: Repository<PasswordResetToken>,
    private readonly dataSource: DataSource,
    private readonly mailService: MailService,
    private readonly config: ConfigService<AppConfig, true>
  ) {}

  /**
   * Same outcome for every email (the controller always answers 202), so the response never
   * reveals which emails are registered. The email is sent in the background for the same reason:
   * an existing user must not make the response slower.
   */
  async requestReset(email: string, requestId: string): Promise<void> {
    const user = await this.usersService.findByEmail(email);
    if (!user) {
      this.logger.log({ requestId, msg: 'Password reset requested for an unknown email' });
      return;
    }

    const recent = await this.tokens.exists({
      where: {
        userId: user.id,
        createdAt: MoreThan(new Date(Date.now() - RESET_REQUEST_COOLDOWN_MS)),
      },
    });
    if (recent) {
      this.logger.log({ requestId, userId: user.id, msg: 'Password reset throttled (cooldown)' });
      return;
    }

    const token = randomBytes(32).toString('base64url');
    await this.tokens.insert({
      userId: user.id,
      tokenHash: hashResetToken(token),
      expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MINUTES * 60_000),
    });

    const webOrigin = this.config.get('webOrigin', { infer: true });
    const link = `${webOrigin}/reset-password?token=${token}`;
    void this.mailService
      .sendPasswordReset(user.email, link, RESET_TOKEN_TTL_MINUTES)
      .then(() => this.logger.log({ requestId, userId: user.id, msg: 'Password reset email sent' }))
      .catch((error: unknown) =>
        this.logger.error({
          requestId,
          userId: user.id,
          code: 'MAIL_SEND_FAILED',
          detail: error instanceof Error ? error.message : String(error),
        })
      );
  }

  /**
   * Consumes the token atomically (a single UPDATE … WHERE used_at IS NULL AND expires_at > now()),
   * so the same link can never be used twice, even by two requests at the same time.
   */
  async resetPassword(token: string, password: string): Promise<void> {
    const passwordHash = await hashPassword(password);

    await this.dataSource.transaction(async (manager) => {
      const consumed = await manager
        .createQueryBuilder()
        .update(PasswordResetToken)
        .set({ usedAt: () => 'now()' })
        .where('token_hash = :tokenHash', { tokenHash: hashResetToken(token) })
        .andWhere('used_at IS NULL')
        .andWhere('expires_at > now()')
        .returning('user_id')
        .execute();

      const userId = (consumed.raw as { user_id: number }[])[0]?.user_id;
      if (userId === undefined) {
        throw new AppException('AUTH_RESET_TOKEN_INVALID');
      }

      await manager.update(User, { id: userId }, { passwordHash });
      // Any other link the user requested stops working too.
      await manager
        .createQueryBuilder()
        .update(PasswordResetToken)
        .set({ usedAt: () => 'now()' })
        .where('user_id = :userId', { userId })
        .andWhere('used_at IS NULL')
        .execute();
    });
  }
}
