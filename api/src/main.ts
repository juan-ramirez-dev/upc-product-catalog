import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/errors/all-exceptions.filter';
import { validationExceptionFactory } from './common/errors/validation-exception.factory';
import { FileLogger } from './common/logger/file.logger';
import { AppConfig } from './config/configuration';
import { isSwaggerEnabled, setupSwagger } from './swagger';

async function bootstrap(): Promise<void> {
  const logger = new FileLogger(process.env.LOG_DIR ?? 'logs');
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger });
  const config = app.get(ConfigService<AppConfig, true>);

  app.disable('x-powered-by');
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
  app.enableShutdownHooks();
  if (isSwaggerEnabled()) {
    setupSwagger(app);
  }

  const port = config.get('port', { infer: true });
  await app.listen(port, '0.0.0.0');
  logger.log(`API listening on port ${port}`, 'Bootstrap');
}

void bootstrap();
