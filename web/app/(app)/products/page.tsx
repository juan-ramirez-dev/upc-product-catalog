import { Download, Plus } from 'lucide-react';
import Link from 'next/link';
import { ErrorState } from '@/components/error-state';
import { ProductsTable } from '@/components/products-table';
import { Button } from '@/components/ui/button';
import { getCurrentUser, load } from '@/lib/server/load';
import type { Product } from '@/lib/types';

export default async function ProductsPage() {
  const user = await getCurrentUser();
  const result = await load<Product[]>('/products');
  const isAdmin = user.role === 'admin';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Productos</h1>
          <p className="text-sm text-muted-foreground">
            {result.data ? `${result.data.length} productos en el catálogo.` : 'Catálogo de productos.'}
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
      {result.error ? (
        <ErrorState error={result.error} />
      ) : (
        <ProductsTable products={result.data} isAdmin={isAdmin} />
      )}
    </div>
  );
}
