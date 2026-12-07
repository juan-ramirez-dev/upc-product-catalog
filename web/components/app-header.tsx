'use client';

import { Barcode, LogOut } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { apiRequest } from '@/lib/api-client';
import type { SessionUser } from '@/lib/types';
import { cn } from '@/lib/utils';

const ROLE_LABEL = { admin: 'Administrador', manager: 'Manager (solo lectura)' } as const;

export function AppHeader({ user }: { user: SessionUser }) {
  const router = useRouter();
  const pathname = usePathname();
  const [leaving, setLeaving] = useState(false);

  const links = [
    { href: '/products', label: 'Productos' },
    ...(user.role === 'admin' ? [{ href: '/warnings', label: 'Advertencias' }] : []),
  ];

  async function logout(): Promise<void> {
    setLeaving(true);
    await apiRequest('/auth/logout', { method: 'POST' });
    router.replace('/login');
    router.refresh();
  }

  return (
    <header className="border-b bg-background">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
        <Link href="/products" className="flex items-center gap-2 font-semibold">
          <Barcode className="size-5" />
          Catálogo UPC
        </Link>
        <nav className="flex gap-1">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                'rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground',
                pathname.startsWith(link.href) && 'bg-muted font-medium text-foreground'
              )}
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-3">
          <div className="hidden text-right sm:block">
            <p className="text-sm font-medium leading-tight">{user.email}</p>
            <Badge variant={user.role === 'admin' ? 'default' : 'secondary'} className="mt-0.5">
              {ROLE_LABEL[user.role]}
            </Badge>
          </div>
          <Button variant="outline" size="sm" onClick={logout} disabled={leaving}>
            <LogOut />
            Cerrar sesión
          </Button>
        </div>
      </div>
    </header>
  );
}
