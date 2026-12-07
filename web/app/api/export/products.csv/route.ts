import { NextResponse } from 'next/server';
import { productsToCsv } from '@/lib/csv';
import { nestFetch } from '@/lib/server/nest';
import type { Product } from '@/lib/types';

/** Current catalog as CSV, same columns as the original file. Uses the session like any other read. */
export async function GET(): Promise<NextResponse> {
  const result = await nestFetch<Product[]>('/products');
  if (!result.ok) {
    return NextResponse.json(result.error, { status: result.status });
  }
  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse(productsToCsv(result.data), {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="productos-${date}.csv"`,
      'cache-control': 'no-store',
    },
  });
}
