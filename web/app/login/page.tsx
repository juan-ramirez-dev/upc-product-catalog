import { AuthShell } from '@/components/auth-shell';
import { LoginForm } from '@/components/login-form';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ expired?: string; reset?: string }>;
}) {
  const { expired, reset } = await searchParams;
  const notice =
    reset === '1'
      ? 'Tu contraseña se actualizó. Inicia sesión con la nueva.'
      : expired === '1'
        ? 'Tu sesión terminó. Inicia sesión de nuevo.'
        : null;

  return (
    <AuthShell title="Catálogo de productos UPC" subtitle="Inicia sesión para consultar el catálogo.">
      <LoginForm notice={notice} />
    </AuthShell>
  );
}
