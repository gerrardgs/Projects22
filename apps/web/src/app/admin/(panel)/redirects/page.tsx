import { RedirectsManager } from '@/components/admin/RedirectsManager';
import { requireAuth } from '@/lib/admin/guard';
import { repo } from '@/lib/repo';

export const metadata = { title: 'Redirect' };

export default async function RedirectsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAuth(['admin']);
  const tenants = await repo().tenants();
  const wanted = (await searchParams).tenant;
  const tenant = tenants.find((t) => t.code === wanted) ?? tenants[0];
  return <RedirectsManager code={tenant.code} items={await repo().redirects(tenant.id)} />;
}
