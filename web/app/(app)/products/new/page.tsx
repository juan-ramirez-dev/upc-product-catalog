import { ErrorState } from '@/components/error-state';
import { ProductForm } from '@/components/product-form';
import { load, requireAdmin } from '@/lib/server/load';
import type { Category } from '@/lib/types';

export default async function NewProductPage() {
  await requireAdmin();
  const categories = await load<Category[]>('/categories');

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Nuevo producto</h1>
        <p className="text-sm text-muted-foreground">Los campos con * son obligatorios.</p>
      </div>
      {categories.error ? <ErrorState error={categories.error} /> : <ProductForm categories={categories.data} />}
    </div>
  );
}
