import { HttpException } from '@nestjs/common';
import { ERROR_CATALOG, ErrorCode } from './error-catalog';

export interface FieldError {
  field: string;
  message: string;
}

export interface AppExceptionDetails {
  /** Field-level messages for forms (VALIDATION_FAILED). */
  fields?: FieldError[];
  /** Safe extra data the UI can use, e.g. the id of the product that already has a UPC. */
  data?: Record<string, unknown>;
  /** Technical context for the log only. Never sent to the client. */
  internalDetail?: string;
  /** Response headers, e.g. `Allow` on a 405. */
  headers?: Record<string, string>;
}

export class AppException extends HttpException {
  constructor(
    public readonly code: ErrorCode,
    public readonly details: AppExceptionDetails = {}
  ) {
    super(ERROR_CATALOG[code].message, ERROR_CATALOG[code].status);
  }
}

export const fieldError = (field: string, message: string): AppException =>
  new AppException('VALIDATION_FAILED', { fields: [{ field, message }] });
