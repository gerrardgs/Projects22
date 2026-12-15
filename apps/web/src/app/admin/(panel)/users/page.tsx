import { UsersManager } from '@/components/admin/UsersManager';
import { requireAuth } from '@/lib/admin/guard';
import { publicUser } from '@/lib/auth/session';
import { repo } from '@/lib/repo';

export const metadata = { title: 'Pengguna' };

export default async function UsersPage() {
  await requireAuth(['admin']);
  const [users, tenants] = await Promise.all([repo().users(), repo().tenants()]);
  return <UsersManager users={users.map(publicUser)} domains={tenants.map((t) => ({ id: t.id, code: t.code, displayName: t.displayName }))} />;
}
