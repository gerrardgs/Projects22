import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { currentTenant } from '@/lib/current';
import { repo } from '@/lib/repo';
import { cleanArticleHtml } from '@/lib/sanitize';
import { pagePath } from '@/lib/url-contract';

type Props = { params: Promise<{ id: string }> };

async function load(params: Props['params']) {
  const { id } = await params;
  const tenant = await currentTenant();
  const p = /^\d+$/.test(id) ? await repo().page(tenant.id, Number(id)) : null;
  if (!p) notFound();
  return p;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await load(params);
  return { title: p.title, alternates: { canonical: pagePath(p) } };
}

export default async function StaticPage({ params }: Props) {
  const p = await load(params);
  return (
    <article className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="headline text-4xl font-bold">{p.title}</h1>
      {/* nosemgrep: typescript.react.security.audit.react-dangerouslysetinnerhtml.react-dangerouslysetinnerhtml -- HTML passed through cleanArticleHtml (sanitize-html allowlist) */}
      <div className="prose-lentera mt-6" dangerouslySetInnerHTML={{ __html: cleanArticleHtml(p.bodyHtml) }} />
    </article>
  );
}
