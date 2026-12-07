import { HttpStatus } from '@nestjs/common';

export interface ErrorDefinition {
  status: HttpStatus;
  /** Message shown to the user. Always in Spanish, never technical. */
  message: string;
  /** What the error means internally. Only written to the log, never sent to the client. */
  internal: string;
}

/**
 * Single source of truth for every error the API can return.
 * The client receives `code` + `message` + `requestId`; the technical detail stays in the log file.
 */
export const ERROR_CATALOG = {
  AUTH_INVALID_CREDENTIALS: {
    status: HttpStatus.UNAUTHORIZED,
    message: 'Credenciales incorrectas.',
    internal: 'Login failed: unknown email or password does not match the stored bcrypt hash.',
  },
  AUTH_UNAUTHORIZED: {
    status: HttpStatus.UNAUTHORIZED,
    message: 'Tu sesión no es válida o expiró. Inicia sesión de nuevo.',
    internal: 'Missing, malformed, expired or wrongly signed JWT in the Authorization header.',
  },
  AUTH_TOKEN_IN_BODY: {
    status: HttpStatus.UNAUTHORIZED,
    message:
      'Envía el token en el header Authorization: Bearer <token>, no en el body de la petición.',
    internal: 'No Authorization header, but the body has a "token" field (original requirement).',
  },
  AUTH_LOGIN_USE_POST: {
    status: HttpStatus.METHOD_NOT_ALLOWED,
    message:
      'Para iniciar sesión usa POST /auth/login con el usuario y la contraseña en el body. Por seguridad no se aceptan credenciales en la URL.',
    internal:
      'GET /auth/login (original requirement) is not supported: credentials in a URL end up in logs and history.',
  },
  PRODUCT_DELETE_USE_DELETE: {
    status: HttpStatus.METHOD_NOT_ALLOWED,
    message:
      'Para eliminar un producto usa DELETE /products/:id con el token en el header Authorization. Por seguridad, una petición GET nunca modifica datos.',
    internal:
      'GET /products/:id/delete (original requirement) is not supported: a GET must not change data.',
  },
  AUTH_FORBIDDEN: {
    status: HttpStatus.FORBIDDEN,
    message: 'No tienes permisos para realizar esta acción.',
    internal: 'Authenticated user role is not allowed by the @Roles() metadata of the route.',
  },
  AUTH_RESET_TOKEN_INVALID: {
    status: HttpStatus.BAD_REQUEST,
    message: 'El enlace para restablecer la contraseña no es válido o expiró. Solicita uno nuevo.',
    internal: 'Password reset token not found, already used or expired.',
  },
  VALIDATION_FAILED: {
    status: HttpStatus.BAD_REQUEST,
    message: 'Revisa los campos marcados.',
    internal: 'Request body or params failed DTO validation or a business rule on a field.',
  },
  PRODUCT_NOT_FOUND: {
    status: HttpStatus.NOT_FOUND,
    message: 'El producto no existe.',
    internal: 'No active (not soft-deleted) product with the requested id.',
  },
  PRODUCT_UPC_ALREADY_EXISTS: {
    status: HttpStatus.CONFLICT,
    message: 'Ya existe un producto con este código UPC.',
    internal: 'Unique index uq_products_upc_code_active would be violated.',
  },
  CATEGORY_NOT_FOUND: {
    status: HttpStatus.NOT_FOUND,
    message: 'La categoría no existe.',
    internal: 'No category with the requested code.',
  },
  SUBCATEGORY_NOT_FOUND: {
    status: HttpStatus.NOT_FOUND,
    message: 'La subcategoría no existe.',
    internal: 'No subcategory with the requested code.',
  },
  ROUTE_NOT_FOUND: {
    status: HttpStatus.NOT_FOUND,
    message: 'El recurso solicitado no existe.',
    internal: 'No controller route matches the request method and path.',
  },
  INTERNAL_ERROR: {
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    message:
      'Ocurrió un error inesperado. Si persiste, comparte el código de soporte con el equipo técnico.',
    internal: 'Unhandled exception. See the stack trace logged with the same requestId.',
  },
} as const satisfies Record<string, ErrorDefinition>;

export type ErrorCode = keyof typeof ERROR_CATALOG;
