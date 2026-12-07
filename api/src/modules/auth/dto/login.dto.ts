import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class LoginDto {
  /** The user's email, called `username` as in the requirements. */
  @IsString({ message: 'El usuario es obligatorio.' })
  @IsNotEmpty({ message: 'El usuario es obligatorio.' })
  @MaxLength(255, { message: 'El usuario es demasiado largo.' })
  username!: string;

  @IsString({ message: 'La contraseña es obligatoria.' })
  @IsNotEmpty({ message: 'La contraseña es obligatoria.' })
  @MaxLength(128, { message: 'La contraseña es demasiado larga.' })
  password!: string;
}
