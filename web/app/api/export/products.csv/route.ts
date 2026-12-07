import { NextResponse } from 'next/server';
import { nestFetch } from '@/lib/server/nest';
import type { Product } from '@/lib/types';

const COLUMNS = [
  'Id',
  'UpcDescription',
  'UpcCode',
  'CategoryCode',
  'SubCategoryCode',
  'DateAdded',
  'UpdatedDate',
  'AddedBy',
  'ModifiedBy',
] as const;

/** Quotes a cell when needed and neutralizes values that a spreadsheet would run as a formula. */
function cell(value: string | number | null): string {
  if (value === null) {
    return '';
  }
  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Current catalog as CSV, same columns as the original file. Uses the session like any other read. */
export async function GET(): Promise<NextResponse> {
  const result = await nestFetch<Product[]>('/products');
  if (!result.ok) {
    return NextResponse.json(result.error, { status: result.status });
  }
  const rows = result.data.map((p) =>
    [
      p.id,
      p.upcDescription,
      p.upcCode,
      p.categoryCode,
      p.subCategoryCode,
      p.dateAdded,
      p.updatedDate,
      p.addedBy,
      p.modifiedBy,
    ]
      .map(cell)
      .join(',')
  );
  const csv = `﻿${[COLUMNS.join(','), ...rows].join('\r\n')}\r\n`;
  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse(csv, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="productos-${date}.csv"`,
      'cache-control': 'no-store',
    },
  });
}
