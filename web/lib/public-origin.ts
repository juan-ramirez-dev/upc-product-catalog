/**
 * Origin as the browser sees it. Behind Docker or CloudFront, `request.url` can carry the internal
 * host (0.0.0.0:3001), so redirects and the CSRF origin check use the forwarded/Host headers instead.
 */
export function publicOrigin(request: Request): string {
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  if (!host) {
    return new URL(request.url).origin;
  }
  const proto = request.headers.get('x-forwarded-proto') ?? new URL(request.url).protocol.replace(':', '');
  return `${proto}://${host}`;
}
