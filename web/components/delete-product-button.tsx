'use client';

import { Loader2, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { apiRequest } from '@/lib/api-client';
import type { Product } from '@/lib/types';

interface Props {
  product: Pick<Product, 'id' | 'upcCode' | 'upcDescription'>;
  /** Where to go after deleting; by default the current list is refreshed. */
  redirectTo?: string;
  compact?: boolean;
}

export function DeleteProductButton({ product, redirectTo, compact }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const name = product.upcDescription ?? 'Producto sin descripción';

  async function confirm(): Promise<void> {
    setDeleting(true);
    const result = await apiRequest(`/products/${product.id}`, { method: 'DELETE' });
    setDeleting(false);
    if (!result.ok) {
      toast.error(result.error.message);
      return;
    }
    setOpen(false);
    toast.success(`Se eliminó "${name}".`);
    if (redirectTo) {
      router.push(redirectTo);
    }
    router.refresh();
  }

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button variant={compact ? 'ghost' : 'destructive'} size={compact ? 'icon-sm' : 'default'} aria-label={`Eliminar ${name}`}>
          <Trash2 className={compact ? 'text-destructive' : undefined} />
          {!compact && 'Eliminar'}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>¿Eliminar este producto?</AlertDialogTitle>
          <AlertDialogDescription>
            Vas a eliminar <strong>{name}</strong> (UPC {product.upcCode}). Dejará de aparecer en el
            catálogo; el registro se conserva internamente por si fue un error.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleting}>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            onClick={(event) => {
              event.preventDefault();
              void confirm();
            }}
            disabled={deleting}
            className="bg-destructive text-white hover:bg-destructive/90"
          >
            {deleting && <Loader2 className="animate-spin" />}
            Eliminar
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
