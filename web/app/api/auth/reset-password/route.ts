import { NextResponse } from 'next/server';
import { nestFetch } from '@/lib/server/nest';
import { clearSessionCookie } from '@/lib/server/session';

/** Public: sets the new password. Any session open in this browser is closed afterwards. */
export async function POST(request: Request): Promise<NextResponse> {
  const result = await nestFetch<{ message: string }>('/auth/reset-password', {
    method: 'POST',
    body: await request.text(),
    token: null,
  });
  if (!result.ok) {
    return NextResponse.json(result.error, { status: result.status });
  }
  const response = NextResponse.json(result.data);
  clearSessionCookie(response);
  return response;
}
