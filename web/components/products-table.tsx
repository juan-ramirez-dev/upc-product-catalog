'use client';

import { Eye, Pencil, Search, TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { DeleteProductButton } from '@/components/delete-product-button';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatDate } from '@/lib/format';
import type { Product } from '@/lib/types';

export function ProductsTable({ products, isAdmin }: { products: Product[]; isAdmin: boolean }) {
  const [query, setQuery] = useState('');

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return products;
    }
    return products.filter((p) =>
      [p.upcCode, p.upcDescription, p.categoryCode, p.categoryName, p.subCategoryCode, p.subCategoryName]
        .filter(Boolean)
        .some((value) => value!.toLowerCase().includes(q))
    );
  }, [products, query]);

  return (
    <div className="space-y-3">
      <div className="relative max-w-sm">
        <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar por descripción, UPC o categoría"
          className="pl-8"
          aria-label="Buscar productos"
        />
      </div>
      <div className="overflow-x-auto rounded-lg border bg-background">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Descripción</TableHead>
              <TableHead>UPC</TableHead>
              <TableHead>Categoría</TableHead>
              <TableHead>Subcategoría</TableHead>
              <TableHead>Fecha de alta</TableHead>
              <TableHead>Fecha de modificación</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visible.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                  {products.length === 0 ? 'Todavía no hay productos.' : 'Ningún producto coincide con la búsqueda.'}
                </TableCell>
              </TableRow>
            )}
            {visible.map((product) => (
              <TableRow key={product.id}>
                <TableCell className="max-w-64 font-medium">
                  <span className="flex items-center gap-1.5">
                    {isAdmin && product.warnings.length > 0 && (
                      <TriangleAlert
                        className="size-4 shrink-0 text-amber-500"
                        aria-label={`${product.warnings.length} advertencias`}
                      />
                    )}
                    <span className="truncate">
                      {product.upcDescription ?? <em className="text-muted-foreground">Sin descripción</em>}
                    </span>
                  </span>
                </TableCell>
                <TableCell className="font-mono text-xs">{product.upcCode}</TableCell>
                <TableCell title={product.categoryName ?? undefined}>{product.categoryCode}</TableCell>
                <TableCell title={product.subCategoryName ?? undefined}>{product.subCategoryCode}</TableCell>
                <TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(product.dateAdded)}</TableCell>
                <TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(product.updatedDate)}</TableCell>
                <TableCell>
                  <div className="flex justify-end gap-1">
                    <Button asChild variant="ghost" size="icon-sm" aria-label="Ver detalle">
                      <Link href={`/products/${product.id}`}>
                        <Eye />
                      </Link>
                    </Button>
                    {isAdmin && (
                      <>
                        <Button asChild variant="ghost" size="icon-sm" aria-label="Editar">
                          <Link href={`/products/${product.id}/edit`}>
                            <Pencil />
                          </Link>
                        </Button>
                        <DeleteProductButton product={product} compact />
                      </>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
