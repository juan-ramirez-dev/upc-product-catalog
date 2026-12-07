import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Request } from 'express';
import { AuthUser } from '../../modules/auth/auth-user';
import { AppException } from '../errors/app.exception';

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthUser => {
  const user = ctx.switchToHttp().getRequest<Request>().user;
  if (!user) {
    throw new AppException('AUTH_UNAUTHORIZED');
  }
  return user;
});
