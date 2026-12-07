import { NextResponse } from 'next/server';
import { publicOrigin } from '@/lib/public-origin';
import { nestFetch } from '@/lib/server/nest';
import { clearSessionCookie } from '@/lib/server/session';

/** Only these API resources are reachable through the BFF. */
const ALLOWED_RESOURCES = new Set(['products', 'categories', 'warnings']);

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE';
interface RouteContext {
  params: Promise<{ path: string[] }>;
}

/**
 * Backend-for-frontend proxy: the browser calls /api/<resource>/..., this handler forwards it to
 * Nest with the JWT from the httpOnly cookie in `Authorization: Bearer`. Nest enforces the roles.
 */
async function proxy(request: Request, context: RouteContext, method: Method): Promise<NextResponse> {
  const { path } = await context.params;
  if (!ALLOWED_RESOURCES.has(path[0])) {
    return NextResponse.json(
      { code: 'ROUTE_NOT_FOUND', message: 'El recurso solicitado no existe.' },
      { status: 404 }
    );
  }

  // Defense in depth against CSRF on top of SameSite=Lax: writes must come from our own origin.
  const origin = request.headers.get('origin');
  if (method !== 'GET' && origin && new URL(origin).host !== new URL(publicOrigin(request)).host) {
    return NextResponse.json(
      { code: 'AUTH_FORBIDDEN', message: 'No tienes permisos para realizar esta acción.' },
      { status: 403 }
    );
  }

  const target = `/${path.map(encodeURIComponent).join('/')}`;
  const body = method === 'POST' || method === 'PATCH' ? await request.text() : undefined;
  const result = await nestFetch<unknown>(target, { method, body });

  const response = result.ok
    ? result.status === 204
      ? new NextResponse(null, { status: 204 })
      : NextResponse.json(result.data, { status: result.status })
    : NextResponse.json(result.error, { status: result.status });
  if (!result.ok && result.status === 401) {
    clearSessionCookie(response);
  }
  return response;
}

export const GET = (req: Request, ctx: RouteContext) => proxy(req, ctx, 'GET');
export const POST = (req: Request, ctx: RouteContext) => proxy(req, ctx, 'POST');
export const PATCH = (req: Request, ctx: RouteContext) => proxy(req, ctx, 'PATCH');
export const DELETE = (req: Request, ctx: RouteContext) => proxy(req, ctx, 'DELETE');
