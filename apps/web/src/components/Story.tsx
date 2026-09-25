import Link from 'next/link';
import type { ArticleView } from '@/lib/types';
import { articlePath, categoryPath } from '@/lib/url-contract';
import { timeAgo } from '@/lib/format';
import { Cover } from './Cover';
import { mediaUrl } from '@/lib/storage';

const FRESH_MS = 3 * 60 * 60 * 1000;

export function Kicker({ a, now }: { a: ArticleView; now: number }) {
  const fresh = now - new Date(a.publishedAt).getTime() < FRESH_MS;
  return (
    <span className="flex items-center gap-2">
      {fresh && <span className="kicker rounded-sm bg-ember px-1.5 py-0.5 text-white">Terkini</span>}
      <span className="kicker text-ember">{a.category.name}</span>
    </span>
  );
}

export function Meta({ a, now }: { a: ArticleView; now: number }) {
  return (
    <span className="text-xs text-muted">
      {timeAgo(a.publishedAt, now)}
      {a.aiAssisted && <span className="ml-2 rounded-sm border border-rule px-1 py-px text-[10px]">Berbantuan AI</span>}
    </span>
  );
}

type Variant = 'hero' | 'card' | 'row' | 'text' | 'overlay' | 'mini';

export function Story({ a, variant, now }: { a: ArticleView; variant: Variant; now: number }) {
  const href = articlePath(a);
  if (variant === 'hero') {
    return (
      <Link href={href} className="story block">
        <Cover seed={a.id} src={mediaUrl(a.coverObjectKey)} alt={a.title} categoryId={a.categoryId} ratio="16/9" />
        <div className="mt-3"><Kicker a={a} now={now} /></div>
        <h2 className="story-title headline mt-2 text-3xl font-bold md:text-[2.6rem]">{a.title}</h2>
        <p className="mt-3 text-[1.05rem] leading-relaxed text-ink-2">{a.excerpt}</p>
        <div className="mt-2"><Meta a={a} now={now} /></div>
      </Link>
    );
  }
  if (variant === 'overlay') {
    return (
      <Link href={href} className="story relative block overflow-hidden">
        <Cover seed={a.id} src={mediaUrl(a.coverObjectKey)} alt={a.title} categoryId={a.categoryId} ratio="4/3" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-4 text-white">
          <span className="kicker text-amber">{a.category.name}</span>
          <h3 className="story-title headline mt-1 text-xl font-bold">{a.title}</h3>
        </div>
      </Link>
    );
  }
  if (variant === 'card') {
    return (
      <Link href={href} className="story block">
        <Cover seed={a.id} src={mediaUrl(a.coverObjectKey)} alt={a.title} categoryId={a.categoryId} ratio="3/2" />
        <div className="mt-2.5"><Kicker a={a} now={now} /></div>
        <h3 className="story-title headline mt-1.5 text-lg font-bold">{a.title}</h3>
        <div className="mt-1"><Meta a={a} now={now} /></div>
      </Link>
    );
  }
  if (variant === 'row') {
    return (
      <Link href={href} className="story flex gap-3">
        <div className="min-w-0 flex-1">
          <span className="kicker text-ember">{a.category.name}</span>
          <h3 className="story-title mt-1 text-[0.97rem] font-semibold leading-snug">{a.title}</h3>
          <div className="mt-1"><Meta a={a} now={now} /></div>
        </div>
        <Cover seed={a.id} src={mediaUrl(a.coverObjectKey)} alt={a.title} categoryId={a.categoryId} ratio="1/1" className="w-20 shrink-0 sm:w-24" />
      </Link>
    );
  }
  if (variant === 'mini') {
    return (
      <Link href={href} className="story block">
        <Cover seed={a.id} src={mediaUrl(a.coverObjectKey)} alt={a.title} categoryId={a.categoryId} ratio="16/9" />
        <h3 className="story-title mt-2 text-sm font-semibold leading-snug">{a.title}</h3>
      </Link>
    );
  }
  return (
    <Link href={href} className="story block">
      <h3 className="story-title text-[0.97rem] font-semibold leading-snug">{a.title}</h3>
      <div className="mt-1"><Meta a={a} now={now} /></div>
    </Link>
  );
}

export function SectionHeader({ title, href, dark }: { title: string; href?: string; dark?: boolean }) {
  return (
    <div className={`mb-4 flex items-end justify-between border-b-2 pb-2 ${dark ? 'border-white/20' : 'border-ink'}`}>
      <h2 className="flex items-center gap-2 text-lg font-extrabold uppercase tracking-wide">
        <span className="inline-block h-4 w-1.5 bg-ember" aria-hidden="true" />
        {title}
      </h2>
      {href && (
        <Link href={href} className={`text-sm font-semibold hover:underline ${dark ? 'text-white/70' : 'text-muted'}`}>
          Lihat semua →
        </Link>
      )}
    </div>
  );
}

export const catHref = categoryPath;
