import 'server-only';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';
import type { ApiError, SessionUser } from '../types';
import { nestFetch } from './nest';

/**
 * Data loading for server pages: 401 ends the session, 404 shows the not-found page (unless the
 * page prefers to show the message itself), any other error is returned so the page can show a
 * friendly message with the support code.
 */
export async function load<T>(
  path: string,
  options: { notFoundAsError?: boolean } = {}
): Promise<{ data: T; error?: never } | { data?: never; error: ApiError }> {
  const result = await nestFetch<T>(path);
  if (result.ok) {
    return { data: result.data };
  }
  if (result.status === 401) {
    redirect('/api/auth/session-expired');
  }
  if (result.status === 404 && !options.notFoundAsError) {
    notFound();
  }
  return { error: result.error };
}

/** The signed-in user, resolved once per request by asking the API (which validates the token). */
export const getCurrentUser = cache(async (): Promise<SessionUser> => {
  const result = await load<SessionUser>('/auth/me');
  if (result.error) {
    redirect('/api/auth/session-expired');
  }
  return result.data;
});

export async function requireAdmin(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (user.role !== 'admin') {
    redirect('/products');
  }
  return user;
}
