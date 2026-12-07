import { AuthShell } from '@/components/auth-shell';
import { ResetPasswordForm } from '@/components/reset-password-form';

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return (
    <AuthShell
      title="Elige una contraseña nueva"
      subtitle="Al menos 8 caracteres, con una letra y un número."
    >
      <ResetPasswordForm token={token ?? null} />
    </AuthShell>
  );
}
