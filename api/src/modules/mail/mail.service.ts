import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport, Transporter } from 'nodemailer';
import { AppConfig } from '../../config/configuration';

const escapeHtml = (value: string): string =>
  value.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c
  );

/**
 * Sends transactional emails over SMTP. Locally and in Docker it points to Mailpit (a test inbox
 * at http://localhost:8025); in AWS it would point to Amazon SES over SMTP.
 */
@Injectable()
export class MailService {
  private readonly transporter: Transporter;
  private readonly from: string;

  constructor(config: ConfigService<AppConfig, true>) {
    const smtp = config.get('smtp', { infer: true });
    this.from = smtp.from;
    this.transporter = createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.port === 465,
      auth: smtp.user ? { user: smtp.user, pass: smtp.password } : undefined,
    });
  }

  async sendPasswordReset(to: string, link: string, validMinutes: number): Promise<void> {
    const text = [
      'Hola:',
      '',
      'Recibimos una solicitud para restablecer la contraseña de tu cuenta del Catálogo UPC.',
      `Abre este enlace para elegir una contraseña nueva (vence en ${validMinutes} minutos y solo se puede usar una vez):`,
      '',
      link,
      '',
      'Si no fuiste tú, ignora este correo: tu contraseña no cambia.',
    ].join('\n');

    const safeLink = escapeHtml(link);
    const html = `
      <p>Hola:</p>
      <p>Recibimos una solicitud para restablecer la contraseña de tu cuenta del Catálogo UPC.</p>
      <p><a href="${safeLink}">Elegir una contraseña nueva</a></p>
      <p>El enlace vence en ${validMinutes} minutos y solo se puede usar una vez.</p>
      <p>Si no fuiste tú, ignora este correo: tu contraseña no cambia.</p>`;

    await this.transporter.sendMail({
      from: this.from,
      to,
      subject: 'Restablece tu contraseña del Catálogo UPC',
      text,
      html,
    });
  }
}
