import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

/**
 * Interactive API docs at /docs. On by default outside production; SWAGGER_ENABLED overrides it
 * (docker-compose turns it on, because that stack is for local evaluation).
 */
export const isSwaggerEnabled = (): boolean =>
  process.env.SWAGGER_ENABLED
    ? process.env.SWAGGER_ENABLED === 'true'
    : process.env.NODE_ENV !== 'production';

export function setupSwagger(app: INestApplication): void {
  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('Catálogo de productos UPC')
      .setDescription(
        'API del catálogo. Inicia sesión con POST /auth/login y usa el accessToken con el botón Authorize. ' +
          'Errores: { code, message, requestId, fields?, data? }.'
      )
      .setVersion('1.0')
      .addBearerAuth()
      .build()
  );
  SwaggerModule.setup('docs', app, document, {
    swaggerOptions: { persistAuthorization: false },
  });
}
