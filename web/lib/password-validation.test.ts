import { describe, expect, it } from 'vitest';
import { validateNewPassword } from './password-validation';

describe('validateNewPassword', () => {
  it('accepts 8+ characters with a letter and a number when both fields match', () => {
    expect(validateNewPassword('NuevaClave1', 'NuevaClave1')).toEqual({});
  });

  it.each([
    ['corta1', 'La contraseña debe tener al menos 8 caracteres.'],
    ['1234567890', 'La contraseña debe tener al menos una letra.'],
    ['solamenteletras', 'La contraseña debe tener al menos un número.'],
  ])('rejects %s', (password, message) => {
    expect(validateNewPassword(password, password).password).toBe(message);
  });

  it('asks for the confirmation and checks that it matches', () => {
    expect(validateNewPassword('NuevaClave1', '').confirmation).toBe('Confirma la contraseña.');
    expect(validateNewPassword('NuevaClave1', 'NuevaClave2').confirmation).toBe(
      'Las contraseñas no coinciden.'
    );
  });
});
