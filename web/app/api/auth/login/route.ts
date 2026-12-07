import { NextResponse } from 'next/server';
import { nestFetch } from '@/lib/server/nest';
import { setSessionCookie } from '@/lib/server/session';
import type { Role } from '@/lib/types';

interface LoginResponse {
  accessToken: string;
  user: { email: string; role: Role };
}

/** The browser sends the credentials here; the JWT stays in an httpOnly cookie and is never returned to JS. */
export async function POST(request: Request): Promise<NextResponse> {
  const body = await request.text();
  const result = await nestFetch<LoginResponse>('/auth/login', { method: 'POST', body, token: null });
  if (!result.ok) {
    return NextResponse.json(result.error, { status: result.status });
  }
  const response = NextResponse.json({ user: result.data.user });
  setSessionCookie(response, result.data.accessToken);
  return response;
}
