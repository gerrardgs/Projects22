import type { Metadata } from 'next';
import Link from 'next/link';
import { AdminProvider, LogoutButton } from '@/components/admin/context';
import { requireAuth } from '@/lib/admin/guard';
import { publicUser } from '@/lib/auth/session';
import { repo } from '@/lib/repo';
import type { Role } from '@/lib/types';

export const metadata: Metadata = { title: { default: 'News Center', template: '%s | Lentera News Center' }, robots: { index: false, follow: false } };

const NAV: Array<{ href: string; label: string; roles: Role[] }> = [
  { href: '/admin', label: 'Ringkasan', roles: ['admin', 'redaktur', 'wartawan', 'iklan'] },
  { href: '/admin/articles', label: 'Artikel', roles: ['admin', 'redaktur', 'wartawan'] },
  { href: '/admin/articles/new', label: 'Tulis baru', roles: ['admin', 'redaktur', 'wartawan'] },
  { href: '/admin/iklan', label: 'Iklan & slot', roles: ['admin', 'iklan'] },
  { href: '/admin/redirects', label: 'Redirect URL lama', roles: ['admin'] },
  { href: '/admin/users', label: 'Pengguna', roles: ['admin'] },
];
const ROLE_LABEL: Record<Role, string> = { admin: 'Admin', redaktur: 'Redaktur', wartawan: 'Wartawan', iklan: 'Admin iklan' };

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const { user, session } = await requireAuth();
  const [tenants, categories] = await Promise.all([repo().tenants(), repo().categories()]);
  return (
    <AdminProvider value={{ csrf: session.csrfToken, user: publicUser(user), tenants, categories }}>
      <div className="min-h-screen bg-paper-2 md:grid md:grid-cols-[240px_1fr]">
        <aside className="border-b border-white/10 bg-night text-white md:sticky md:top-0 md:h-screen md:border-b-0">
          <div className="flex items-center justify-between px-5 py-5 md:block">
            <Link href="/admin" className="block">
              <span className="text-xl font-black tracking-tight">LENTERA</span>
              <span className="ml-1 text-xs font-semibold uppercase tracking-widest text-amber">News Center</span>
            </Link>
          </div>
          <nav className="no-scrollbar flex gap-1 overflow-x-auto px-3 pb-3 md:block md:space-y-1 md:pb-0" aria-label="Menu admin">
            {NAV.filter((n) => n.roles.includes(user.role)).map((n) => (
              <Link key={n.href} href={n.href} className="block shrink-0 rounded-md px-3 py-2 text-sm font-medium text-white/80 hover:bg-white/10 hover:text-white">{n.label}</Link>
            ))}
          </nav>
          <div className="hidden px-5 py-6 text-xs text-white/60 md:absolute md:bottom-0 md:block">
            <div className="font-semibold text-white">{user.displayName}</div>
            <div>{ROLE_LABEL[user.role]} · 2FA {user.totpEnabled ? 'aktif' : 'nonaktif'}</div>
            <LogoutButton className="mt-3 text-amber underline" />
          </div>
        </aside>
        <div className="min-w-0">
          <header className="flex items-center justify-end gap-4 border-b border-rule bg-white px-6 py-3 text-sm md:hidden">
            <span>{user.displayName}</span><LogoutButton className="font-semibold text-ember" />
          </header>
          <div className="mx-auto max-w-6xl p-4 md:p-8">{children}</div>
        </div>
      </div>
    </AdminProvider>
  );
}
