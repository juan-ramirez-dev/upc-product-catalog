import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Request } from 'express';

/** The id set by RequestIdMiddleware, to link background log lines to the request. */
export const RequestId = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): string =>
    ctx.switchToHttp().getRequest<Request>().requestId ?? 'unknown'
);
