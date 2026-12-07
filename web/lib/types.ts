export type Role = 'admin' | 'manager';

export interface SessionUser {
  id: number;
  email: string;
  role: Role;
}

export interface ProductWarning {
  code: string;
  message: string;
}

export interface Product {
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

export interface Category {
  code: string;
  name: string | null;
}

export interface Subcategory {
  code: string;
  name: string | null;
  categoryCode: string;
}

export interface SubcategoryProducts {
  subcategory: { code: string; name: string | null };
  category: Category;
  products: Product[];
}

export interface PendingRow {
  rowNumber: number;
  sourceId: string | null;
  reasonCode: string;
  reason: string;
  raw: string[];
}

export interface WarningsResponse {
  products: Product[];
  pendingRows: PendingRow[];
}

export interface FieldError {
  field: string;
  message: string;
}

/** Error shape shared by the Nest API and the Next BFF. Never contains technical detail. */
export interface ApiError {
  code: string;
  message: string;
  requestId?: string;
  fields?: FieldError[];
  data?: Record<string, unknown>;
}

export type ApiResult<T> =
  | { ok: true; status: number; data: T }
  | { ok: false; status: number; error: ApiError };
