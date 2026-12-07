import { NextResponse } from 'next/server';
import { clearSessionCookie } from '@/lib/server/session';

export function POST(): NextResponse {
  const response = new NextResponse(null, { status: 204 });
  clearSessionCookie(response);
  return response;
}
