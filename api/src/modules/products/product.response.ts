import { toIsoUtc } from '../../common/utils/dates';
import { Product } from './product.entity';
import { PRODUCT_WARNING_MESSAGES, ProductWarningCode } from './product-warnings';

export interface ProductWarning {
  code: ProductWarningCode;
  message: string;
}

export interface ProductResponse {
  id: number;
  upcCode: string;
  upcDescription: string | null;
  categoryCode: string;
  categoryName: string | null;
  subCategoryCode: string;
  subCategoryName: string | null;
  dateAdded: string | null;
  updatedDate: string | null;
  addedBy: string | null;
  modifiedBy: string | null;
  warnings: ProductWarning[];
}

/** Product as the API returns it: camelCase fields and dates as `YYYY-MM-DDTHH:mm:ssZ`. */
export const toProductResponse = (product: Product): ProductResponse => ({
  id: product.id,
  upcCode: product.upcCode,
  upcDescription: product.upcDescription,
  categoryCode: product.subcategory.category.code,
  categoryName: product.subcategory.category.name,
  subCategoryCode: product.subcategory.code,
  subCategoryName: product.subcategory.name,
  dateAdded: product.dateAdded ? toIsoUtc(product.dateAdded) : null,
  updatedDate: product.updatedDate ? toIsoUtc(product.updatedDate) : null,
  addedBy: product.addedBy,
  modifiedBy: product.modifiedBy,
  warnings: product.warnings.map((code) => ({ code, message: PRODUCT_WARNING_MESSAGES[code] })),
});
