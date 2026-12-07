export interface AppConfig {
  port: number;
  databaseUrl: string;
  jwt: {
    secret: string;
    expiresIn: string;
  };
  /** Public URL of the web app. Used for CORS and for the links sent by email. */
  webOrigin: string;
  logDir: string;
  smtp: {
    host: string;
    port: number;
    user?: string;
    password?: string;
    from: string;
  };
}

function required(name: string): string {
  const value = process.env[name];
  if (!value || value.trim() === '') {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export default (): AppConfig => ({
  port: Number(process.env.API_PORT ?? 3000),
  databaseUrl: required('DATABASE_URL'),
  jwt: {
    secret: required('JWT_SECRET'),
    expiresIn: process.env.JWT_EXPIRES_IN ?? '8h',
  },
  webOrigin: process.env.WEB_ORIGIN ?? 'http://localhost:3001',
  logDir: process.env.LOG_DIR ?? 'logs',
  smtp: {
    host: process.env.SMTP_HOST ?? 'localhost',
    port: Number(process.env.SMTP_PORT ?? 1025),
    user: process.env.SMTP_USER || undefined,
    password: process.env.SMTP_PASSWORD || undefined,
    from: process.env.MAIL_FROM ?? 'Catálogo UPC <no-reply@prueba.local>',
  },
});
