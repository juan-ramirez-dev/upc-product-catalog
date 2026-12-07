import { describe, expect, it } from 'vitest';
import { csvCell, productsToCsv } from './csv';
import type { Product } from './types';

describe('csvCell', () => {
  it('leaves plain values as they are', () => {
    expect(csvCell('Leche Entera 1L')).toBe('Leche Entera 1L');
    expect(csvCell(12)).toBe('12');
    expect(csvCell(null)).toBe('');
  });

  it('quotes commas, quotes and line breaks', () => {
    expect(csvCell('Galletas de Avena, Pasas y Miel 300g')).toBe(
      '"Galletas de Avena, Pasas y Miel 300g"'
    );
    expect(csvCell('Agua "Premium" Alcalina')).toBe('"Agua ""Premium"" Alcalina"');
    expect(csvCell('línea 1\nlínea 2')).toBe('"línea 1\nlínea 2"');
  });

  it.each(['=SUM(A1:A9)', '+1', '-1', '@cmd'])(
    'neutralizes %s so a spreadsheet does not run it as a formula',
    (value) => {
      expect(csvCell(value).replace(/^"/, '').startsWith("'")).toBe(true);
    }
  );
});

describe('productsToCsv', () => {
  it('writes the original columns, keeps leading zeros and uses CRLF with a UTF-8 BOM', () => {
    const product: Product = {
      id: 7,
      upcCode: '010433218194',
      upcDescription: 'Agua Mineral 1.5L',
      categoryCode: 'BEB',
      categoryName: 'Bebidas',
      subCategoryCode: 'BEB-AGU',
      subCategoryName: 'Agua',
      dateAdded: '2026-03-10T15:20:00Z',
      updatedDate: '2026-04-02T18:45:00Z',
      addedBy: 'mrivera',
      modifiedBy: 'mrivera',
      warnings: [],
    };
    const csv = productsToCsv([product]);
    expect(csv.startsWith('﻿Id,UpcDescription,UpcCode,CategoryCode,SubCategoryCode,')).toBe(true);
    expect(csv).toContain(
      '\r\n7,Agua Mineral 1.5L,010433218194,BEB,BEB-AGU,2026-03-10T15:20:00Z,2026-04-02T18:45:00Z,mrivera,mrivera\r\n'
    );
  });
});
