/** Same rules as the API (api/src/modules/users/password.ts), checked before sending. */
export const PASSWORD_MIN_LENGTH = 8;

export interface PasswordErrors {
  password?: string;
  confirmation?: string;
}

export function validateNewPassword(password: string, confirmation: string): PasswordErrors {
  const errors: PasswordErrors = {};
  if (password.length < PASSWORD_MIN_LENGTH) {
    errors.password = `La contraseña debe tener al menos ${PASSWORD_MIN_LENGTH} caracteres.`;
  } else if (!/[A-Za-z]/.test(password)) {
    errors.password = 'La contraseña debe tener al menos una letra.';
  } else if (!/\d/.test(password)) {
    errors.password = 'La contraseña debe tener al menos un número.';
  }
  if (!confirmation) {
    errors.confirmation = 'Confirma la contraseña.';
  } else if (confirmation !== password) {
    errors.confirmation = 'Las contraseñas no coinciden.';
  }
  return errors;
}
