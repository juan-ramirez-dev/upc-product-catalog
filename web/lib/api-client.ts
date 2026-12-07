import type { ApiError, ApiResult } from './types';

const NETWORK_ERROR: ApiError = {
  code: 'NETWORK_ERROR',
  message: 'No pudimos conectar con el servidor. Revisa tu conexión e intenta de nuevo.',
};

/**
 * Browser-side calls. They only ever reach this same Next app (/api/...): the session cookie
 * travels automatically and the browser never sees the token or the API address.
 */
export async function apiRequest<T>(
  path: string,
  init: { method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: unknown } = {}
): Promise<ApiResult<T>> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method: init.method ?? 'GET',
      headers: init.body === undefined ? undefined : { 'content-type': 'application/json' },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      credentials: 'same-origin',
    });
  } catch {
    return { ok: false, status: 0, error: NETWORK_ERROR };
  }

  if (response.status === 401 && path !== '/auth/login') {
    window.location.assign('/login?expired=1');
  }
  if (response.status === 204) {
    return { ok: true, status: 204, data: undefined as T };
  }
  const payload: unknown = await response.json().catch(() => null);
  if (response.ok) {
    return { ok: true, status: response.status, data: payload as T };
  }
  return {
    ok: false,
    status: response.status,
    error: (payload as ApiError | null) ?? { code: 'INTERNAL_ERROR', message: 'Ocurrió un error inesperado.' },
  };
}
