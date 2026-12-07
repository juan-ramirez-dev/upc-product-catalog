import 'server-only';
import { randomUUID } from 'node:crypto';
import type { ApiError, ApiResult } from '../types';
import { getSessionToken } from './session';

/** The only configuration the web app has: where the API lives. Read on the server, never shipped to the browser. */
const API_URL = process.env.API_URL ?? 'http://localhost:3000';

const API_UNAVAILABLE: Omit<ApiError, 'requestId'> = {
  code: 'API_UNAVAILABLE',
  message: 'No pudimos conectar con el servidor. Intenta de nuevo en unos minutos.',
};

interface NestRequest {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: string;
  /** Explicit token (login has none yet); by default the session cookie is used. */
  token?: string | null;
}

/**
 * Server-to-server call from Next to Nest. Adds `Authorization: Bearer <jwt>` from the httpOnly
 * cookie and a request id shared by both logs. Always resolves to a result, never throws.
 */
export async function nestFetch<T>(path: string, request: NestRequest = {}): Promise<ApiResult<T>> {
  const token = request.token === undefined ? await getSessionToken() : request.token;
  const requestId = randomUUID();
  const headers: Record<string, string> = { 'x-request-id': requestId, accept: 'application/json' };
  if (token) {
    headers.authorization = `Bearer ${token}`;
  }
  if (request.body !== undefined) {
    headers['content-type'] = 'application/json';
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: request.method ?? 'GET',
      headers,
      body: request.body,
      cache: 'no-store',
    });
  } catch (error) {
    console.error(JSON.stringify({ requestId, path, error: String(error), msg: 'API unreachable' }));
    return { ok: false, status: 503, error: { ...API_UNAVAILABLE, requestId } };
  }

  if (response.status === 204) {
    return { ok: true, status: 204, data: undefined as T };
  }
  const payload: unknown = await response.json().catch(() => null);
  if (response.ok) {
    return { ok: true, status: response.status, data: payload as T };
  }
  const error = (payload as ApiError | null) ?? {
    code: 'INTERNAL_ERROR',
    message: 'Ocurrió un error inesperado.',
    requestId,
  };
  return { ok: false, status: response.status, error };
}
