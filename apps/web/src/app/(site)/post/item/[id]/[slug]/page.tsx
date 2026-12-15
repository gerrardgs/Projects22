import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BannerSlot } from '@/components/Ads';
import { CopyLink, ReadingProgress } from '@/components/ClientBits';
import { ViewBeacon } from '@/components/ViewBeacon';
import { Cover } from '@/components/Cover';
import { MostRead } from '@/components/MostRead';
import { SectionHeader, Story } from '@/components/Story';
import { currentOrigin, currentTenant } from '@/lib/current';
import { formatDateTime, readingMinutes, requestNow } from '@/lib/format';
import { repo } from '@/lib/repo';
import { cleanArticleHtml } from '@/lib/sanitize';
import { articlePath, categoryPath } from '@/lib/url-contract';
import { mediaUrl } from '@/lib/storage';

type Params = { params: Promise<{ id: string; slug: string }> };

async function load(params: Params['params']) {
  const { id } = await params;
  const tenant = await currentTenant();
  const a = /^\d+$/.test(id) ? await repo().article(tenant.id, Number(id)) : null;
  if (!a) notFound();
  return { tenant, a };
}

// Canonical always points to the primary domain (docs/SCHEMA.md, cross-domain canonical rule).
const canonicalFor = (a: { id: number; slug: string; primaryTenant: { hostname: string } }) =>
  `https://${a.primaryTenant.hostname}${articlePath(a)}`;

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { a } = await load(params);
  return {
    title: a.title,
    description: a.excerpt,
    alternates: { canonical: canonicalFor(a) },
    openGraph: {
      type: 'article', title: a.title, description: a.excerpt, publishedTime: a.publishedAt, section: a.category.name,
      // Link previews (WhatsApp, Facebook, X) show the cover; the old site sends og:image too.
      images: a.coverObjectKey ? [mediaUrl(a.coverObjectKey)!] : undefined,
    },
    twitter: { card: a.coverObjectKey ? 'summary_large_image' : 'summary', title: a.title, description: a.excerpt ?? undefined },
  };
}

export default async function ArticlePage({ params }: Params) {
  const { tenant, a } = await load(params);
  const r = repo();
  const now = requestNow();
  const [related, mostRead] = await Promise.all([
    r.latest(tenant.id, { categoryId: a.categoryId, limit: 4, excludeIds: [a.id] }),
    r.mostRead(tenant.id, 5),
  ]);
  const url = `${await currentOrigin()}${articlePath(a)}`;
  // Split at block boundaries so the mid-article box and ad land between paragraphs.
  const paragraphs = cleanArticleHtml(a.bodyHtml).split(/(?<=<\/(?:p|h2|h3|blockquote|ul|ol|figure|table)>)\s*/);
  let mid = Math.ceil(paragraphs.length / 2);
  if (paragraphs[mid - 1]?.startsWith('<h')) mid += 1; // never separate a subheading from its paragraph
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: a.title,
    description: a.excerpt,
    datePublished: a.publishedAt,
    articleSection: a.category.name,
    author: { '@type': 'Organization', name: a.author.displayName },
    publisher: { '@type': 'Organization', name: a.primaryTenant.displayName },
    mainEntityOfPage: canonicalFor(a),
  };

  return (
    <>
      <ReadingProgress />
      <ViewBeacon id={a.id} />
      {/* nosemgrep: typescript.react.security.audit.react-dangerouslysetinnerhtml.react-dangerouslysetinnerhtml -- JSON.stringify output with "<" escaped, cannot close the script tag */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-8 lg:grid-cols-12">
        <article className="lg:col-span-8">
          <nav className="text-xs font-semibold uppercase tracking-wider text-muted" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-ink">Beranda</Link>
            <span className="mx-2">/</span>
            <Link href={categoryPath(a.category)} className="text-ember hover:underline">{a.category.name}</Link>
          </nav>
          <h1 className="headline mt-3 text-[2rem] font-bold md:text-[2.75rem]">{a.title}</h1>
          <p className="mt-4 text-lg leading-relaxed text-ink-2">{a.excerpt}</p>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-y border-rule py-3">
            <div className="flex items-center gap-3">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-ink text-xs font-bold text-white">
                {a.author.displayName.split(' ').map((w) => w[0]).join('').slice(0, 2)}
              </span>
              <div className="text-sm">
                <div className="font-semibold">{a.author.displayName}</div>
                <div className="text-xs text-muted">
                  <time dateTime={a.publishedAt}>{formatDateTime(a.publishedAt)}</time> · {readingMinutes(a.bodyHtml)} menit baca
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <a className="rounded-full bg-[#0E7A4D] px-3 py-1.5 text-xs font-semibold text-white" href={`https://wa.me/?text=${encodeURIComponent(`${a.title} ${url}`)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
              <a className="rounded-full bg-ink px-3 py-1.5 text-xs font-semibold text-white" href={`https://x.com/intent/post?url=${encodeURIComponent(url)}&text=${encodeURIComponent(a.title)}`} target="_blank" rel="noopener noreferrer">X</a>
              <a className="rounded-full bg-[#1463C9] px-3 py-1.5 text-xs font-semibold text-white" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`} target="_blank" rel="noopener noreferrer">Facebook</a>
              <CopyLink url={url} />
            </div>
          </div>

          <figure className="mt-6">
            {a.kind === 'reel' && a.videoObjectKey ? (
              <video src={mediaUrl(a.videoObjectKey)!} controls playsInline preload="metadata" className="aspect-video w-full bg-black">
                <track kind="captions" />
              </video>
            ) : (
            <Cover seed={a.id} src={mediaUrl(a.coverObjectKey)} alt={a.title} categoryId={a.categoryId} ratio="16/9" />
            )}
            {!a.coverObjectKey && a.kind !== 'reel' && (
              <figcaption className="mt-2 text-xs text-muted">Ilustrasi. Foto asli dimuat dari cdn.lentera.co setelah migrasi media.</figcaption>
            )}
          </figure>

          {a.aiAssisted && (
            <aside className="mt-6 rounded-md border-l-4 border-amber bg-amber/10 p-4 text-sm">
              <strong>Keterbukaan:</strong> sebagian proses penyusunan artikel ini dibantu teknologi kecerdasan buatan dan
              telah diverifikasi redaksi, sesuai Peraturan Dewan Pers Nomor 1/PERATURAN-DP/I/2025.
            </aside>
          )}

          {/* nosemgrep: typescript.react.security.audit.react-dangerouslysetinnerhtml.react-dangerouslysetinnerhtml -- paragraphs come from cleanArticleHtml (sanitize-html allowlist) */}
          <div className="prose-lentera dropcap mt-8" dangerouslySetInnerHTML={{ __html: paragraphs.slice(0, mid).join('\n') }} />
          {related[0] && (
            <aside className="my-8 border-y-2 border-ink py-4">
              <span className="kicker text-ember">Baca juga</span>
              <Link href={articlePath(related[0])} className="mt-1 block text-lg font-bold hover:underline">{related[0].title}</Link>
            </aside>
          )}
          <BannerSlot code="article-inline" className="my-8" />
          {/* nosemgrep: typescript.react.security.audit.react-dangerouslysetinnerhtml.react-dangerouslysetinnerhtml -- paragraphs come from cleanArticleHtml (sanitize-html allowlist) */}
          <div className="prose-lentera" dangerouslySetInnerHTML={{ __html: paragraphs.slice(mid).join('\n') }} />

          <div className="mt-10 flex flex-wrap gap-2">
            <Link href={categoryPath(a.category)} className="rounded-full bg-ink px-3 py-1 text-sm font-medium text-white">{a.category.name}</Link>
            {a.tags.map((t) => (
              <Link key={t.id} href={`/tag/${t.slug}`} className="rounded-full bg-paper-2 px-3 py-1 text-sm font-medium hover:bg-rule">#{t.name}</Link>
            ))}
            <span className="rounded-full bg-paper-2 px-3 py-1 text-sm text-muted">{tenant.displayName}</span>
          </div>

          {related.length > 1 && (
            <section className="mt-12">
              <SectionHeader title={`Lainnya di ${a.category.name}`} href={categoryPath(a.category)} />
              <div className="grid gap-6 sm:grid-cols-3">
                {related.slice(1).map((x) => <Story key={x.id} a={x} variant="card" now={now} />)}
              </div>
            </section>
          )}
        </article>

        <aside className="lg:col-span-4">
          <div className="space-y-8 lg:sticky lg:top-6">
            <MostRead items={mostRead} />
            <BannerSlot code="article-sidebar" className="hidden lg:grid" />
          </div>
        </aside>
      </div>
    </>
  );
}
