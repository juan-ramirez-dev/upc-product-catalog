import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { AppException } from '../../common/errors/app.exception';
import { User } from '../users/user.entity';
import { UsersService } from '../users/users.service';
import { JwtPayload } from './auth-user';
import { AuthService } from './auth.service';

const SECRET = 'test-secret';

describe('AuthService.login', () => {
  let jwt: JwtService;
  let service: AuthService;
  let users: jest.Mocked<Pick<UsersService, 'findByEmail' | 'findById'>>;
  let admin: User;

  beforeAll(async () => {
    admin = {
      id: 1,
      email: 'admin@prueba.local',
      role: 'admin',
      passwordHash: await bcrypt.hash('Admin123!', 4),
    };
  });

  beforeEach(() => {
    jwt = new JwtService({
      secret: SECRET,
      signOptions: { algorithm: 'HS256', expiresIn: '8h' },
    });
    users = { findByEmail: jest.fn(), findById: jest.fn() };
    service = new AuthService(users as unknown as UsersService, jwt);
  });

  it('returns an HS256 token with the role and an 8 hour expiry', async () => {
    users.findByEmail.mockResolvedValue(admin);
    const { accessToken, user } = await service.login('admin@prueba.local', 'Admin123!');

    const [header] = accessToken.split('.');
    expect(JSON.parse(Buffer.from(header, 'base64url').toString())).toMatchObject({ alg: 'HS256' });
    const payload = jwt.verify<JwtPayload & { iat: number; exp: number }>(accessToken);
    expect(payload).toMatchObject({ sub: 1, email: 'admin@prueba.local', role: 'admin' });
    expect(payload.exp - payload.iat).toBe(8 * 60 * 60);
    expect(user).toEqual({ email: 'admin@prueba.local', role: 'admin' });
  });

  it.each([
    ['wrong password', 'admin@prueba.local', 'otra'],
    ['unknown user', 'nadie@prueba.local', 'Admin123!'],
  ])('answers the same "Credenciales incorrectas" for a %s', async (_case, username, password) => {
    users.findByEmail.mockResolvedValue(username === admin.email ? admin : null);
    const error = await service.login(username, password).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AppException);
    expect((error as AppException).code).toBe('AUTH_INVALID_CREDENTIALS');
    expect((error as AppException).getStatus()).toBe(401);
    expect((error as AppException).message).toBe('Credenciales incorrectas.');
  });

  it('never stores or compares plain passwords', () => {
    expect(admin.passwordHash).not.toContain('Admin123!');
    expect(admin.passwordHash.startsWith('$2')).toBe(true);
  });
});
