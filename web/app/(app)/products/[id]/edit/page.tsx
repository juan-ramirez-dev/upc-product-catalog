import { ErrorState } from '@/components/error-state';
import { ProductForm } from '@/components/product-form';
import { load, requireAdmin } from '@/lib/server/load';
import type { Category, Product } from '@/lib/types';

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const [product, categories] = await Promise.all([
    load<Product>(`/products/${encodeURIComponent(id)}`),
    load<Category[]>('/categories'),
  ]);
  const error = product.error ?? categories.error;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Editar producto</h1>
        <p className="text-sm text-muted-foreground">Los campos con * son obligatorios.</p>
      </div>
      {error ? (
        <ErrorState error={error} />
      ) : (
        <ProductForm categories={categories.data!} product={product.data!} />
      )}
    </div>
  );
}
