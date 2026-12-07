'use client';

import { CircleAlert, Loader2, TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { apiRequest } from '@/lib/api-client';
import { categoryLabel, formatDate } from '@/lib/format';
import type { ApiError, Category, Product, Subcategory } from '@/lib/types';

type FieldName = 'upcCode' | 'upcDescription' | 'categoryCode' | 'subCategoryCode';
type FieldErrors = Partial<Record<FieldName, string>>;

interface Props {
  categories: Category[];
  /** Present when editing. */
  product?: Product;
}

function validate(values: Record<FieldName, string>): FieldErrors {
  const errors: FieldErrors = {};
  if (!values.upcCode.trim()) {
    errors.upcCode = 'El código UPC es obligatorio.';
  } else if (!/^\d{12}$/.test(values.upcCode.trim())) {
    errors.upcCode = 'El código UPC debe tener exactamente 12 dígitos.';
  }
  if (!values.categoryCode) {
    errors.categoryCode = 'La categoría es obligatoria.';
  }
  if (!values.subCategoryCode) {
    errors.subCategoryCode = 'La subcategoría es obligatoria.';
  }
  if (values.upcDescription.length > 255) {
    errors.upcDescription = 'La descripción no puede superar 255 caracteres.';
  }
  return errors;
}

export function ProductForm({ categories, product }: Props) {
  const router = useRouter();
  const isEdit = Boolean(product);
  const [values, setValues] = useState<Record<FieldName, string>>({
    upcCode: product?.upcCode ?? '',
    upcDescription: product?.upcDescription ?? '',
    categoryCode: product?.categoryCode ?? '',
    subCategoryCode: product?.subCategoryCode ?? '',
  });
  const [subcategories, setSubcategories] = useState<Subcategory[]>([]);
  const [loadingSubcategories, setLoadingSubcategories] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<ApiError | null>(null);
  const [duplicateId, setDuplicateId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Dependent select (HU-E3): reload the subcategories of the chosen category.
  useEffect(() => {
    if (!values.categoryCode) {
      setSubcategories([]);
      return;
    }
    let cancelled = false;
    setLoadingSubcategories(true);
    void apiRequest<Subcategory[]>(`/categories/${encodeURIComponent(values.categoryCode)}/subcategories`).then(
      (result) => {
        if (cancelled) {
          return;
        }
        setLoadingSubcategories(false);
        if (result.ok) {
          setSubcategories(result.data);
        } else {
          setSubcategories([]);
          toast.error(result.error.message);
        }
      }
    );
    return () => {
      cancelled = true;
    };
  }, [values.categoryCode]);

  function setField(field: FieldName, value: string): void {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    if (field === 'upcCode') {
      setDuplicateId(null);
    }
  }

  /**
   * HU-02 #5: warn about a repeated UPC as soon as the field is complete, before sending the form.
   * It asks the API for that one code (no need to download the whole catalog). The API still
   * answers 409 on save, which is the real guarantee.
   */
  async function checkUpcAvailability(): Promise<void> {
    const upcCode = values.upcCode.trim();
    if (!/^\d{12}$/.test(upcCode) || upcCode === product?.upcCode) {
      return;
    }
    const result = await apiRequest<Product[]>(`/products?upcCode=${upcCode}`);
    const existing = result.ok ? result.data.find((p) => p.id !== product?.id) : undefined;
    if (existing) {
      setDuplicateId(existing.id);
      setErrors((current) => ({ ...current, upcCode: 'Ya existe un producto con este código UPC.' }));
    }
  }

  function changeCategory(code: string): void {
    // Changing the category clears the previous subcategory.
    setValues((current) => ({ ...current, categoryCode: code, subCategoryCode: '' }));
    setErrors((current) => ({ ...current, categoryCode: undefined, subCategoryCode: undefined }));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setFormError(null);
    setDuplicateId(null);
    const clientErrors = validate(values);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length > 0) {
      return;
    }

    setSubmitting(true);
    const body = {
      upcCode: values.upcCode.trim(),
      upcDescription: values.upcDescription.trim() || null,
      categoryCode: values.categoryCode,
      subCategoryCode: values.subCategoryCode,
    };
    const result = await apiRequest<Product>(isEdit ? `/products/${product!.id}` : '/products', {
      method: isEdit ? 'PATCH' : 'POST',
      body,
    });
    setSubmitting(false);

    if (result.ok) {
      toast.success(isEdit ? 'Se guardaron los cambios del producto.' : 'Se creó el producto.');
      router.push('/products');
      router.refresh();
      return;
    }

    const { error } = result;
    if (error.code === 'PRODUCT_UPC_ALREADY_EXISTS') {
      setDuplicateId(typeof error.data?.existingProductId === 'number' ? error.data.existingProductId : null);
      setErrors({ upcCode: error.message });
      return;
    }
    if (error.fields?.length) {
      setErrors(
        Object.fromEntries(error.fields.map((f) => [f.field, f.message])) as FieldErrors
      );
      return;
    }
    setFormError(error);
  }

  return (
    <Card>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-5" noValidate>
          {duplicateId !== null && (
            <Alert className="border-amber-300 bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              <TriangleAlert />
              <AlertTitle>Este código UPC ya existe</AlertTitle>
              <AlertDescription>
                <p>
                  Ya hay un producto registrado con el UPC {values.upcCode.trim()}.{' '}
                  <Link href={`/products/${duplicateId}`} className="font-medium underline underline-offset-4">
                    Ver el producto existente
                  </Link>
                </p>
              </AlertDescription>
            </Alert>
          )}
          {formError && (
            <Alert variant="destructive">
              <CircleAlert />
              <AlertTitle>{formError.message}</AlertTitle>
              {formError.requestId && (
                <AlertDescription>
                  Código de soporte: <code className="font-mono text-xs">{formError.requestId}</code>
                </AlertDescription>
              )}
            </Alert>
          )}

          <Field id="upcCode" label="Código UPC" required error={errors.upcCode} hint="12 dígitos, como aparece bajo el código de barras.">
            <Input
              id="upcCode"
              inputMode="numeric"
              maxLength={12}
              value={values.upcCode}
              onChange={(e) => setField('upcCode', e.target.value.replace(/\D/g, ''))}
              onBlur={() => void checkUpcAvailability()}
              aria-invalid={Boolean(errors.upcCode)}
              className="font-mono"
              placeholder="778100434956"
            />
          </Field>

          <Field id="upcDescription" label="Descripción" error={errors.upcDescription}>
            <Input
              id="upcDescription"
              value={values.upcDescription}
              onChange={(e) => setField('upcDescription', e.target.value)}
              aria-invalid={Boolean(errors.upcDescription)}
              placeholder="Leche Entera 1L"
            />
          </Field>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field id="categoryCode" label="Categoría" required error={errors.categoryCode}>
              <Select value={values.categoryCode} onValueChange={changeCategory}>
                <SelectTrigger id="categoryCode" className="w-full" aria-invalid={Boolean(errors.categoryCode)}>
                  <SelectValue placeholder="Elige una categoría" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((category) => (
                    <SelectItem key={category.code} value={category.code}>
                      {categoryLabel(category.code, category.name)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            <Field id="subCategoryCode" label="Subcategoría" required error={errors.subCategoryCode}>
              <Select
                value={values.subCategoryCode}
                onValueChange={(code) => setField('subCategoryCode', code)}
                disabled={!values.categoryCode || loadingSubcategories}
              >
                <SelectTrigger id="subCategoryCode" className="w-full" aria-invalid={Boolean(errors.subCategoryCode)}>
                  <SelectValue
                    placeholder={
                      !values.categoryCode
                        ? 'Primero elige una categoría'
                        : loadingSubcategories
                          ? 'Cargando…'
                          : 'Elige una subcategoría'
                    }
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
            </Field>
          </div>

          {product && (
            <dl className="grid gap-3 rounded-md bg-muted/50 p-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-muted-foreground">Fecha de alta</dt>
                <dd>{formatDate(product.dateAdded)} · {product.addedBy ?? 'Sin dato'}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Última modificación</dt>
                <dd>{formatDate(product.updatedDate)} · {product.modifiedBy ?? 'Sin dato'}</dd>
              </div>
              <p className="text-xs text-muted-foreground sm:col-span-2">
                Al guardar, la fecha y el usuario de modificación los registra el servidor.
              </p>
            </dl>
          )}

          <div className="flex flex-wrap justify-end gap-2">
            <Button asChild variant="outline" type="button">
              <Link href={product ? `/products/${product.id}` : '/products'}>Cancelar</Link>
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting && <Loader2 className="animate-spin" />}
              {isEdit ? 'Guardar cambios' : 'Crear producto'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function Field({
  id,
  label,
  required,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>
        {label}
        {required && <span className="text-destructive">*</span>}
      </Label>
      {children}
      {error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : (
        hint && <p className="text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  );
}
