import { FileWarning, Pencil, Plus, TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import { ErrorState } from '@/components/error-state';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { load, requireAdmin } from '@/lib/server/load';
import type { WarningsResponse } from '@/lib/types';

const REASON_LABEL: Record<string, string> = {
  INVALID_COLUMN_COUNT: 'Columnas corridas',
  INVALID_UPC_FORMAT: 'UPC inválido',
  DUPLICATED_UPC: 'UPC repetido',
  MISSING_SUBCATEGORY: 'Sin subcategoría',
  INVALID_SUBCATEGORY: 'Subcategoría inválida',
};

export default async function WarningsPage() {
  await requireAdmin();
  const result = await load<WarningsResponse>('/warnings');
  if (result.error) {
    return <ErrorState error={result.error} />;
  }
  const { products, pendingRows } = result.data;

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Advertencias</h1>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Datos de la carga inicial que necesitan revisión. Nada se perdió: los productos con
          advertencias ya están en el catálogo, y las filas pendientes se conservan aquí para que
          las corrijas.
        </p>
      </div>

      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <TriangleAlert className="size-5 text-amber-500" />
          <h2 className="text-lg font-semibold">Productos con advertencias</h2>
          <Badge variant="secondary">{products.length}</Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          Están en el catálogo y funcionan, pero les falta o se les corrigió algo. Al editarlos y
          completar los datos, la advertencia desaparece.
        </p>
        <div className="overflow-x-auto rounded-lg border bg-background">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Producto</TableHead>
                <TableHead>UPC</TableHead>
                <TableHead>Qué revisar</TableHead>
                <TableHead className="text-right">Acción</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                    No hay productos con advertencias.
                  </TableCell>
                </TableRow>
              )}
              {products.map((product) => (
                <TableRow key={product.id}>
                  <TableCell className="font-medium">
                    <Link href={`/products/${product.id}`} className="hover:underline">
                      {product.upcDescription ?? <em className="text-muted-foreground">Sin descripción</em>}
                    </Link>
                  </TableCell>
                  <TableCell className="font-mono text-xs">{product.upcCode}</TableCell>
                  <TableCell className="min-w-72 whitespace-normal">
                    <ul className="list-disc space-y-0.5 pl-4 text-sm">
                      {product.warnings.map((warning) => (
                        <li key={warning.code}>{warning.message}</li>
                      ))}
                    </ul>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/products/${product.id}/edit`}>
                        <Pencil />
                        Corregir
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <FileWarning className="size-5 text-destructive" />
          <h2 className="text-lg font-semibold">Filas pendientes del CSV</h2>
          <Badge variant="secondary">{pendingRows.length}</Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          No pudieron entrar al catálogo sin romper una regla (UPC de 12 dígitos y único,
          subcategoría obligatoria). Para recuperarlas, crea el producto con los datos correctos.
        </p>
        <div className="overflow-x-auto rounded-lg border bg-background">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fila</TableHead>
                <TableHead>Id</TableHead>
                <TableHead>Motivo</TableHead>
                <TableHead>Datos originales</TableHead>
                <TableHead className="text-right">Acción</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pendingRows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                    No hay filas pendientes.
                  </TableCell>
                </TableRow>
              )}
              {pendingRows.map((row) => (
                <TableRow key={row.rowNumber}>
                  <TableCell className="tabular-nums">{row.rowNumber}</TableCell>
                  <TableCell className="tabular-nums">{row.sourceId ?? '—'}</TableCell>
                  <TableCell className="max-w-80 whitespace-normal">
                    <Badge variant="destructive" className="mb-1">
                      {REASON_LABEL[row.reasonCode] ?? row.reasonCode}
                    </Badge>
                    <p className="text-sm">{row.reason}</p>
                  </TableCell>
                  <TableCell className="max-w-80 whitespace-normal">
                    <code className="font-mono text-xs break-all text-muted-foreground">{row.raw.join(' | ')}</code>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button asChild variant="outline" size="sm">
                      <Link href="/products/new">
                        <Plus />
                        Crear
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>
    </div>
  );
}
