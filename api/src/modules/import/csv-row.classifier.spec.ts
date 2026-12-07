import { parse } from 'csv-parse/sync';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { classifyCsvRows, CSV_COLUMNS } from './csv-row.classifier';

const header = [...CSV_COLUMNS];
const row = (overrides: Partial<Record<(typeof CSV_COLUMNS)[number], string>> = {}): string[] => {
  const base = {
    Id: '1',
    UpcDescription: 'Leche Entera 1L',
    UpcCode: '778100434956',
    CategoryCode: 'LAC',
    SubCategoryCode: 'LAC-LEC',
    DateAdded: '2026-01-19T13:52:50Z',
    UpdatedDate: '2026-01-31T14:36:50Z',
    AddedBy: 'mrivera',
    ModifiedBy: 'kmartinez',
    ...overrides,
  };
  return CSV_COLUMNS.map((column) => base[column]);
};

describe('classifyCsvRows', () => {
  it('turns a valid row into a product without warnings', () => {
    const { products, issues } = classifyCsvRows([header, row()]);
    expect(issues).toHaveLength(0);
    expect(products).toHaveLength(1);
    expect(products[0]).toMatchObject({
      upcCode: '778100434956',
      subcategoryCode: 'LAC-LEC',
      warnings: [],
    });
  });

  it('ignores an identical repeated row and keeps the first one', () => {
    const { products, duplicateRows } = classifyCsvRows([header, row(), row()]);
    expect(products).toHaveLength(1);
    expect(duplicateRows).toEqual([3]);
  });

  it('sends a second product with the same UPC to the pending rows', () => {
    const { products, issues } = classifyCsvRows([
      header,
      row(),
      row({ Id: '2', UpcDescription: 'Otra' }),
    ]);
    expect(products).toHaveLength(1);
    expect(issues[0]).toMatchObject({ rowNumber: 3, reasonCode: 'DUPLICATED_UPC' });
  });

  it('infers the category from the subcategory prefix and warns about it', () => {
    const { products } = classifyCsvRows([header, row({ CategoryCode: 'BEB' })]);
    expect(products[0].categoryCode).toBe('LAC');
    expect(products[0].warnings).toContain('CATEGORY_INFERRED');
  });

  it('normalizes lowercase codes and trims spaces', () => {
    const { products } = classifyCsvRows([
      header,
      row({ CategoryCode: 'lac', SubCategoryCode: 'lac-yog', UpcCode: ' 778100434956 ' }),
    ]);
    expect(products[0]).toMatchObject({
      categoryCode: 'LAC',
      subcategoryCode: 'LAC-YOG',
      upcCode: '778100434956',
    });
  });

  it('rejects a row without subcategory', () => {
    const { issues } = classifyCsvRows([header, row({ SubCategoryCode: '' })]);
    expect(issues[0].reasonCode).toBe('MISSING_SUBCATEGORY');
  });

  it('rejects a row whose columns are shifted by an unquoted comma', () => {
    const shifted = [...row().slice(0, 2), ' Pack 2', ...row().slice(2)];
    const { issues } = classifyCsvRows([header, shifted]);
    expect(issues[0].reasonCode).toBe('INVALID_COLUMN_COUNT');
  });

  it('keeps products with bad dates and flags them', () => {
    const { products } = classifyCsvRows([
      header,
      row({ DateAdded: '2026-02-30T10:00:00Z' }),
      row({
        UpcCode: '036000291452',
        DateAdded: '2026-06-20T10:00:00Z',
        UpdatedDate: '2026-01-05T09:00:00Z',
      }),
    ]);
    expect(products[0].dateAdded).toBeNull();
    expect(products[0].warnings).toContain('MISSING_DATE_ADDED');
    expect(products[1].warnings).toContain('DATES_OUT_OF_ORDER');
  });

  it('throws when the header is not the expected one', () => {
    expect(() =>
      classifyCsvRows([
        ['Id', 'Nombre'],
        ['1', 'x'],
      ])
    ).toThrow('Unexpected CSV header');
  });

  it('accounts for every row of the real data/productos.csv', () => {
    const csv = readFileSync(
      join(__dirname, '..', '..', '..', '..', 'data', 'productos.csv'),
      'utf8'
    );
    const records: string[][] = parse(csv, { bom: true, relax_column_count: true });
    const { products, issues, duplicateRows } = classifyCsvRows(records);

    expect(records.length - 1).toBe(120);
    expect(products.length + issues.length + duplicateRows.length).toBe(120);
    expect(products).toHaveLength(113);
    expect(issues).toHaveLength(6);
    expect(duplicateRows).toHaveLength(1);
    expect(products.filter((p) => p.warnings.length > 0)).toHaveLength(7);
    // The leading zero of row Id 102 survives (it would be lost if the UPC were stored as a number).
    expect(products.map((p) => p.upcCode)).toContain('010433218194');
  });
});
