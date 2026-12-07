import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';
import { FileLogger } from './common/logger/file.logger';
import { AppConfig } from './config/configuration';
import { isSwaggerEnabled, setupSwagger } from './swagger';

async function bootstrap(): Promise<void> {
  const logger = new FileLogger(process.env.LOG_DIR ?? 'logs');
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger });
  const config = app.get(ConfigService<AppConfig, true>);

  app.disable('x-powered-by');
  configureApp(app);
  app.enableShutdownHooks();
  if (isSwaggerEnabled()) {
    setupSwagger(app);
  }

  const port = config.get('port', { infer: true });
  await app.listen(port, '0.0.0.0');
  logger.log(`API listening on port ${port}`, 'Bootstrap');
}

void bootstrap();
