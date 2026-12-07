import { NextResponse, type NextRequest } from 'next/server';
import { publicOrigin } from './lib/public-origin';

const SESSION_COOKIE = 'upc_session';

/**
 * First gate: pages need a session cookie. It only checks that the cookie exists; whether the
 * token is valid (and the role allowed) is decided by the Nest API on every request.
 */
export function middleware(request: NextRequest): NextResponse {
  if (request.cookies.has(SESSION_COOKIE)) {
    return NextResponse.next();
  }
  return NextResponse.redirect(new URL('/login', publicOrigin(request)));
}

export const config = {
  // Everything except the public pages (login and password recovery), the BFF and static assets.
  matcher: ['/((?!login|forgot-password|reset-password|api/|_next/|favicon.ico|robots.txt).*)'],
};
