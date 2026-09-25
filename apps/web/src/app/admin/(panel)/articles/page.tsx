import Link from 'next/link';
import { StatusBadge } from '@/components/admin/ui';
import { requireAuth } from '@/lib/admin/guard';
import { formatDateTime } from '@/lib/format';
import { repo } from '@/lib/repo';
import type { ArticleStatus } from '@/lib/types';

const PER = 25;
const STATUSES: ArticleStatus[] = ['draft', 'review', 'published', 'unpublished'];

export default async function ArticlesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { user } = await requireAuth(['admin', 'redaktur', 'wartawan']);
  const sp = await searchParams;
  const store = repo();
  const tenants = await store.tenants();
  const status = STATUSES.includes(sp.status as ArticleStatus) ? (sp.status as ArticleStatus) : undefined;
  const tenant = tenants.find((t) => t.code === sp.tenant);
  const cursor = sp.cursor && /^\d+$/.test(sp.cursor) ? Number(sp.cursor) : undefined;
  const items = await store.adminArticles({ limit: PER, status, tenantId: tenant?.id, q: sp.q?.slice(0, 100) || undefined, cursor, authorId: user.role === 'wartawan' ? user.id : undefined });
  const code = (id: number) => tenants.find((t) => t.id === id)?.code;
  const qs = (extra: Record<string, string | undefined>) =>
    '?' + new URLSearchParams(Object.entries({ status: sp.status, tenant: sp.tenant, q: sp.q, ...extra }).filter(([, v]) => v) as [string, string][]).toString();
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-black tracking-tight">Artikel</h1>
        <Link href="/admin/articles/new" className="rounded-md bg-ink px-4 py-2 text-sm font-semibold text-white">+ Tulis baru</Link>
      </div>
      <form className="flex flex-wrap gap-2 rounded-xl border border-rule bg-white p-3">
        <input name="q" defaultValue={sp.q} placeholder="Cari judul…" className="min-w-48 flex-1 rounded-md border border-rule px-3 py-2 text-sm" />
        <select name="status" defaultValue={sp.status ?? ''} className="rounded-md border border-rule px-3 py-2 text-sm">
          <option value="">Semua status</option>{STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select name="tenant" defaultValue={sp.tenant ?? ''} className="rounded-md border border-rule px-3 py-2 text-sm">
          <option value="">Semua domain</option>{tenants.map((t) => <option key={t.id} value={t.code}>{t.displayName}</option>)}
        </select>
        <button className="rounded-md border border-ink px-4 py-2 text-sm font-semibold">Terapkan</button>
      </form>
      <div className="overflow-x-auto rounded-xl border border-rule bg-white">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-paper-2 text-left text-xs uppercase tracking-wide text-ink-2">
            <tr><th className="px-4 py-3">ID</th><th className="px-4 py-3">Judul</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Domain</th><th className="px-4 py-3">Diubah</th></tr>
          </thead>
          <tbody className="divide-y divide-rule">
            {items.map((a) => (
              <tr key={a.id} className="hover:bg-paper-2/60">
                <td className="px-4 py-3 font-mono text-xs text-muted">{a.id}</td>
                <td className="px-4 py-3"><Link href={`/admin/articles/${a.id}`} className="font-semibold hover:underline">{a.title}</Link>
                  {a.kind === 'reel' && <span className="ml-2 rounded bg-night px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">Reel</span>}</td>
                <td className="px-4 py-3"><StatusBadge status={a.status} /></td>
                <td className="px-4 py-3 text-xs">{a.tenantIds.length ? a.tenantIds.map(code).join(', ') : <span className="text-muted">belum tampil</span>}</td>
                <td className="px-4 py-3 text-xs text-muted">{formatDateTime(a.updatedAt)}</td>
              </tr>
            ))}
            {!items.length && <tr><td colSpan={5} className="px-4 py-10 text-center text-muted">Tidak ada artikel.</td></tr>}
          </tbody>
        </table>
      </div>
      {items.length === PER && (
        <Link href={qs({ cursor: String(items[items.length - 1].id) })} className="inline-block text-sm font-semibold text-ember">Muat berikutnya →</Link>
      )}
    </div>
  );
}
