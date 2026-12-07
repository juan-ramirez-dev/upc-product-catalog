import { parseIsoUtc } from '../../common/utils/dates';
import { isUpcFormat } from '../../common/utils/upc';
import { computeWarnings, ProductWarningCode } from '../products/product-warnings';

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

export interface ProductRow {
  rowNumber: number;
  sourceId: number | null;
  upcCode: string;
  upcDescription: string | null;
  categoryCode: string;
  subcategoryCode: string;
  dateAdded: Date | null;
  updatedDate: Date | null;
  addedBy: string | null;
  modifiedBy: string | null;
  warnings: ProductWarningCode[];
}

export interface IssueRow {
  rowNumber: number;
  sourceId: string | null;
  reasonCode:
    | 'INVALID_COLUMN_COUNT'
    | 'INVALID_UPC_FORMAT'
    | 'DUPLICATED_UPC'
    | 'MISSING_SUBCATEGORY'
    | 'INVALID_SUBCATEGORY';
  reason: string;
  raw: string[];
}

export interface ClassifiedCsv {
  products: ProductRow[];
  issues: IssueRow[];
  /** Rows identical to an earlier row: ignored, only counted. */
  duplicateRows: number[];
}

const SUBCATEGORY_PATTERN = /^([A-Z0-9]+)-[A-Z0-9]+$/;

const emptyToNull = (value: string): string | null => (value === '' ? null : value);

/**
 * Decides, row by row, what the initial load does with the CSV:
 * - a valid row (maybe with warnings) becomes a product,
 * - a row that breaks a hard rule (UPC format, duplicated UPC, no subcategory, broken columns)
 *   becomes an import issue with its reason,
 * - an exact copy of an earlier row is ignored.
 * Pure function: no database access, so it is unit-tested against the real file.
 */
export const classifyCsvRows = (records: string[][]): ClassifiedCsv => {
  const [header, ...rows] = records;
  if (!header || CSV_COLUMNS.some((column, i) => header[i]?.trim() !== column)) {
    throw new Error(`Unexpected CSV header: ${header?.join(',')}`);
  }

  const products: ProductRow[] = [];
  const issues: IssueRow[] = [];
  const duplicateRows: number[] = [];
  const seenRows = new Set<string>();
  const upcOwner = new Map<string, { rowNumber: number; sourceId: number | null }>();

  rows.forEach((raw, index) => {
    const rowNumber = index + 2;
    const cells = raw.map((cell) => cell.trim());
    const issue = (reasonCode: IssueRow['reasonCode'], reason: string): void => {
      issues.push({ rowNumber, sourceId: emptyToNull(cells[0] ?? ''), reasonCode, reason, raw });
    };

    if (cells.length !== CSV_COLUMNS.length) {
      issue(
        'INVALID_COLUMN_COUNT',
        `La fila tiene ${cells.length} columnas y se esperaban ${CSV_COLUMNS.length}. Probablemente hay una coma sin comillas en la descripción.`
      );
      return;
    }

    const key = cells.join('\u0000');
    if (seenRows.has(key)) {
      duplicateRows.push(rowNumber);
      return;
    }
    seenRows.add(key);

    const [
      id,
      description,
      upcCode,
      rawCategory,
      rawSubcategory,
      added,
      updated,
      addedBy,
      modifiedBy,
    ] = cells;
    const categoryCode = rawCategory.toUpperCase();
    const subcategoryCode = rawSubcategory.toUpperCase();
    const sourceId = /^\d+$/.test(id) ? Number(id) : null;

    if (!isUpcFormat(upcCode)) {
      issue('INVALID_UPC_FORMAT', `El UPC "${upcCode}" no tiene exactamente 12 dígitos numéricos.`);
      return;
    }
    const owner = upcOwner.get(upcCode);
    if (owner) {
      issue(
        'DUPLICATED_UPC',
        `El UPC ${upcCode} ya pertenece al producto de la fila ${owner.rowNumber} (Id ${owner.sourceId ?? 'sin Id'}).`
      );
      return;
    }
    if (subcategoryCode === '') {
      issue(
        'MISSING_SUBCATEGORY',
        'La fila no tiene subcategoría y todo producto debe pertenecer a una.'
      );
      return;
    }
    const subcategoryMatch = SUBCATEGORY_PATTERN.exec(subcategoryCode);
    if (!subcategoryMatch) {
      issue(
        'INVALID_SUBCATEGORY',
        `La subcategoría "${subcategoryCode}" no tiene el formato CATEGORIA-SUBCATEGORIA.`
      );
      return;
    }

    // The subcategory code carries its category as prefix (LAC-YOG belongs to LAC).
    const inferredCategory = subcategoryMatch[1];
    const extra: ProductWarningCode[] =
      categoryCode !== inferredCategory ? ['CATEGORY_INFERRED'] : [];
    const dateAdded = parseIsoUtc(added);
    const updatedDate = parseIsoUtc(updated);
    const upcDescription = emptyToNull(description);

    upcOwner.set(upcCode, { rowNumber, sourceId });
    products.push({
      rowNumber,
      sourceId,
      upcCode,
      upcDescription,
      categoryCode: inferredCategory,
      subcategoryCode,
      dateAdded,
      updatedDate,
      addedBy: emptyToNull(addedBy),
      modifiedBy: emptyToNull(modifiedBy),
      warnings: computeWarnings({ upcCode, upcDescription, dateAdded, updatedDate }, extra),
    });
  });

  return { products, issues, duplicateRows };
};
