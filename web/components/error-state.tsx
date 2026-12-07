import { CircleAlert } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import type { ApiError } from '@/lib/types';

/** Friendly error: the API message plus a support code. Never the technical detail. */
export function ErrorState({ error }: { error: ApiError }) {
  return (
    <Alert variant="destructive">
      <CircleAlert />
      <AlertTitle>{error.message}</AlertTitle>
      {error.requestId && (
        <AlertDescription>
          Código de soporte: <code className="font-mono text-xs">{error.requestId}</code>
        </AlertDescription>
      )}
    </Alert>
  );
}
