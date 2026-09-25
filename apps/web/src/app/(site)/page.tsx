import Link from 'next/link';
import { BannerSlot } from '@/components/Ads';
import { Cover } from '@/components/Cover';
import { SectionHeader, Story } from '@/components/Story';
import { MostRead } from '@/components/MostRead';
import { currentTenant } from '@/lib/current';
import { repo } from '@/lib/repo';
import { articlePath, categoryPath, reelPath } from '@/lib/url-contract';
import type { ArticleView } from '@/lib/types';
import { requestNow } from '@/lib/format';
import { mediaUrl } from '@/lib/storage';

export default async function Home() {
  const tenant = await currentTenant();
  const r = repo();
  const now = requestNow();
  const latest = await r.latest(tenant.id, { limit: 12 });
  const [lead, ...rest] = latest;
  if (!lead) return <p className="mx-auto max-w-7xl px-4 py-20 text-muted">Belum ada berita.</p>;

  const used = latest.slice(0, 9).map((a) => a.id);
  const section = (categoryId: number, limit: number) =>
    r.latest(tenant.id, { categoryId, limit, excludeIds: used });
  // Several related desks merged into one block, newest first, so a thin desk never leaves gaps.
  const desks = async (ids: number[], limit: number) =>
    (await Promise.all(ids.map((c) => section(c, limit)))).flat()
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, limit);
  const [mostRead, gov, sport, world, biz, life, opinion, reels, cats] = await Promise.all([
    r.mostRead(tenant.id, 5),
    desks([9, 10, 14, 15], 5), section(17, 4), section(16, 4), desks([13, 27, 28], 4),
    Promise.all([23, 26, 24, 25, 85].map((c) => section(c, 2))).then((x) => x.flat()),
    Promise.all([19, 21, 20].map((c) => r.latest(tenant.id, { categoryId: c, limit: 2 }))).then((x) => x.flat()),
    r.latest(tenant.id, { kind: 'reel', limit: 6 }),
    r.categories(),
  ]);
  const cat = (id: number) => cats.find((c) => c.id === id)!;

  return (
    <div className="mx-auto max-w-7xl px-4">
      {/* Lead zone: text rail, hero, secondary stack. */}
      <section className="grid gap-8 py-6 lg:grid-cols-12">
        <div className="order-2 lg:order-1 lg:col-span-3">
          <SectionHeader title="Sorotan" />
          <ul className="divide-y divide-rule">
            {rest.slice(2, 8).map((a) => (
              <li key={a.id} className="py-3 first:pt-0"><Story a={a} variant="text" now={now} /></li>
            ))}
          </ul>
        </div>
        <div className="order-1 lg:order-2 lg:col-span-6">
          <Story a={lead} variant="hero" now={now} />
          <ul className="mt-4 space-y-2 border-t border-rule pt-3">
            {rest.slice(8, 11).map((a) => (
              <li key={a.id} className="flex gap-2 text-[0.95rem] font-semibold">
                <span className="text-ember">▸</span>
                <Link href={articlePath(a)} className="hover:underline">{a.title}</Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="order-3 space-y-6 lg:col-span-3">
          {rest.slice(0, 2).map((a) => <Story key={a.id} a={a} variant="card" now={now} />)}
          <MostRead items={mostRead} />
        </div>
      </section>

      <BannerSlot code="leaderboard" className="my-6 hidden md:grid" />
      <BannerSlot code="mobile-banner" className="my-6 md:hidden" />

      {gov.length > 0 && <FeatureGrid title="Pemerintahan & Hukum" href={categoryPath(cat(9))} items={gov} now={now} />}

      <VideoBand items={reels} />

      <section className="grid gap-10 py-8 lg:grid-cols-3">
        <ListColumn title="Olahraga" href={categoryPath(cat(17))} items={sport} now={now} />
        <ListColumn title="Dunia" href={categoryPath(cat(16))} items={world} now={now} />
        <div>
          <ListColumn title="Bisnis & Teknologi" href={categoryPath(cat(13))} items={biz} now={now} />
          <BannerSlot code="medium-rectangle" className="mt-6" />
        </div>
      </section>

      {opinion.length > 0 && <OpinionBand items={opinion} />}

      {life.length > 0 && (
        <section className="py-8">
          <SectionHeader title="Gaya Hidup & Plesiran" href={categoryPath(cat(23))} />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {life.slice(0, 4).map((a) => <Story key={a.id} a={a} variant="overlay" now={now} />)}
          </div>
          <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {life.slice(4, 8).map((a) => <Story key={a.id} a={a} variant="mini" now={now} />)}
          </div>
        </section>
      )}
    </div>
  );
}

function FeatureGrid({ title, href, items, now }: { title: string; href: string; items: ArticleView[]; now: number }) {
  const [big, ...small] = items;
  return (
    <section className="py-8">
      <SectionHeader title={title} href={href} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Story a={big} variant="hero" now={now} />
        <div className="grid content-start gap-6 sm:grid-cols-2">
          {small.map((a) => <Story key={a.id} a={a} variant="card" now={now} />)}
        </div>
      </div>
    </section>
  );
}

function ListColumn({ title, href, items, now }: { title: string; href: string; items: ArticleView[]; now: number }) {
  if (!items.length) return null;
  const [first, ...others] = items;
  return (
    <div>
      <SectionHeader title={title} href={href} />
      <Story a={first} variant="card" now={now} />
      <ul className="mt-4 space-y-4 border-t border-rule pt-4">
        {others.map((a) => <li key={a.id}><Story a={a} variant="row" now={now} /></li>)}
      </ul>
    </div>
  );
}

function VideoBand({ items }: { items: ArticleView[] }) {
  if (!items.length) return null;
  return (
    <section className="my-8 mx-[calc(50%-50vw)] bg-night py-10 text-white">
      <div className="mx-auto max-w-7xl px-4">
        <SectionHeader title="Reels" dark />
        <div className="no-scrollbar flex snap-x gap-5 overflow-x-auto pb-2">
          {items.map((a) => (
            <Link key={a.id} href={reelPath(a)} className="story w-44 shrink-0 snap-start sm:w-48">
              <Cover seed={a.id} src={mediaUrl(a.coverObjectKey)} alt={a.title} categoryId={a.categoryId} ratio="9/16" video label={a.category.name} className="rounded-lg" />
              <h3 className="story-title headline mt-3 text-lg font-bold">{a.title}</h3>
              <p className="mt-1 line-clamp-2 text-sm text-white/65">{a.excerpt}</p>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

function OpinionBand({ items }: { items: ArticleView[] }) {
  return (
    <section className="my-6 border-y-4 border-double border-ink py-8">
      <SectionHeader title="Opini & Kolom" />
      <div className="grid gap-8 md:grid-cols-3">
        {items.slice(0, 3).map((a) => (
          <Link key={a.id} href={articlePath(a)} className="story block">
            <span className="headline block text-5xl leading-none text-ember" aria-hidden="true">“</span>
            <h3 className="story-title headline -mt-2 text-xl font-bold italic">{a.title.replace(/^(Opini|Kolom|Tajuk): /, '')}</h3>
            <p className="mt-2 text-sm text-ink-2">{a.excerpt}</p>
            <div className="mt-3 flex items-center gap-2 text-xs font-semibold">
              <span className="grid h-7 w-7 place-items-center rounded-full bg-ink text-[10px] text-white">
                {a.author.displayName.split(' ').map((w) => w[0]).join('').slice(0, 2)}
              </span>
              {a.author.displayName} · <span className="text-ember">{a.category.name}</span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
