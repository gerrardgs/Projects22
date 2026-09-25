import Link from 'next/link';
import type { ArticleView } from '@/lib/types';
import { articlePath } from '@/lib/url-contract';

export function MostRead({ items }: { items: ArticleView[] }) {
  return (
    <section aria-labelledby="terpopuler" className="rounded-md bg-paper-2 p-4">
      <h2 id="terpopuler" className="mb-3 flex items-center gap-2 text-sm font-extrabold uppercase tracking-wide">
        <span className="inline-block h-3.5 w-1.5 bg-ember" aria-hidden="true" /> Terpopuler
      </h2>
      <ol className="space-y-3">
        {items.map((a, i) => (
          <li key={a.id} className="flex gap-3">
            <span className="headline w-6 shrink-0 text-2xl font-bold leading-none text-ember/80">{i + 1}</span>
            <Link href={articlePath(a)} className="text-sm font-semibold leading-snug hover:underline">{a.title}</Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
