import { hasValidUpcCheckDigit } from '../../common/utils/upc';

export const PRODUCT_WARNING_MESSAGES = {
  MISSING_DESCRIPTION: 'El producto no tiene descripción.',
  INVALID_CHECK_DIGIT:
    'El dígito verificador del UPC no es válido. Revisa que el código esté bien escrito.',
  CATEGORY_INFERRED:
    'En el CSV la categoría estaba vacía o no correspondía a la subcategoría. Se asignó la categoría de la subcategoría.',
  MISSING_DATE_ADDED: 'La fecha de alta no existe o no era una fecha válida en el CSV.',
  MISSING_UPDATED_DATE: 'La fecha de modificación no existe o no era una fecha válida en el CSV.',
  DATES_OUT_OF_ORDER: 'La fecha de modificación es anterior a la fecha de alta.',
} as const;

export type ProductWarningCode = keyof typeof PRODUCT_WARNING_MESSAGES;

export interface WarningInput {
  upcCode: string;
  upcDescription: string | null;
  dateAdded: Date | null;
  updatedDate: Date | null;
}

/**
 * Data-quality warnings derived from the product's current state. Used by the initial load and by
 * create/update, so fixing the data in the form clears the warning.
 * `extra` carries warnings that only the CSV import can know (e.g. CATEGORY_INFERRED).
 */
export const computeWarnings = (
  product: WarningInput,
  extra: ProductWarningCode[] = []
): ProductWarningCode[] => {
  const warnings = new Set<ProductWarningCode>(extra);
  if (!product.upcDescription || product.upcDescription.trim() === '') {
    warnings.add('MISSING_DESCRIPTION');
  }
  if (!hasValidUpcCheckDigit(product.upcCode)) {
    warnings.add('INVALID_CHECK_DIGIT');
  }
  if (!product.dateAdded) {
    warnings.add('MISSING_DATE_ADDED');
  }
  if (!product.updatedDate) {
    warnings.add('MISSING_UPDATED_DATE');
  }
  if (product.dateAdded && product.updatedDate && product.updatedDate < product.dateAdded) {
    warnings.add('DATES_OUT_OF_ORDER');
  }
  return [...warnings];
};
