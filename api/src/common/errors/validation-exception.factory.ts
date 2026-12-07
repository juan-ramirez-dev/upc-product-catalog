import { ValidationError } from 'class-validator';
import { AppException, FieldError } from './app.exception';

const flatten = (errors: ValidationError[], parent = ''): FieldError[] =>
  errors.flatMap((error) => {
    const field = parent ? `${parent}.${error.property}` : error.property;
    const own = error.constraints ? [{ field, message: Object.values(error.constraints)[0] }] : [];
    return [...own, ...flatten(error.children ?? [], field)];
  });

/** Used by the global ValidationPipe: one Spanish message per invalid field. */
export const validationExceptionFactory = (errors: ValidationError[]): AppException =>
  new AppException('VALIDATION_FAILED', {
    fields: flatten(errors).map(({ field, message }) =>
      message.startsWith('property ')
        ? { field, message: 'Este campo no está permitido.' }
        : { field, message }
    ),
  });
