const SENSITIVE_KEYS = 'password|passwd|pwd|token|access_?token|secret|authorization';

// key=value in URLs and query strings: ?password=Admin123!&...
const IN_QUERY = new RegExp(`((?:${SENSITIVE_KEYS})=)[^&\\s#"']*`, 'gi');
// "key":"value" or "key": value in JSON fragments (JSON.parse errors can echo part of the body).
const IN_JSON = new RegExp(
  `("(?:${SENSITIVE_KEYS})"\\s*:\\s*)("(?:[^"\\\\]|\\\\.)*"?|[^,}\\s]+)`,
  'gi'
);
// Bearer tokens anywhere in a message.
const BEARER = /(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi;

export const REDACTED = '[REDACTED]';

/**
 * Removes passwords, tokens and secrets from text before it reaches the log file. Requests that
 * put credentials in the URL (as the original requirement did) must not leave them in the logs.
 */
export function redactSecrets(text: string): string;
export function redactSecrets(text: string | undefined): string | undefined;
export function redactSecrets(text: string | undefined): string | undefined {
  if (!text) {
    return text;
  }
  return text
    .replace(IN_QUERY, `$1${REDACTED}`)
    .replace(IN_JSON, `$1"${REDACTED}"`)
    .replace(BEARER, `$1${REDACTED}`);
}
