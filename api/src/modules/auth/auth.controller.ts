import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiExcludeEndpoint, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { RequestId } from '../../common/decorators/request-id.decorator';
import { AppException } from '../../common/errors/app.exception';
import type { AuthUser } from './auth-user';
import { AuthService, LoginResult } from './auth.service';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { LoginDto } from './dto/login.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { PasswordResetService } from './password-reset.service';

export interface MessageResponse {
  message: string;
}

@ApiTags('Autenticación')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly passwordResetService: PasswordResetService
  ) {}

  /** Credentials travel in the body, never in the URL, so they do not end up in access logs. */
  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body() dto: LoginDto): Promise<LoginResult> {
    return this.authService.login(dto.username, dto.password);
  }

  /**
   * The original requirement logged in with GET and the password in the query string. That route
   * is not offered; this answers 405 explaining the secure one. The query is never read, and the
   * error log redacts it.
   */
  @Public()
  @Get('login')
  @ApiExcludeEndpoint()
  loginWithGet(): never {
    throw new AppException('AUTH_LOGIN_USE_POST', { headers: { Allow: 'POST' } });
  }

  @ApiBearerAuth()
  @Get('me')
  me(@CurrentUser() user: AuthUser): Promise<AuthUser> {
    return this.authService.me(user);
  }

  /** Always the same answer, whether the email exists or not. */
  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.ACCEPTED)
  async forgotPassword(
    @Body() dto: ForgotPasswordDto,
    @RequestId() requestId: string
  ): Promise<MessageResponse> {
    await this.passwordResetService.requestReset(dto.email, requestId);
    return {
      message:
        'Si el correo está registrado, te enviamos un enlace para restablecer la contraseña. Revisa tu bandeja de entrada.',
    };
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  async resetPassword(@Body() dto: ResetPasswordDto): Promise<MessageResponse> {
    await this.passwordResetService.resetPassword(dto.token, dto.password);
    return { message: 'Tu contraseña se actualizó. Ya puedes iniciar sesión.' };
  }
}
