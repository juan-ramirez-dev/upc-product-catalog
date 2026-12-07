'use client';

import { X } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { apiRequest } from '@/lib/api-client';
import { categoryLabel } from '@/lib/format';
import type { Category, Subcategory } from '@/lib/types';

interface Props {
  categories: Category[];
  categoryCode: string;
  subCategoryCode: string;
}

/** Category → subcategory filters. They live in the URL so a filtered list can be shared or reloaded. */
export function ProductFilters({ categories, categoryCode, subCategoryCode }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [subcategories, setSubcategories] = useState<Subcategory[]>([]);

  useEffect(() => {
    if (!categoryCode) {
      setSubcategories([]);
      return;
    }
    let cancelled = false;
    void apiRequest<Subcategory[]>(
      `/categories/${encodeURIComponent(categoryCode)}/subcategories`
    ).then((result) => {
      if (!cancelled) {
        setSubcategories(result.ok ? result.data : []);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [categoryCode]);

  function apply(next: { categoryCode?: string; subCategoryCode?: string }): void {
    const params = new URLSearchParams();
    if (next.categoryCode) {
      params.set('categoryCode', next.categoryCode);
    }
    if (next.subCategoryCode) {
      params.set('subCategoryCode', next.subCategoryCode);
    }
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        value={categoryCode}
        // Changing the category clears the subcategory, as in the product form.
        onValueChange={(code) => apply({ categoryCode: code })}
      >
        <SelectTrigger className="w-56" aria-label="Filtrar por categoría">
          <SelectValue placeholder="Todas las categorías" />
        </SelectTrigger>
        <SelectContent>
          {categories.map((category) => (
            <SelectItem key={category.code} value={category.code}>
              {categoryLabel(category.code, category.name)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select
        value={subCategoryCode}
        onValueChange={(code) => apply({ categoryCode, subCategoryCode: code })}
        disabled={!categoryCode}
      >
        <SelectTrigger className="w-64" aria-label="Filtrar por subcategoría">
          <SelectValue
            placeholder={categoryCode ? 'Todas las subcategorías' : 'Primero elige una categoría'}
          />
        </SelectTrigger>
        <SelectContent>
          {subcategories.map((subcategory) => (
            <SelectItem key={subcategory.code} value={subcategory.code}>
              {categoryLabel(subcategory.code, subcategory.name)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {(categoryCode || subCategoryCode) && (
        <Button variant="ghost" size="sm" onClick={() => apply({})}>
          <X />
          Quitar filtros
        </Button>
      )}
    </div>
  );
}
