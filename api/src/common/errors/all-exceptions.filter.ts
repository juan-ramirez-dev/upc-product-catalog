import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { QueryFailedError } from 'typeorm';
import { redactSecrets } from '../logger/redact';
import { REQUEST_ID_HEADER } from '../middleware/request-id.middleware';
import { AppException } from './app.exception';
import { ERROR_CATALOG, ErrorCode } from './error-catalog';

const PG_UNIQUE_VIOLATION = '23505';

const STATUS_TO_CODE: Partial<Record<number, ErrorCode>> = {
  [HttpStatus.BAD_REQUEST]: 'VALIDATION_FAILED',
  [HttpStatus.UNAUTHORIZED]: 'AUTH_UNAUTHORIZED',
  [HttpStatus.FORBIDDEN]: 'AUTH_FORBIDDEN',
  [HttpStatus.NOT_FOUND]: 'ROUTE_NOT_FOUND',
};

/**
 * Turns every exception into `{ code, message, requestId, fields?, data? }`.
 * The client never receives stack traces, SQL or library messages: those go to the log file.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Errors');

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();
    const appError = this.toAppException(exception);
    const definition = ERROR_CATALOG[appError.code];
    const status: number = definition.status;
    // Body-parser errors happen before the request-id middleware runs.
    const requestId = req.requestId ?? randomUUID();
    if (!req.requestId) {
      res.setHeader(REQUEST_ID_HEADER, requestId);
    }

    const logEntry = {
      requestId,
      code: appError.code,
      status: definition.status,
      method: req.method,
      // Never log credentials, even if a client sends them in the URL or a malformed body.
      path: redactSecrets(req.originalUrl),
      userId: req.user?.id,
      internal: definition.internal,
      detail: redactSecrets(appError.details.internalDetail),
      fields: appError.details.fields,
      stack:
        exception instanceof Error && status >= 500 ? redactSecrets(exception.stack) : undefined,
    };
    if (status >= 500) {
      this.logger.error(logEntry);
    } else {
      this.logger.warn(logEntry);
    }

    for (const [name, value] of Object.entries(appError.details.headers ?? {})) {
      res.setHeader(name, value);
    }
    res.status(definition.status).json({
      code: appError.code,
      message: definition.message,
      requestId,
      ...(appError.details.fields ? { fields: appError.details.fields } : {}),
      ...(appError.details.data ? { data: appError.details.data } : {}),
    });
  }

  private toAppException(exception: unknown): AppException {
    if (exception instanceof AppException) {
      return exception;
    }
    if (
      exception instanceof QueryFailedError &&
      (exception.driverError as { code?: string } | undefined)?.code === PG_UNIQUE_VIOLATION
    ) {
      return new AppException('PRODUCT_UPC_ALREADY_EXISTS', { internalDetail: exception.message });
    }
    if (exception instanceof HttpException) {
      const code = STATUS_TO_CODE[exception.getStatus()] ?? 'INTERNAL_ERROR';
      return new AppException(code, { internalDetail: exception.message });
    }
    const detail = exception instanceof Error ? exception.message : String(exception);
    return new AppException('INTERNAL_ERROR', { internalDetail: detail });
  }
}
