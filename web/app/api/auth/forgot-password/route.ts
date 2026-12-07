import { NextResponse } from 'next/server';
import { nestFetch } from '@/lib/server/nest';

/** Public: forwards the request to the API, which always answers the same message. */
export async function POST(request: Request): Promise<NextResponse> {
  const result = await nestFetch<{ message: string }>('/auth/forgot-password', {
    method: 'POST',
    body: await request.text(),
    token: null,
  });
  return result.ok
    ? NextResponse.json(result.data, { status: result.status })
    : NextResponse.json(result.error, { status: result.status });
}
