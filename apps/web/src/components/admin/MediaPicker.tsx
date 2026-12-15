'use client';

import { useState } from 'react';
import { listCentralMedia, type CentralMedia } from './client';
import { btn } from './ui';

// Central media library (Lentera pusat). Picking an image reuses its key, so the article on every
// domain links the one file on cdn.lentera.co instead of a copy.
export function MediaPicker({ onPick }: { onPick: (key: string) => void }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<CentralMedia[]>([]);
  const [next, setNext] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async (before?: number) => {
    try {
      const page = await listCentralMedia(before);
      setItems((cur) => (before ? [...cur, ...page.items] : page.items));
      setNext(page.next);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memuat pustaka');
    }
  };

  if (!open) {
    return (
      <button type="button" className={`${btn.ghost} mt-2 w-full`} onClick={() => { setOpen(true); void load(); }}>
        Pilih dari pustaka pusat
      </button>
    );
  }
  return (
    <div className="mt-2 rounded-md border border-rule p-2">
      <div className="mb-2 flex items-center justify-between text-xs">
        <span className="font-semibold">Pustaka pusat</span>
        <button type="button" className="underline" onClick={() => setOpen(false)}>Tutup</button>
      </div>
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
      {!error && !items.length && <p className="text-xs text-muted">Belum ada gambar.</p>}
      <ul className="grid max-h-72 grid-cols-3 gap-1 overflow-y-auto">
        {items.map((m) => (
          <li key={m.id}>
            <button type="button" className="block w-full focus-visible:outline-2" title={m.objectKey}
              onClick={() => { onPick(m.objectKey); setOpen(false); }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- thumbnails straight from the media host */}
              <img src={m.publicUrl} alt={`Gambar ${m.objectKey.split('/').pop()}`} loading="lazy" className="aspect-video w-full rounded object-cover" />
            </button>
          </li>
        ))}
      </ul>
      {next && <button type="button" className={`${btn.ghost} mt-2 w-full`} onClick={() => void load(next)}>Muat lagi</button>}
    </div>
  );
}
