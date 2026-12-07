export type ProductFieldName = 'upcCode' | 'upcDescription' | 'categoryCode' | 'subCategoryCode';
export type ProductFieldErrors = Partial<Record<ProductFieldName, string>>;
export type ProductFormValues = Record<ProductFieldName, string>;

/** Same rules the API enforces (it answers 400 with the same messages). Checked before sending. */
export function validateProduct(values: ProductFormValues): ProductFieldErrors {
  const errors: ProductFieldErrors = {};
  const upcCode = values.upcCode.trim();
  if (!upcCode) {
    errors.upcCode = 'El código UPC es obligatorio.';
  } else if (!/^\d{12}$/.test(upcCode)) {
    errors.upcCode = 'El código UPC debe tener exactamente 12 dígitos.';
  }
  if (!values.categoryCode) {
    errors.categoryCode = 'La categoría es obligatoria.';
  }
  if (!values.subCategoryCode) {
    errors.subCategoryCode = 'La subcategoría es obligatoria.';
  }
  if (values.upcDescription.length > 255) {
    errors.upcDescription = 'La descripción no puede superar 255 caracteres.';
  }
  return errors;
}
