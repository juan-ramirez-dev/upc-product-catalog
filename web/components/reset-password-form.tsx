'use client';

import { CircleAlert, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiRequest } from '@/lib/api-client';
import { validateNewPassword, type PasswordErrors } from '@/lib/password-validation';

export function ResetPasswordForm({ token }: { token: string | null }) {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [errors, setErrors] = useState<PasswordErrors>({});
  const [linkError, setLinkError] = useState<string | null>(
    token ? null : 'El enlace no es válido. Solicita uno nuevo.'
  );
  const [submitting, setSubmitting] = useState(false);

  // The token stays in memory only: remove it from the address bar and the browser history.
  useEffect(() => {
    if (token) {
      window.history.replaceState(null, '', '/reset-password');
    }
  }, [token]);

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const clientErrors = validateNewPassword(password, confirmation);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length > 0 || !token) {
      return;
    }
    setSubmitting(true);
    const result = await apiRequest<{ message: string }>('/auth/reset-password', {
      method: 'POST',
      body: { token, password },
    });
    setSubmitting(false);
    if (result.ok) {
      router.replace('/login?reset=1');
      return;
    }
    const passwordField = result.error.fields?.find((f) => f.field === 'password');
    if (passwordField) {
      setErrors({ password: passwordField.message });
    } else {
      setLinkError(result.error.message);
    }
  }

  return (
    <Card>
      <CardContent className="space-y-4">
        {linkError ? (
          <Alert variant="destructive">
            <CircleAlert />
            <AlertTitle>{linkError}</AlertTitle>
            <AlertDescription>
              <Link href="/forgot-password" className="font-medium underline underline-offset-4">
                Solicitar un enlace nuevo
              </Link>
            </AlertDescription>
          </Alert>
        ) : (
          <form onSubmit={onSubmit} className="space-y-4" noValidate>
            <div className="space-y-2">
              <Label htmlFor="password">Contraseña nueva</Label>
              <Input
                id="password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setErrors((current) => ({ ...current, password: undefined }));
                }}
                aria-invalid={Boolean(errors.password)}
                autoFocus
              />
              {errors.password && <p className="text-sm text-destructive">{errors.password}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirmation">Confirmar contraseña</Label>
              <Input
                id="confirmation"
                type="password"
                autoComplete="new-password"
                value={confirmation}
                onChange={(e) => {
                  setConfirmation(e.target.value);
                  setErrors((current) => ({ ...current, confirmation: undefined }));
                }}
                aria-invalid={Boolean(errors.confirmation)}
              />
              {errors.confirmation && (
                <p className="text-sm text-destructive">{errors.confirmation}</p>
              )}
            </div>
            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting && <Loader2 className="animate-spin" />}
              Guardar contraseña
            </Button>
          </form>
        )}
        <p className="text-center text-sm">
          <Link href="/login" className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
            Volver a iniciar sesión
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
