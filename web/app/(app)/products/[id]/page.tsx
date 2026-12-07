import { ArrowLeft, Pencil, TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import { DeleteProductButton } from '@/components/delete-product-button';
import { ErrorState } from '@/components/error-state';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { categoryLabel, formatDate } from '@/lib/format';
import { getCurrentUser, load } from '@/lib/server/load';
import type { Product } from '@/lib/types';

export default async function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  const result = await load<Product>(`/products/${encodeURIComponent(id)}`);
  if (result.error) {
    return <ErrorState error={result.error} />;
  }
  const product = result.data;
  const isAdmin = user.role === 'admin';

  const fields: [string, React.ReactNode][] = [
    ['Código UPC', <span key="upc" className="font-mono">{product.upcCode}</span>],
    ['Categoría', categoryLabel(product.categoryCode, product.categoryName)],
    ['Subcategoría', categoryLabel(product.subCategoryCode, product.subCategoryName)],
    ['Fecha de alta', formatDate(product.dateAdded)],
    ['Creado por', product.addedBy ?? 'Sin dato'],
    ['Fecha de modificación', formatDate(product.updatedDate)],
    ['Modificado por', product.modifiedBy ?? 'Sin dato'],
  ];

  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm">
        <Link href="/products">
          <ArrowLeft />
          Volver a productos
        </Link>
      </Button>
      <Card>
        <CardHeader className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm text-muted-foreground">Producto #{product.id}</p>
            <CardTitle className="text-2xl">
              {product.upcDescription ?? <em className="text-muted-foreground">Sin descripción</em>}
            </CardTitle>
          </div>
          {isAdmin && (
            <div className="flex gap-2">
              <Button asChild variant="outline">
                <Link href={`/products/${product.id}/edit`}>
                  <Pencil />
                  Editar
                </Link>
              </Button>
              <DeleteProductButton product={product} redirectTo="/products" />
            </div>
          )}
        </CardHeader>
        <CardContent className="space-y-6">
          {isAdmin && product.warnings.length > 0 && (
            <Alert className="border-amber-300 bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              <TriangleAlert />
              <AlertTitle>Este producto tiene datos por revisar</AlertTitle>
              <AlertDescription>
                <ul className="list-disc pl-4">
                  {product.warnings.map((warning) => (
                    <li key={warning.code}>{warning.message}</li>
                  ))}
                </ul>
              </AlertDescription>
            </Alert>
          )}
          <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            {fields.map(([label, value]) => (
              <div key={label} className="border-b pb-3">
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="font-medium">{value}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}
