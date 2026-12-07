import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ForgotPasswordDto } from './forgot-password.dto';
import { ResetPasswordDto } from './reset-password.dto';

const token = 'A'.repeat(43);

const passwordErrors = async (password: string): Promise<string[]> => {
  const errors = await validate(plainToInstance(ResetPasswordDto, { token, password }));
  return errors.flatMap((e) => Object.values(e.constraints ?? {}));
};

describe('Password reset DTOs', () => {
  it.each([
    ['corta1', 'La contraseña debe tener al menos 8 caracteres.'],
    ['solamenteletras', 'La contraseña debe tener al menos un número.'],
    ['1234567890', 'La contraseña debe tener al menos una letra.'],
  ])('rejects the weak password %p', async (password, message) => {
    expect(await passwordErrors(password)).toContain(message);
  });

  it('accepts a password with 8+ characters, a letter and a number', async () => {
    expect(await passwordErrors('NuevaClave1')).toEqual([]);
  });

  it('rejects a malformed token', async () => {
    const errors = await validate(
      plainToInstance(ResetPasswordDto, { token: 'abc', password: 'NuevaClave1' })
    );
    expect(errors.map((e) => e.property)).toEqual(['token']);
  });

  it('normalizes the email of a forgot-password request', async () => {
    const dto = plainToInstance(ForgotPasswordDto, { email: '  Manager@Prueba.LOCAL ' });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto.email).toBe('manager@prueba.local');
  });
});
