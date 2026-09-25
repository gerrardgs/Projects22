'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { Redirect } from '@/lib/types';
import { api, ApiProblem } from './client';
import { useAdmin } from './context';
import { btn, Card, Field, inputCls, Notice } from './ui';

export function RedirectsManager({ code, items }: { code: string; items: Redirect[] }) {
  const { csrf, tenants } = useAdmin();
  const router = useRouter();
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [form, setForm] = useState({ legacyPath: '', targetPath: '', source: 'manual' });
  const run = async (fn: () => Promise<string>) => {
    setMsg(null);
    try { setMsg({ kind: 'ok', text: await fn() }); router.refresh(); } catch (e) { setMsg({ kind: 'error', text: e instanceof ApiProblem ? e.message : String(e) }); }
  };
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight">Redirect URL lama</h1>
          <p className="text-sm text-muted">Untuk URL lama yang tidak mengikuti pola ID. Selalu satu langkah 301 (BR-01); rantai dan loop ditolak.</p>
        </div>
        <select value={code} onChange={(e) => router.push(`/admin/redirects?tenant=${e.target.value}`)} className="rounded-md border border-rule bg-white px-3 py-2 text-sm font-semibold" aria-label="Domain">
          {tenants.map((t) => <option key={t.id} value={t.code}>{t.displayName}</option>)}
        </select>
      </div>
      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
      <Card title="Tambah">
        <form className="grid gap-3 sm:grid-cols-4" onSubmit={(e) => {
          e.preventDefault();
          run(async () => { await api('/redirects', { method: 'POST', csrf, body: { tenant: code, ...form } }); setForm({ ...form, legacyPath: '', targetPath: '' }); return 'Redirect ditambahkan'; });
        }}>
          <Field label="Path lama"><input required placeholder="/berita/lama.html" value={form.legacyPath} onChange={(e) => setForm({ ...form, legacyPath: e.target.value })} className={`${inputCls} font-mono text-xs`} /></Field>
          <Field label="Tujuan"><input required placeholder="/post/item/123/Judul" value={form.targetPath} onChange={(e) => setForm({ ...form, targetPath: e.target.value })} className={`${inputCls} font-mono text-xs`} /></Field>
          <Field label="Sumber"><select value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} className={inputCls}>{['manual', 'gsc', 'log', 'sitemap'].map((s) => <option key={s}>{s}</option>)}</select></Field>
          <div className="flex items-end"><button className={`${btn.primary} w-full`}>Simpan</button></div>
        </form>
      </Card>
      <div className="overflow-x-auto rounded-xl border border-rule bg-white">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-paper-2 text-left text-xs uppercase tracking-wide text-ink-2"><tr><th className="px-4 py-3">Path lama</th><th className="px-4 py-3">Tujuan (301)</th><th className="px-4 py-3">Sumber</th><th /></tr></thead>
          <tbody className="divide-y divide-rule">
            {items.map((r) => (
              <tr key={r.legacyPath}>
                <td className="px-4 py-2 font-mono text-xs">{r.legacyPath}</td>
                <td className="px-4 py-2 font-mono text-xs">{r.targetPath}</td>
                <td className="px-4 py-2 text-xs">{r.source}</td>
                <td className="px-4 py-2 text-right">
                  <button className="text-xs font-semibold text-red-700" onClick={() => run(async () => {
                    await api(`/redirects?tenant=${code}&legacyPath=${encodeURIComponent(r.legacyPath)}`, { method: 'DELETE', csrf });
                    return 'Redirect dihapus';
                  })}>Hapus</button>
                </td>
              </tr>
            ))}
            {!items.length && <tr><td colSpan={4} className="px-4 py-8 text-center text-muted">Belum ada redirect di domain ini.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
