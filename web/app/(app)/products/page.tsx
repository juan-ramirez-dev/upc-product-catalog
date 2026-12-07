import { Download, Plus } from 'lucide-react';
import Link from 'next/link';
import { ErrorState } from '@/components/error-state';
import { ProductFilters } from '@/components/product-filters';
import { ProductsTable } from '@/components/products-table';
import { Button } from '@/components/ui/button';
import { categoryLabel } from '@/lib/format';
import { getCurrentUser, load } from '@/lib/server/load';
import type { ApiError, Category, Product, SubcategoryProducts } from '@/lib/types';

const CODE = /^[A-Za-z0-9-]{1,20}$/;

interface Listing {
  products?: Product[];
  error?: ApiError;
  /** Set when filtering by subcategory: which subcategory and which category it belongs to. */
  context?: SubcategoryProducts;
}

async function loadProducts(categoryCode: string, subCategoryCode: string): Promise<Listing> {
  if (subCategoryCode) {
    const result = await load<SubcategoryProducts>(
      `/subcategories/${encodeURIComponent(subCategoryCode)}/products`,
      { notFoundAsError: true }
    );
    return result.error
      ? { error: result.error }
      : { products: result.data.products, context: result.data };
  }
  const query = categoryCode ? `?categoryCode=${encodeURIComponent(categoryCode)}` : '';
  const result = await load<Product[]>(`/products${query}`);
  return result.error ? { error: result.error } : { products: result.data };
}

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ categoryCode?: string; subCategoryCode?: string }>;
}) {
  const params = await searchParams;
  const categoryCode = CODE.test(params.categoryCode ?? '') ? params.categoryCode!.toUpperCase() : '';
  const subCategoryCode =
    categoryCode && CODE.test(params.subCategoryCode ?? '') ? params.subCategoryCode!.toUpperCase() : '';

  const user = await getCurrentUser();
  const [listing, categories] = await Promise.all([
    loadProducts(categoryCode, subCategoryCode),
    load<Category[]>('/categories'),
  ]);
  const isAdmin = user.role === 'admin';
  const filtered = Boolean(categoryCode);
  const count = listing.products?.length ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Productos</h1>
          <p className="text-sm text-muted-foreground">
            {listing.context
              ? `${count} productos en ${categoryLabel(listing.context.subcategory.code, listing.context.subcategory.name)}, de la categoría ${categoryLabel(listing.context.category.code, listing.context.category.name)}.`
              : listing.products
                ? `${count} productos ${filtered ? 'con este filtro' : 'en el catálogo'}.`
                : 'Catálogo de productos.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            {/* Plain link: the browser downloads the file the Next server builds with the session. */}
            <a href="/api/export/products.csv" download>
              <Download />
              Descargar CSV
            </a>
          </Button>
          {isAdmin && (
            <Button asChild>
              <Link href="/products/new">
                <Plus />
                Nuevo producto
              </Link>
            </Button>
          )}
        </div>
      </div>
      {categories.data && (
        <ProductFilters
          key={`${categoryCode}|${subCategoryCode}`}
          categories={categories.data}
          categoryCode={categoryCode}
          subCategoryCode={subCategoryCode}
        />
      )}
      {listing.error ? (
        <ErrorState error={listing.error} />
      ) : (
        <ProductsTable products={listing.products ?? []} isAdmin={isAdmin} />
      )}
    </div>
  );
}
