import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import helmet from 'helmet';
import { AllExceptionsFilter } from './common/errors/all-exceptions.filter';
import { validationExceptionFactory } from './common/errors/validation-exception.factory';
import { AppConfig } from './config/configuration';

/**
 * Global HTTP behaviour of the API. Shared by main.ts and the end-to-end tests, so the tests
 * exercise exactly the same validation, error format and security headers as production.
 */
export function configureApp(app: INestApplication): void {
  const config = app.get(ConfigService<AppConfig, true>);
  app.use(helmet());
  // Only the Next.js server talks to this API. Browsers never call it directly.
  app.enableCors({ origin: config.get('webOrigin', { infer: true }), credentials: false });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: validationExceptionFactory,
    })
  );
  app.useGlobalFilters(new AllExceptionsFilter());
}
