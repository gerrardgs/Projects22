'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useRef, useState } from 'react';
import { api, ApiProblem, uploadFile } from './client';
import { MediaPicker } from './MediaPicker';
import { useAdmin } from './context';
import { btn, Card, Field, inputCls, Notice, StatusBadge } from './ui';

export type EditorArticle = {
  id: number; title: string; slug: string; excerpt: string; bodyHtml: string; categoryId: number; extraCategoryIds: number[];
  kind: 'news' | 'reel'; videoObjectKey: string | null; coverObjectKey: string | null; aiAssisted: boolean;
  status: 'draft' | 'review' | 'published' | 'unpublished'; firstPublishedAt: string | null; primaryTenant: string; tenants: string[];
  tags: string[]; path: string; reelPath?: string; mediaBase: string;
};

const TOOLS: Array<[string, string, string]> = [
  ['P', '<p>', '</p>'], ['H2', '<h2>', '</h2>'], ['Kutipan', '<blockquote><p>', '</p></blockquote>'],
  ['B', '<strong>', '</strong>'], ['I', '<em>', '</em>'], ['Tautan', '<a href="https://">', '</a>'], ['Daftar', '<ul>\n<li>', '</li>\n</ul>'],
];

export function ArticleEditor({ initial, mediaBase }: { initial: EditorArticle | null; mediaBase: string }) {
  const { csrf, user, tenants, categories } = useAdmin();
  const router = useRouter();
  const editor = user.role === 'admin' || user.role === 'redaktur';
  const [a, setA] = useState<EditorArticle | null>(initial);
  const [form, setForm] = useState({
    title: initial?.title ?? '', excerpt: initial?.excerpt ?? '', bodyHtml: initial?.bodyHtml ?? '<p></p>',
    categoryId: initial?.categoryId ?? categories[0]?.id ?? 29, extraCategoryIds: initial?.extraCategoryIds ?? [],
    kind: initial?.kind ?? 'news', videoObjectKey: initial?.videoObjectKey ?? null, coverObjectKey: initial?.coverObjectKey ?? null,
    aiAssisted: initial?.aiAssisted ?? false, tags: (initial?.tags ?? []).join(', '),
  });
  const [targets, setTargets] = useState<string[]>(initial?.tenants.length ? initial.tenants : [initial?.primaryTenant ?? 'today']);
  const [primary, setPrimary] = useState(initial?.primaryTenant ?? 'today');
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const frozen = Boolean(a?.firstPublishedAt);
  const readOnly = !editor && a !== null && !['draft', 'review'].includes(a.status);

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));
  const media = (key: string | null) => (key ? `${mediaBase}/${key.split('/').map(encodeURIComponent).join('/')}` : null);
  const preview = useMemo(() =>
    `<!doctype html><html><head><meta charset="utf-8"><style>body{font:18px/1.7 Georgia,serif;color:#1d2025;margin:16px;max-width:680px}h2{font:800 20px system-ui}blockquote{border-left:4px solid #c8321e;margin:1.4em 0;padding-left:1em;font-style:italic}</style></head><body><h1 style="font:700 28px/1.2 Georgia,serif">${form.title.replace(/</g, '&lt;')}</h1>${form.bodyHtml}</body></html>`,
  [form.title, form.bodyHtml]);

  async function run(fn: () => Promise<string>) {
    setBusy(true);
    setMsg(null);
    try { setMsg({ kind: 'ok', text: await fn() }); } catch (e) {
      setMsg({ kind: 'error', text: e instanceof ApiProblem ? e.message : (e as Error).message });
    } finally { setBusy(false); }
  }

  const payload = () => ({
    title: form.title, excerpt: form.excerpt, bodyHtml: form.bodyHtml, categoryId: Number(form.categoryId),
    extraCategoryIds: form.extraCategoryIds, kind: form.kind, videoObjectKey: form.videoObjectKey, coverObjectKey: form.coverObjectKey,
    aiAssisted: form.aiAssisted, tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean),
  });

  const save = () => run(async () => {
    if (!a) {
      const created = await api<EditorArticle>('/articles', { method: 'POST', csrf, body: payload(), idempotencyKey: crypto.randomUUID() });
      router.push(`/admin/articles/${created.id}?created=1`);
      return 'Draf dibuat';
    }
    const updated = await api<EditorArticle>(`/articles/${a.id}`, { method: 'PATCH', csrf, body: payload() });
    setA({ ...a, ...updated, mediaBase });
    return 'Tersimpan';
  });
  const toReview = () => run(async () => {
    const updated = await api<EditorArticle>(`/articles/${a!.id}`, { method: 'PATCH', csrf, body: { ...payload(), status: 'review' } });
    setA({ ...a!, ...updated });
    return 'Dikirim ke redaktur';
  });
  const doPublish = () => run(async () => {
    await api(`/articles/${a!.id}`, { method: 'PATCH', csrf, body: payload() });
    const updated = await api<EditorArticle>(`/articles/${a!.id}/publish`, { method: 'POST', csrf, body: { tenants: targets, primary } });
    setA({ ...a!, ...updated });
    return `Terbit di ${updated.tenants.length} domain`;
  });
  const doTenants = () => run(async () => {
    const updated = await api<EditorArticle>(`/articles/${a!.id}/tenants`, { method: 'PUT', csrf, body: { tenants: targets } });
    setA({ ...a!, ...updated });
    return `Domain tampil diperbarui (${updated.tenants.length})`;
  });
  const doUnpublish = () => run(async () => {
    if (!confirm('Tarik artikel ini dari semua domain? URL-nya akan menjawab 404.')) return 'Dibatalkan';
    const updated = await api<EditorArticle>(`/articles/${a!.id}/unpublish`, { method: 'POST', csrf });
    setA({ ...a!, ...updated });
    return 'Artikel ditarik';
  });
  const upload = (field: 'coverObjectKey' | 'videoObjectKey') => async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await run(async () => {
      const { key, reused } = await uploadFile(file, csrf);
      set(field, key);
      return reused ? 'Berkas ini sudah ada di pustaka pusat; dipakai ulang tanpa unggah. Simpan untuk menerapkan' : 'Berkas terunggah; simpan untuk menerapkan';
    });
  };
  const wrap = (open: string, close: string) => {
    const el = bodyRef.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e, value } = el;
    const next = value.slice(0, s) + open + value.slice(s, e) + close + value.slice(e);
    set('bodyHtml', next);
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(s + open.length, e + open.length); });
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-black tracking-tight">{a ? 'Edit artikel' : 'Tulis artikel baru'}</h1>
          {a && <StatusBadge status={a.status} />}
          {a && <span className="font-mono text-xs text-muted">ID {a.id}</span>}
        </div>
        {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
        {readOnly && <Notice kind="info">Artikel sudah terbit. Perubahan dilakukan oleh redaktur.</Notice>}
        <Card>
          <fieldset disabled={readOnly || busy} className="space-y-4">
            <Field label="Judul"><input value={form.title} onChange={(e) => set('title', e.target.value)} className={`${inputCls} headline text-xl font-bold`} maxLength={512} /></Field>
            <Field label="Slug URL" hint={frozen ? 'Terkunci: URL sudah terbit dan terindeks (BR-02).' : 'Dibentuk otomatis dari judul sampai artikel terbit.'}>
              <input value={a?.slug ?? '(dibuat saat disimpan)'} readOnly className={`${inputCls} bg-paper-2 font-mono text-xs`} />
            </Field>
            <Field label="Ringkasan"><textarea value={form.excerpt} onChange={(e) => set('excerpt', e.target.value)} rows={2} maxLength={1000} className={inputCls} /></Field>
            <div>
              <div className="mb-1 flex flex-wrap items-center gap-1">
                <span className="mr-2 text-xs font-semibold uppercase tracking-wide text-ink-2">Isi</span>
                {TOOLS.map(([label, o, c]) => (
                  <button key={label} type="button" onClick={() => wrap(o, c)} className="rounded border border-rule bg-white px-2 py-0.5 text-xs font-semibold hover:border-ink">{label}</button>
                ))}
              </div>
              <div className="grid gap-3 xl:grid-cols-2">
                <textarea ref={bodyRef} value={form.bodyHtml} onChange={(e) => set('bodyHtml', e.target.value)} rows={18} className={`${inputCls} font-mono text-xs leading-relaxed`} aria-label="Isi artikel (HTML)" />
                <iframe title="Pratinjau" sandbox="" srcDoc={preview} className="h-full min-h-72 w-full rounded-md border border-rule bg-white" />
              </div>
              <p className="mt-1 text-xs text-muted">HTML dibersihkan di server saat disimpan: skrip, atribut event, dan iframe dibuang.</p>
            </div>
          </fieldset>
        </Card>
      </div>

      <div className="space-y-5">
        <Card title="Pengaturan">
          <fieldset disabled={readOnly || busy} className="space-y-4">
            <Field label="Kategori utama">
              <select value={form.categoryId} onChange={(e) => set('categoryId', Number(e.target.value))} className={inputCls}>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="Kategori tambahan">
              <select multiple value={form.extraCategoryIds.map(String)} onChange={(e) => set('extraCategoryIds', [...e.target.selectedOptions].map((o) => Number(o.value)))} className={`${inputCls} h-28`}>
                {categories.filter((c) => c.id !== form.categoryId).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="Tag" hint="Pisahkan dengan koma, maksimal 10."><input value={form.tags} onChange={(e) => set('tags', e.target.value)} className={inputCls} /></Field>
            <Field label="Jenis">
              <select value={form.kind} onChange={(e) => set('kind', e.target.value as 'news' | 'reel')} className={inputCls}>
                <option value="news">Berita</option><option value="reel">Reels (video)</option>
              </select>
            </Field>
            <Field label="Foto sampul">
              {media(form.coverObjectKey) && (
                // eslint-disable-next-line @next/next/no-img-element -- preview of the uploaded object
                <img src={media(form.coverObjectKey)!} alt="" className="mb-2 aspect-video w-full rounded-md object-cover" />
              )}
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={upload('coverObjectKey')} className="text-xs" />
              <MediaPicker onPick={(key) => set('coverObjectKey', key)} />
            </Field>
            {form.kind === 'reel' && (
              <Field label="Video (mp4)" hint={form.videoObjectKey ?? 'Belum ada video'}>
                <input type="file" accept="video/mp4" onChange={upload('videoObjectKey')} className="text-xs" />
              </Field>
            )}
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={form.aiAssisted} onChange={(e) => set('aiAssisted', e.target.checked)} className="mt-1" />
              <span>Disusun dengan bantuan AI <span className="block text-xs text-muted">Label keterbukaan tampil di artikel (Peraturan Dewan Pers 1/2025).</span></span>
            </label>
            <button type="button" onClick={save} className={`${btn.primary} w-full`}>{busy ? 'Menyimpan…' : 'Simpan'}</button>
            {a && !editor && a.status === 'draft' && <button type="button" onClick={toReview} className={`${btn.ghost} w-full`}>Kirim ke redaktur</button>}
          </fieldset>
        </Card>

        {a && editor && (
          <Card title="Publikasi multi-domain">
            <p className="mb-3 text-xs text-muted">Satu artikel disimpan sekali dan tampil di domain terpilih (BR-04). Domain primer menentukan canonical.</p>
            <div className="max-h-72 space-y-1 overflow-y-auto">
              {tenants.map((t) => (
                <div key={t.id} className="flex items-center justify-between gap-2 rounded px-2 py-1 hover:bg-paper-2">
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={targets.includes(t.code)}
                      disabled={busy || (frozen && t.code === a.primaryTenant)}
                      onChange={(e) => setTargets((x) => (e.target.checked ? [...x, t.code] : x.filter((c) => c !== t.code)))} />
                    {t.displayName}
                  </label>
                  <label className="flex items-center gap-1 text-xs text-muted" title={frozen ? 'Domain primer terkunci setelah terbit' : 'Jadikan domain primer'}>
                    <input type="radio" name="primary" checked={primary === t.code} disabled={busy || frozen || !targets.includes(t.code)} onChange={() => setPrimary(t.code)} />
                    primer
                  </label>
                </div>
              ))}
            </div>
            <div className="mt-4 space-y-2">
              {a.status !== 'published' ? (
                <button type="button" disabled={busy || !targets.length} onClick={doPublish} className={`${btn.ember} w-full`}>Terbitkan ke {targets.length} domain</button>
              ) : (
                <>
                  <button type="button" disabled={busy || !targets.length} onClick={doTenants} className={`${btn.primary} w-full`}>Perbarui domain tampil</button>
                  <button type="button" disabled={busy} onClick={doUnpublish} className={`${btn.danger} w-full`}>Tarik artikel</button>
                </>
              )}
              {a.status === 'published' && (
                <a href={a.kind === 'reel' && a.reelPath ? a.reelPath : a.path} target="_blank" rel="noopener" className="block text-center text-xs font-semibold text-ember underline">Lihat di situs →</a>
              )}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
