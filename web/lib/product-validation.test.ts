import { describe, expect, it } from 'vitest';
import { validateProduct, type ProductFormValues } from './product-validation';

const valid: ProductFormValues = {
  upcCode: '778100434956',
  upcDescription: 'Leche Entera 1L',
  categoryCode: 'LAC',
  subCategoryCode: 'LAC-LEC',
};

describe('validateProduct', () => {
  it('accepts a complete product', () => {
    expect(validateProduct(valid)).toEqual({});
  });

  it('requires UPC, category and subcategory, and names each missing field', () => {
    expect(
      validateProduct({ upcCode: '', upcDescription: '', categoryCode: '', subCategoryCode: '' })
    ).toEqual({
      upcCode: 'El código UPC es obligatorio.',
      categoryCode: 'La categoría es obligatoria.',
      subCategoryCode: 'La subcategoría es obligatoria.',
    });
  });

  it('allows an empty description', () => {
    expect(validateProduct({ ...valid, upcDescription: '' })).toEqual({});
  });

  it.each(['12345', '7781004349560', '77810043495A'])('rejects the UPC %s', (upcCode) => {
    expect(validateProduct({ ...valid, upcCode }).upcCode).toBe(
      'El código UPC debe tener exactamente 12 dígitos.'
    );
  });

  it('keeps leading zeros as a valid UPC', () => {
    expect(validateProduct({ ...valid, upcCode: '010433218194' })).toEqual({});
  });

  it('limits the description to 255 characters', () => {
    expect(validateProduct({ ...valid, upcDescription: 'x'.repeat(256) }).upcDescription).toBe(
      'La descripción no puede superar 255 caracteres.'
    );
  });
});
