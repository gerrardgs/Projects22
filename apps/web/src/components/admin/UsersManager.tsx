'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { Role } from '@/lib/types';
import { api, ApiProblem } from './client';
import { useAdmin } from './context';
import { btn, Card, Field, inputCls, Notice } from './ui';

type U = { id: number; email: string; displayName: string; role: Role; totpEnabled: boolean; tenantId: number | null };
type D = { id: number; code: string; displayName: string };

export function UsersManager({ users, domains }: { users: U[]; domains: D[] }) {
  const { csrf } = useAdmin();
  const router = useRouter();
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-black tracking-tight">Pengguna</h1>
      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
      <Card title="Tambah pengguna">
        <form className="grid gap-3 sm:grid-cols-6" onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          setMsg(null);
          try {
            const body = Object.fromEntries(f) as Record<string, string>;
            if (!body.tenant) delete body.tenant;
            await api('/users', { method: 'POST', csrf, body });
            setMsg({ kind: 'ok', text: 'Pengguna dibuat. Admin dan redaktur wajib mengaktifkan 2FA saat login pertama.' });
            (e.target as HTMLFormElement).reset();
            router.refresh();
          } catch (err) { setMsg({ kind: 'error', text: err instanceof ApiProblem ? err.message : String(err) }); }
        }}>
          <Field label="Nama"><input name="displayName" required className={inputCls} /></Field>
          <Field label="Email"><input name="email" type="email" required className={inputCls} /></Field>
          <Field label="Peran"><select name="role" className={inputCls}>{['wartawan', 'redaktur', 'iklan', 'admin'].map((r) => <option key={r}>{r}</option>)}</select></Field>
          <Field label="Domain" hint="Khusus peran iklan cabang"><select name="tenant" className={inputCls} defaultValue="">
            <option value="">Semua domain</option>{domains.map((d) => <option key={d.code} value={d.code}>{d.displayName}</option>)}
          </select></Field>
          <Field label="Password awal" hint="Minimal 12 karakter"><input name="password" type="password" minLength={12} required className={inputCls} autoComplete="new-password" /></Field>
          <div className="flex items-end"><button className={`${btn.primary} w-full`}>Buat</button></div>
        </form>
      </Card>
      <div className="overflow-x-auto rounded-xl border border-rule bg-white">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="bg-paper-2 text-left text-xs uppercase tracking-wide text-ink-2"><tr><th className="px-4 py-3">Nama</th><th className="px-4 py-3">Email</th><th className="px-4 py-3">Peran</th><th className="px-4 py-3">Domain</th><th className="px-4 py-3">2FA</th></tr></thead>
          <tbody className="divide-y divide-rule">
            {users.map((u) => (
              <tr key={u.id}><td className="px-4 py-2 font-semibold">{u.displayName}</td><td className="px-4 py-2">{u.email}</td><td className="px-4 py-2">{u.role}</td>
                <td className="px-4 py-2">{u.tenantId ? domains.find((d) => d.id === u.tenantId)?.displayName ?? u.tenantId : 'Semua'}</td>
                <td className="px-4 py-2">{u.totpEnabled ? <span className="text-emerald-700">aktif</span> : <span className="text-muted">belum</span>}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
