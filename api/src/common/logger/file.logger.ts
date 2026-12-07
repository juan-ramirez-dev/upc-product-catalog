import { ConsoleLogger, LogLevel } from '@nestjs/common';
import { createWriteStream, mkdirSync, WriteStream } from 'node:fs';
import { join } from 'node:path';

/**
 * Console logger that also appends one JSON line per entry to `<logDir>/app.log`.
 * Technical error detail (stack traces, SQL errors) lives here, linked to the client by requestId.
 */
export class FileLogger extends ConsoleLogger {
  private readonly stream: WriteStream;

  constructor(logDir: string) {
    super();
    mkdirSync(logDir, { recursive: true });
    this.stream = createWriteStream(join(logDir, 'app.log'), { flags: 'a' });
  }

  log(message: unknown, ...rest: unknown[]): void {
    super.log(message, ...(rest as [string]));
    this.write('log', message, rest);
  }

  warn(message: unknown, ...rest: unknown[]): void {
    super.warn(message, ...(rest as [string]));
    this.write('warn', message, rest);
  }

  error(message: unknown, ...rest: unknown[]): void {
    super.error(message, ...(rest as [string]));
    this.write('error', message, rest);
  }

  private write(level: LogLevel, message: unknown, rest: unknown[]): void {
    const context = typeof rest[rest.length - 1] === 'string' ? rest[rest.length - 1] : undefined;
    const entry = {
      time: new Date().toISOString(),
      level,
      context,
      ...(typeof message === 'object' && message !== null ? message : { message }),
    };
    this.stream.write(`${JSON.stringify(entry)}\n`);
  }
}
