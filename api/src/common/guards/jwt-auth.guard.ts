import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { JwtPayload } from '../../modules/auth/auth-user';
import { USER_ROLES } from '../../modules/users/user.entity';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { AppException } from '../errors/app.exception';

/**
 * Global guard: every route needs `Authorization: Bearer <jwt>` unless marked @Public().
 * The token is verified only with the server's own secret and only with HS256.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();
    const [scheme, token] = request.header('authorization')?.split(' ') ?? [];
    if (scheme !== 'Bearer' || !token) {
      // The original requirement put the token in the body of writes: say where it goes instead.
      const body = request.body as { token?: unknown } | undefined;
      if (typeof body?.token === 'string') {
        throw new AppException('AUTH_TOKEN_IN_BODY');
      }
      throw new AppException('AUTH_UNAUTHORIZED', { internalDetail: 'Missing Bearer token' });
    }

    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(token, { algorithms: ['HS256'] });
    } catch (error) {
      throw new AppException('AUTH_UNAUTHORIZED', {
        internalDetail: error instanceof Error ? error.message : 'Invalid token',
      });
    }
    if (typeof payload.sub !== 'number' || !USER_ROLES.includes(payload.role)) {
      throw new AppException('AUTH_UNAUTHORIZED', { internalDetail: 'Token claims are invalid' });
    }

    request.user = { id: payload.sub, email: payload.email, role: payload.role };
    return true;
  }
}
