import { notFound } from 'next/navigation';
import { ArticleEditor, type EditorArticle } from '@/components/admin/ArticleEditor';
import { Notice } from '@/components/admin/ui';
import { ApiError } from '@/lib/api';
import { requireAuth } from '@/lib/admin/guard';
import { getForEdit } from '@/lib/admin/service';
import { articleJson } from '@/lib/admin/serialize';
import { repo } from '@/lib/repo';
import { mediaBaseUrl } from '@/lib/storage';

export const metadata = { title: 'Edit artikel' };

export default async function EditArticle({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { user } = await requireAuth(['admin', 'redaktur', 'wartawan']);
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  let article;
  try {
    article = await getForEdit(user, Number(id));
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
  const [tenants, tags] = await Promise.all([repo().tenants(), repo().tags()]);
  const json = articleJson(article, tenants);
  const initial: EditorArticle = {
    ...json, tags: tags.filter((t) => article.tagIds.includes(t.id)).map((t) => t.name), mediaBase: mediaBaseUrl(),
  };
  return (
    <div className="space-y-4">
      {(await searchParams).created && <Notice kind="ok">Draf dibuat. Lanjutkan menulis lalu simpan.</Notice>}
      <ArticleEditor initial={initial} mediaBase={mediaBaseUrl()} />
    </div>
  );
}
