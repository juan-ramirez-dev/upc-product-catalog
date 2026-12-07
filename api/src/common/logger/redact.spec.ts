import { REDACTED, redactSecrets } from './redact';

describe('redactSecrets', () => {
  it('removes credentials from a URL and keeps the rest', () => {
    expect(redactSecrets('/auth/login?username=admin@prueba.local&password=Admin123!&x=1')).toBe(
      `/auth/login?username=admin@prueba.local&password=${REDACTED}&x=1`
    );
  });

  it('removes tokens and secrets in any casing', () => {
    expect(redactSecrets('/reset?Token=abc123&jwt_secret=s3cr3t')).toBe(
      `/reset?Token=${REDACTED}&jwt_secret=${REDACTED}`
    );
  });

  it('removes credentials echoed inside a JSON fragment', () => {
    const message = `Unexpected token '}', "{"username":"admin","password":"Admin123!",}" is not valid JSON`;
    const redacted = redactSecrets(message);
    expect(redacted).not.toContain('Admin123!');
    expect(redacted).toContain('"username":"admin"');
  });

  it('removes bearer tokens', () => {
    expect(redactSecrets('Authorization: Bearer eyJhbGciOi.abc.def')).toBe(
      `Authorization: Bearer ${REDACTED}`
    );
  });

  it('leaves text without secrets untouched', () => {
    expect(redactSecrets('/products?categoryCode=LAC&upcCode=778100434956')).toBe(
      '/products?categoryCode=LAC&upcCode=778100434956'
    );
    expect(redactSecrets(undefined)).toBeUndefined();
  });
});
