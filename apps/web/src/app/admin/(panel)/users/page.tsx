import { UsersManager } from '@/components/admin/UsersManager';
import { requireAuth } from '@/lib/admin/guard';
import { publicUser } from '@/lib/auth/session';
import { repo } from '@/lib/repo';

export const metadata = { title: 'Pengguna' };

export default async function UsersPage() {
  await requireAuth(['admin']);
  return <UsersManager users={(await repo().users()).map(publicUser)} />;
}
