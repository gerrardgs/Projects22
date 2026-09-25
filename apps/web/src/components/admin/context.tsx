'use client';

import { useRouter } from 'next/navigation';
import { createContext, useContext } from 'react';
import type { Category, Role, Tenant } from '@/lib/types';
import { api } from './client';

type Ctx = {
  csrf: string;
  user: { id: number; email: string; displayName: string; role: Role; totpEnabled: boolean };
  tenants: Tenant[];
  categories: Category[];
};
const AdminCtx = createContext<Ctx | null>(null);

export function AdminProvider({ value, children }: { value: Ctx; children: React.ReactNode }) {
  return <AdminCtx.Provider value={value}>{children}</AdminCtx.Provider>;
}

export function useAdmin(): Ctx {
  const c = useContext(AdminCtx);
  if (!c) throw new Error('useAdmin outside AdminProvider');
  return c;
}

export function LogoutButton({ className = '' }: { className?: string }) {
  const { csrf } = useAdmin();
  const router = useRouter();
  return (
    <button type="button" className={className} onClick={async () => {
      await api('/auth/logout', { method: 'POST', csrf }).catch(() => {});
      router.replace('/admin/login');
      router.refresh();
    }}>Keluar</button>
  );
}
