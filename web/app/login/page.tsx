import { Barcode } from 'lucide-react';
import { LoginForm } from '@/components/login-form';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ expired?: string }>;
}) {
  const { expired } = await searchParams;
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="flex flex-col items-center gap-2 text-center">
          <span className="flex size-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Barcode className="size-6" />
          </span>
          <h1 className="text-2xl font-semibold tracking-tight">Catálogo de productos UPC</h1>
          <p className="text-sm text-muted-foreground">Inicia sesión para consultar el catálogo.</p>
        </div>
        <LoginForm sessionExpired={expired === '1'} />
      </div>
    </main>
  );
}
