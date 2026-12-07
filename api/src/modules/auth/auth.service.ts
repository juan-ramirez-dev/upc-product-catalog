import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { AppException } from '../../common/errors/app.exception';
import { BCRYPT_ROUNDS } from '../users/password';
import { UsersService } from '../users/users.service';
import { AuthUser, JwtPayload } from './auth-user';

// Compared against when the email does not exist, so both failure paths take the same time
// and the response cannot reveal which emails are registered.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_ROUNDS);

export interface LoginResult {
  accessToken: string;
  user: Pick<AuthUser, 'email' | 'role'>;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService
  ) {}

  async login(username: string, password: string): Promise<LoginResult> {
    const user = await this.usersService.findByEmail(username);
    const passwordMatches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !passwordMatches) {
      throw new AppException('AUTH_INVALID_CREDENTIALS', {
        internalDetail: user ? `Wrong password for user ${user.id}` : 'Unknown email',
      });
    }

    const payload: JwtPayload = { sub: user.id, email: user.email, role: user.role };
    return {
      accessToken: await this.jwtService.signAsync(payload),
      user: { email: user.email, role: user.role },
    };
  }

  async me(authUser: AuthUser): Promise<AuthUser> {
    const user = await this.usersService.findById(authUser.id);
    if (!user) {
      throw new AppException('AUTH_UNAUTHORIZED', {
        internalDetail: 'User in token no longer exists',
      });
    }
    return { id: user.id, email: user.email, role: user.role };
  }
}
