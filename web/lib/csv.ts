import type { Product } from './types';

export const CSV_COLUMNS = [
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
export function csvCell(value: string | number | null): string {
  if (value === null) {
    return '';
  }
  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** The catalog with the same columns as the original file, with a BOM so Excel reads UTF-8. */
export function productsToCsv(products: Product[]): string {
  const rows = products.map((p) =>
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
      .map(csvCell)
      .join(',')
  );
  return `﻿${[CSV_COLUMNS.join(','), ...rows].join('\r\n')}\r\n`;
}
