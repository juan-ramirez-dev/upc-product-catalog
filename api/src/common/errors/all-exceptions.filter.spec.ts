import { ArgumentsHost, Logger, NotFoundException } from '@nestjs/common';
import { AllExceptionsFilter } from './all-exceptions.filter';

interface ResponseMock {
  statusCode: number;
  body: unknown;
  setHeader: jest.Mock;
  status: (code: number) => ResponseMock;
  json: (payload: unknown) => ResponseMock;
}

const hostFor = (originalUrl: string): { host: ArgumentsHost; res: ResponseMock } => {
  const res: ResponseMock = {
    statusCode: 0,
    body: undefined,
    setHeader: jest.fn(),
    status: (code) => {
      res.statusCode = code;
      return res;
    },
    json: (payload) => {
      res.body = payload;
      return res;
    },
  };
  const req = { method: 'GET', originalUrl, requestId: 'req-1' };
  const host = {
    switchToHttp: () => ({ getRequest: () => req, getResponse: () => res }),
  } as unknown as ArgumentsHost;
  return { host, res };
};

describe('AllExceptionsFilter', () => {
  let warn: jest.SpyInstance;

  beforeEach(() => {
    warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => warn.mockRestore());

  it('never writes a password sent in the URL to the log', () => {
    const url = '/auth/login?username=admin@prueba.local&password=Admin123!';
    const { host, res } = hostFor(url);

    new AllExceptionsFilter().catch(new NotFoundException(`Cannot GET ${url}`), host);

    const logged = JSON.stringify(warn.mock.calls);
    expect(logged).not.toContain('Admin123!');
    expect(logged).toContain('[REDACTED]');
    expect(res.statusCode).toBe(404);
  });

  it('answers only code, message and requestId, without technical detail', () => {
    const { host, res } = hostFor('/nope');
    new AllExceptionsFilter().catch(new Error('SELECT * FROM users failed'), host);
    expect(res.statusCode).toBe(500);
    expect(Object.keys(res.body as object).sort()).toEqual(['code', 'message', 'requestId']);
    expect(JSON.stringify(res.body)).not.toContain('SELECT');
  });
});
