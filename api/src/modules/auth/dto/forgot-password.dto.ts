import { Transform } from 'class-transformer';
import { IsEmail, MaxLength } from 'class-validator';

export class ForgotPasswordDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value
  )
  @IsEmail({}, { message: 'Ingresa un correo válido.' })
  @MaxLength(255, { message: 'El correo es demasiado largo.' })
  email!: string;
}
