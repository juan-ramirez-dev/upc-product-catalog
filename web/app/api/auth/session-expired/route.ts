import { NextResponse } from 'next/server';
import { publicOrigin } from '@/lib/public-origin';
import { clearSessionCookie } from '@/lib/server/session';

/** Server pages redirect here when the API rejects the token: drop the cookie and go to login. */
export function GET(request: Request): NextResponse {
  const response = NextResponse.redirect(new URL('/login?expired=1', publicOrigin(request)));
  clearSessionCookie(response);
  return response;
}
