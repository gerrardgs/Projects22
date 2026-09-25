'use client';

import { useEffect, useState } from 'react';

export function ReadingProgress() {
  const [p, setP] = useState(0);
  useEffect(() => {
    const on = () => {
      const el = document.documentElement;
      const max = el.scrollHeight - el.clientHeight;
      setP(max > 0 ? Math.min(1, el.scrollTop / max) : 0);
    };
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  return (
    <div className="fixed inset-x-0 top-0 z-40 h-1 bg-transparent" aria-hidden="true">
      <div className="h-full origin-left bg-ember" style={{ transform: `scaleX(${p})` }} />
    </div>
  );
}

export function CopyLink({ url }: { url: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(url);
          setDone(true);
          setTimeout(() => setDone(false), 2000);
        } catch {
          window.prompt('Salin tautan:', url);
        }
      }}
      className="rounded-full border border-rule px-3 py-1.5 text-xs font-semibold hover:border-ink"
    >
      {done ? 'Tersalin ✓' : 'Salin tautan'}
    </button>
  );
}
