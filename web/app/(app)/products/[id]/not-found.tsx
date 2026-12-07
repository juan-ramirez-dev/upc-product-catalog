import { SearchX } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function ProductNotFound() {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border bg-background px-6 py-16 text-center">
      <SearchX className="size-10 text-muted-foreground" />
      <h1 className="text-xl font-semibold">El producto no existe</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        Puede que se haya eliminado o que el enlace no sea correcto.
      </p>
      <Button asChild variant="outline">
        <Link href="/products">Volver a productos</Link>
      </Button>
    </div>
  );
}
