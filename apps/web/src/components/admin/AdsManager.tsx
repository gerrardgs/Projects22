'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { AdSlots, Banner } from '@/lib/types';
import { api, ApiProblem, uploadFile } from './client';
import { useAdmin } from './context';
import { btn, Card, Field, inputCls, Notice } from './ui';

// Data comes from the server page (?tenant=code); after each change router.refresh() reloads it.
const slotInput = 'w-20 shrink-0 rounded-md border border-rule bg-white px-2 py-2 text-sm outline-none focus:border-ink';

export function AdsManager({ code, initialSlots, banners, mediaBase }: { code: string; initialSlots: AdSlots; banners: Banner[]; mediaBase: string }) {
  const { csrf, tenants } = useAdmin();
  const router = useRouter();
  const [slots, setSlots] = useState<AdSlots>(initialSlots);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [draft, setDraft] = useState<Partial<Banner>>({ slotCode: 'leaderboard', title: '', targetUrl: '' });

  const run = async (fn: () => Promise<string>) => {
    setMsg(null);
    try { setMsg({ kind: 'ok', text: await fn() }); router.refresh(); } catch (e) {
      setMsg({ kind: 'error', text: e instanceof ApiProblem ? e.message : (e as Error).message });
    }
  };
  const media = (key: string | null) => (key ? `${mediaBase}/${key.split('/').map(encodeURIComponent).join('/')}` : null);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight">Iklan & slot</h1>
          <p className="text-sm text-muted">Menggantikan login ke 8 dashboard terpisah. Pilih domain, atur slot dan banner.</p>
        </div>
        <select value={code} onChange={(e) => router.push(`/admin/iklan?tenant=${e.target.value}`)} className="rounded-md border border-rule bg-white px-3 py-2 text-sm font-semibold" aria-label="Domain">
          {tenants.map((t) => <option key={t.id} value={t.code}>{t.displayName}</option>)}
        </select>
      </div>
      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}

      <Card title="Ukuran slot (anti-CLS)" action={<button className={btn.primary} onClick={() => run(async () => { await api(`/tenants/${code}/ad-slots`, { method: 'PUT', csrf, body: slots }); return 'Slot tersimpan'; })}>Simpan slot</button>}>
        <div className="grid gap-3 sm:grid-cols-2">
          {Object.entries(slots).map(([k, v]) => (
            <div key={k} className="flex items-center gap-2 rounded-md border border-rule p-3">
              <span className="min-w-0 flex-1 truncate font-mono text-xs" title={k}>{k}</span>
              <input type="number" min={1} max={2000} value={v.width} aria-label={`${k} lebar`} className={slotInput}
                onChange={(e) => setSlots({ ...slots, [k]: { ...v, width: Number(e.target.value) } })} />
              <span className="text-muted">×</span>
              <input type="number" min={1} max={2000} value={v.height} aria-label={`${k} tinggi`} className={slotInput}
                onChange={(e) => setSlots({ ...slots, [k]: { ...v, height: Number(e.target.value) } })} />
            </div>
          ))}
        </div>
      </Card>

      <Card title="Banner aktif">
        <div className="space-y-3">
          {banners.map((b) => (
            <div key={b.id} className="flex flex-wrap items-center gap-4 rounded-md border border-rule p-3">
              <div className="grid h-14 w-24 place-items-center overflow-hidden rounded bg-paper-2 text-[10px] text-muted">
                {/* eslint-disable-next-line @next/next/no-img-element -- creative preview */}
                {media(b.imageObjectKey) ? <img src={media(b.imageObjectKey)!} alt="" className="h-full w-full object-cover" /> : 'tanpa gambar'}
              </div>
              <div className="min-w-0 flex-1 text-sm">
                <div className="font-semibold">{b.title} <span className="font-mono text-xs text-muted">#{b.id}</span></div>
                <div className="text-xs text-muted">{b.slotCode} · {b.targetUrl ?? 'tanpa tautan'} · {b.clicks} klik</div>
              </div>
              <label className="flex items-center gap-2 text-xs">
                <input type="checkbox" checked={b.isActive} onChange={(e) => run(async () => { await api(`/banners/${b.id}`, { method: 'PATCH', csrf, body: { isActive: e.target.checked } }); return 'Status banner diperbarui'; })} />
                aktif
              </label>
              <label className="text-xs font-semibold text-ember">
                Ganti gambar
                <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) run(async () => { const { key } = await uploadFile(f, csrf); await api(`/banners/${b.id}`, { method: 'PATCH', csrf, body: { imageObjectKey: key } }); return 'Gambar banner diperbarui'; });
                }} />
              </label>
            </div>
          ))}
          {!banners.length && <p className="text-sm text-muted">Belum ada banner di domain ini. Slot tetap memesan ruang.</p>}
        </div>
        <form className="mt-5 grid gap-3 border-t border-rule pt-5 sm:grid-cols-4" onSubmit={(e) => {
          e.preventDefault();
          run(async () => { await api(`/tenants/${code}/banners`, { method: 'POST', csrf, body: { ...draft, targetUrl: draft.targetUrl || null } }); setDraft({ slotCode: draft.slotCode, title: '', targetUrl: '' }); return 'Banner ditambahkan'; });
        }}>
          <Field label="Slot"><select value={draft.slotCode} onChange={(e) => setDraft({ ...draft, slotCode: e.target.value })} className={inputCls}>{Object.keys(slots).map((k) => <option key={k}>{k}</option>)}</select></Field>
          <Field label="Judul"><input required value={draft.title ?? ''} onChange={(e) => setDraft({ ...draft, title: e.target.value })} className={inputCls} /></Field>
          <Field label="Tautan tujuan"><input type="url" placeholder="https://" value={draft.targetUrl ?? ''} onChange={(e) => setDraft({ ...draft, targetUrl: e.target.value })} className={inputCls} /></Field>
          <div className="flex items-end"><button className={`${btn.ember} w-full`}>Tambah banner</button></div>
        </form>
      </Card>
    </div>
  );
}
