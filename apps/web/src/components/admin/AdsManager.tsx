'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { PLACEMENT_CODES, PLACEMENTS } from '@/lib/ads';
import type { AdSlots, Banner } from '@/lib/types';
import { api, ApiProblem, uploadFile } from './client';
import { useAdmin } from './context';
import { btn, Card, Field, inputCls, Notice } from './ui';

// Data comes from the server page (?tenant=code); after each change router.refresh() reloads it.
// Every setting on this page belongs to the selected domain only: pusat and each cabang differ.
const slotInput = 'w-20 shrink-0 rounded-md border border-rule bg-white px-2 py-2 text-sm outline-none focus:border-ink';
type Domain = { code: string; displayName: string };

export function AdsManager({ code, domains, initialSlots, banners, adsTxt, mediaBase }: {
  code: string; domains: Domain[]; initialSlots: AdSlots; banners: Banner[]; adsTxt: string | null; mediaBase: string;
}) {
  const { csrf } = useAdmin();
  const router = useRouter();
  const [slots, setSlots] = useState<AdSlots>(initialSlots);
  const [txt, setTxt] = useState(adsTxt ?? '');
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const active = PLACEMENT_CODES.filter((k) => slots[k]);
  const [draft, setDraft] = useState<Partial<Banner>>({ kind: 'image', slotCode: active[0] ?? '', title: '', targetUrl: '' });

  const run = async (fn: () => Promise<string>) => {
    setMsg(null);
    try { setMsg({ kind: 'ok', text: await fn() }); router.refresh(); } catch (e) {
      setMsg({ kind: 'error', text: e instanceof ApiProblem ? e.message : (e as Error).message });
    }
  };
  const media = (key: string | null) => (key ? `${mediaBase}/${key.split('/').map(encodeURIComponent).join('/')}` : null);
  const label = (k: string) => PLACEMENTS[k as keyof typeof PLACEMENTS]?.label ?? k;
  const domainName = domains.find((d) => d.code === code)?.displayName ?? code;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight">Iklan & slot</h1>
          <p className="text-sm text-muted">Setiap domain punya ruang iklan, banner, dan ads.txt sendiri. Pengaturan di bawah hanya berlaku untuk {domainName}.</p>
        </div>
        <select value={code} onChange={(e) => router.push(`/admin/iklan?tenant=${e.target.value}`)} className="rounded-md border border-rule bg-white px-3 py-2 text-sm font-semibold" aria-label="Domain">
          {domains.map((t) => <option key={t.code} value={t.code}>{t.displayName}</option>)}
        </select>
      </div>
      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}

      <Card title="Ruang iklan domain ini" action={<button className={btn.primary} onClick={() => run(async () => { await api(`/tenants/${code}/ad-slots`, { method: 'PUT', csrf, body: slots }); return 'Ruang iklan tersimpan'; })}>Simpan ruang iklan</button>}>
        <p className="mb-3 text-xs text-muted">Posisi yang tidak dicentang tidak tampil sama sekali di domain ini. Ukuran dipesan sejak awal supaya halaman tidak bergeser (anti-CLS).</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {PLACEMENT_CODES.map((k) => {
            const v = slots[k];
            const def = PLACEMENTS[k];
            return (
              <div key={k} className="flex items-center gap-2 rounded-md border border-rule p-3">
                <input type="checkbox" checked={Boolean(v)} aria-label={`Aktifkan ${def.label}`}
                  onChange={(e) => {
                    const next = { ...slots };
                    if (e.target.checked) next[k] = { width: def.width, height: def.height }; else delete next[k];
                    setSlots(next);
                  }} />
                <span className="min-w-0 flex-1 text-sm" title={k}>{def.label}</span>
                <input type="number" min={1} max={2000} value={v?.width ?? def.width} disabled={!v} aria-label={`${def.label} lebar`} className={slotInput}
                  onChange={(e) => setSlots({ ...slots, [k]: { ...v!, width: Number(e.target.value) } })} />
                <span className="text-muted">×</span>
                <input type="number" min={1} max={2000} value={v?.height ?? def.height} disabled={!v} aria-label={`${def.label} tinggi`} className={slotInput}
                  onChange={(e) => setSlots({ ...slots, [k]: { ...v!, height: Number(e.target.value) } })} />
              </div>
            );
          })}
        </div>
      </Card>

      <Card title="Iklan terpasang">
        <div className="space-y-3">
          {banners.map((b) => (
            <div key={b.id} className="flex flex-wrap items-center gap-4 rounded-md border border-rule p-3">
              <div className="grid h-14 w-24 place-items-center overflow-hidden rounded bg-paper-2 text-[10px] text-muted">
                {b.kind === 'adsense' ? 'AdSense' : media(b.imageObjectKey)
                  // eslint-disable-next-line @next/next/no-img-element -- creative preview
                  ? <img src={media(b.imageObjectKey)!} alt="" className="h-full w-full object-cover" /> : 'tanpa gambar'}
              </div>
              <div className="min-w-0 flex-1 text-sm">
                <div className="font-semibold">{b.title} <span className="font-mono text-xs text-muted">#{b.id}</span></div>
                <div className="text-xs text-muted">
                  {label(b.slotCode)} · {b.kind === 'adsense' ? `${b.adsenseClient} / unit ${b.adsenseSlot}` : `${b.targetUrl ?? 'tanpa tautan'} · ${b.clicks} klik`}
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs">
                <input type="checkbox" checked={b.isActive} onChange={(e) => run(async () => { await api(`/banners/${b.id}`, { method: 'PATCH', csrf, body: { isActive: e.target.checked } }); return 'Status iklan diperbarui'; })} />
                aktif
              </label>
              {b.kind === 'image' && (
                <label className="text-xs font-semibold text-ember">
                  Ganti gambar
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) run(async () => { const { key } = await uploadFile(f, csrf); await api(`/banners/${b.id}`, { method: 'PATCH', csrf, body: { imageObjectKey: key } }); return 'Gambar banner diperbarui'; });
                  }} />
                </label>
              )}
            </div>
          ))}
          {!banners.length && <p className="text-sm text-muted">Belum ada iklan di domain ini. Ruang iklan yang aktif tetap dipesan.</p>}
        </div>
        <form className="mt-5 grid gap-3 border-t border-rule pt-5 sm:grid-cols-3" onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            const body = draft.kind === 'adsense'
              ? { kind: 'adsense', slotCode: draft.slotCode, title: draft.title, adsenseClient: draft.adsenseClient, adsenseSlot: draft.adsenseSlot }
              : { kind: 'image', slotCode: draft.slotCode, title: draft.title, targetUrl: draft.targetUrl || null };
            await api(`/tenants/${code}/banners`, { method: 'POST', csrf, body });
            setDraft({ kind: draft.kind, slotCode: draft.slotCode, title: '', targetUrl: '', adsenseClient: draft.adsenseClient, adsenseSlot: '' });
            return 'Iklan ditambahkan';
          });
        }}>
          <Field label="Jenis">
            <select value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value as Banner['kind'] })} className={inputCls}>
              <option value="image">Banner gambar (pesanan langsung)</option>
              <option value="adsense">Google AdSense</option>
            </select>
          </Field>
          <Field label="Posisi">
            <select value={draft.slotCode} onChange={(e) => setDraft({ ...draft, slotCode: e.target.value })} className={inputCls} required>
              {active.map((k) => <option key={k} value={k}>{label(k)}</option>)}
            </select>
          </Field>
          <Field label="Judul / nama pengiklan"><input required value={draft.title ?? ''} onChange={(e) => setDraft({ ...draft, title: e.target.value })} className={inputCls} /></Field>
          {draft.kind === 'adsense' ? (
            <>
              <Field label="ID publisher" hint="ca-pub-diikuti angka"><input required pattern="ca-pub-[0-9]{10,20}" value={draft.adsenseClient ?? ''} onChange={(e) => setDraft({ ...draft, adsenseClient: e.target.value.trim() })} className={inputCls} /></Field>
              <Field label="ID unit iklan" hint="angka dari akun AdSense"><input required pattern="[0-9]{6,16}" value={draft.adsenseSlot ?? ''} onChange={(e) => setDraft({ ...draft, adsenseSlot: e.target.value.trim() })} className={inputCls} /></Field>
            </>
          ) : (
            <Field label="Tautan tujuan"><input type="url" placeholder="https://" value={draft.targetUrl ?? ''} onChange={(e) => setDraft({ ...draft, targetUrl: e.target.value })} className={inputCls} /></Field>
          )}
          <div className="flex items-end"><button className={`${btn.ember} w-full`} disabled={!active.length}>Tambah iklan</button></div>
        </form>
      </Card>

      <Card title="ads.txt domain ini" action={<button className={btn.primary} onClick={() => run(async () => { await api(`/tenants/${code}/ads-txt`, { method: 'PUT', csrf, body: { text: txt } }); return 'ads.txt tersimpan'; })}>Simpan ads.txt</button>}>
        <p className="mb-2 text-xs text-muted">Tampil di /ads.txt domain ini saja. Contoh baris: google.com, pub-0000000000000000, DIRECT, f08c47fec0942fa0. Kosongkan bila domain belum memakai jaringan iklan.</p>
        <textarea value={txt} onChange={(e) => setTxt(e.target.value)} rows={5} spellCheck={false} aria-label="Isi ads.txt" className={`${inputCls} font-mono text-xs`} />
      </Card>
    </div>
  );
}
