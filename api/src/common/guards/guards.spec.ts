import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { createHmac } from 'node:crypto';
import { UserRole } from '../../modules/users/user.entity';
import { AppException } from '../errors/app.exception';
import { JwtAuthGuard } from './jwt-auth.guard';
import { RolesGuard } from './roles.guard';

const SECRET = 'server-only-secret';

const contextFor = (request: Partial<Request>): ExecutionContext =>
  ({
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => undefined,
    getClass: () => undefined,
  }) as unknown as ExecutionContext;

const reflectorReturning = (value: unknown): Reflector =>
  ({ getAllAndOverride: jest.fn().mockReturnValue(value) }) as unknown as Reflector;

const requestWithToken = (token?: string): Partial<Request> => ({
  header: ((name: string) =>
    name === 'authorization' && token ? `Bearer ${token}` : undefined) as Request['header'],
});

/** A token signed with a secret the attacker chose, as the original requirement would allow. */
const forgeToken = (secret: string): string => {
  const encode = (o: object): string => Buffer.from(JSON.stringify(o)).toString('base64url');
  const body = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: 1, email: 'x', role: 'admin' })}`;
  return `${body}.${createHmac('sha256', secret).update(body).digest('base64url')}`;
};

const errorCode = async (fn: () => unknown): Promise<string | undefined> => {
  try {
    await fn();
    return undefined;
  } catch (error) {
    return error instanceof AppException ? error.code : 'OTHER';
  }
};

describe('JwtAuthGuard', () => {
  const jwt = new JwtService({
    secret: SECRET,
    signOptions: { algorithm: 'HS256', expiresIn: '8h' },
  });
  const guard = new JwtAuthGuard(reflectorReturning(false), jwt);

  it('rejects a request without token (401)', async () => {
    expect(await errorCode(() => guard.canActivate(contextFor(requestWithToken())))).toBe(
      'AUTH_UNAUTHORIZED'
    );
  });

  it('rejects a token signed with any secret other than the server one (401)', async () => {
    const forged = forgeToken('x');
    expect(await errorCode(() => guard.canActivate(contextFor(requestWithToken(forged))))).toBe(
      'AUTH_UNAUTHORIZED'
    );
  });

  it('tells the client to use the Authorization header when the token comes in the body (401)', async () => {
    const request = { ...requestWithToken(), body: { token: 'eyJhbGciOi' } };
    expect(await errorCode(() => guard.canActivate(contextFor(request)))).toBe(
      'AUTH_TOKEN_IN_BODY'
    );
  });

  it('rejects an expired token (401)', async () => {
    const expired = await jwt.signAsync({ sub: 1, email: 'a', role: 'admin' }, { expiresIn: -10 });
    expect(await errorCode(() => guard.canActivate(contextFor(requestWithToken(expired))))).toBe(
      'AUTH_UNAUTHORIZED'
    );
  });

  it('accepts a valid token and attaches the user', async () => {
    const token = await jwt.signAsync({ sub: 7, email: 'manager@prueba.local', role: 'manager' });
    const request = requestWithToken(token);
    await expect(guard.canActivate(contextFor(request))).resolves.toBe(true);
    expect(request.user).toEqual({ id: 7, email: 'manager@prueba.local', role: 'manager' });
  });

  it('lets @Public() routes through without a token', async () => {
    const publicGuard = new JwtAuthGuard(reflectorReturning(true), jwt);
    await expect(publicGuard.canActivate(contextFor(requestWithToken()))).resolves.toBe(true);
  });
});

describe('RolesGuard', () => {
  const user = (role: UserRole): Partial<Request> => ({
    user: { id: 1, email: 'x', role },
  });

  it('blocks a manager on admin-only routes (403)', async () => {
    const guard = new RolesGuard(reflectorReturning(['admin']));
    expect(await errorCode(() => guard.canActivate(contextFor(user('manager'))))).toBe(
      'AUTH_FORBIDDEN'
    );
  });

  it('lets an admin through admin-only routes', () => {
    const guard = new RolesGuard(reflectorReturning(['admin']));
    expect(guard.canActivate(contextFor(user('admin')))).toBe(true);
  });

  it('lets any authenticated role through routes without @Roles()', () => {
    const guard = new RolesGuard(reflectorReturning(undefined));
    expect(guard.canActivate(contextFor(user('manager')))).toBe(true);
  });
});
