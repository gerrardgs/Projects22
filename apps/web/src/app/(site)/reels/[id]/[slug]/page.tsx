import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Cover } from '@/components/Cover';
import { ViewBeacon } from '@/components/ViewBeacon';
import { currentTenant } from '@/lib/current';
import { formatDateTime } from '@/lib/format';
import { repo } from '@/lib/repo';
import { mediaUrl } from '@/lib/storage';
import { categoryPath, reelPath } from '@/lib/url-contract';

type Props = { params: Promise<{ id: string }> };

async function load(params: Props['params']) {
  const { id } = await params;
  const tenant = await currentTenant();
  const a = /^\d+$/.test(id) ? await repo().article(tenant.id, Number(id)) : null;
  if (!a || a.kind !== 'reel') notFound();
  return { tenant, a };
}

// Legacy /reels/{id}/{slug}?videoId={id} pages are self-canonical (observed 25 Sep 2026), so the
// canonical stays on the reels path. The same id also answers at /post/item/{id}/{slug}.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { a } = await load(params);
  return {
    title: a.title, description: a.excerpt,
    alternates: { canonical: `https://${a.primaryTenant.hostname}${reelPath(a)}` },
    openGraph: { type: 'video.other', title: a.title, description: a.excerpt },
  };
}

export default async function ReelPage({ params }: Props) {
  const { tenant, a } = await load(params);
  const more = (await repo().latest(tenant.id, { kind: 'reel', limit: 7, excludeIds: [a.id] })).slice(0, 6);
  const video = mediaUrl(a.videoObjectKey);
  return (
    <div className="bg-night text-white">
      <ViewBeacon id={a.id} />
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-10 md:grid-cols-[minmax(0,420px)_1fr]">
        <div className="mx-auto w-full max-w-[420px]">
          <div className="relative overflow-hidden rounded-2xl bg-black" style={{ aspectRatio: '9/16' }}>
            {video ? (
              <video src={video} controls playsInline preload="metadata" className="absolute inset-0 h-full w-full object-cover" poster={mediaUrl(a.coverObjectKey) ?? undefined}>
                <track kind="captions" />
              </video>
            ) : (
              <Cover seed={a.id} categoryId={a.categoryId} ratio="9/16" video />
            )}
          </div>
        </div>
        <div className="md:pt-6">
          <Link href={categoryPath(a.category)} className="kicker text-amber hover:underline">{a.category.name}</Link>
          <h1 className="headline mt-3 text-3xl font-bold md:text-4xl">{a.title}</h1>
          <p className="mt-4 text-lg text-white/75">{a.excerpt}</p>
          <p className="mt-3 text-sm text-white/50"><time dateTime={a.publishedAt}>{formatDateTime(a.publishedAt)}</time> · {a.author.displayName}</p>
          {more.length > 0 && (
            <section className="mt-10">
              <h2 className="kicker mb-4 text-white/70">Reels lainnya</h2>
              <div className="grid grid-cols-3 gap-3">
                {more.map((m) => (
                  <Link key={m.id} href={reelPath(m)} className="story block">
                    <Cover seed={m.id} src={mediaUrl(m.coverObjectKey)} alt={m.title} categoryId={m.categoryId} ratio="9/16" video className="rounded-lg" />
                    <span className="story-title mt-2 line-clamp-2 block text-xs font-semibold">{m.title}</span>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
