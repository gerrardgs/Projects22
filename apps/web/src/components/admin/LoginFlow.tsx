'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api, ApiProblem } from './client';
import { btn, Field, inputCls, Notice } from './ui';

type Step = 'password' | 'mfa' | 'enroll';

export function LoginFlow({ initialStep }: { initialStep: 'password' | 'mfa' }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>(initialStep);
  const [csrf, setCsrf] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [enroll, setEnroll] = useState<{ secret: string; otpauthUri: string } | null>(null);

  // Arriving at ?step=mfa after a reload: recover the CSRF token and enrollment state.
  useEffect(() => {
    if (initialStep !== 'mfa') return;
    api<{ user: { totpEnabled: boolean }; csrfToken: string }>('/auth/me')
      .then((me) => { setCsrf(me.csrfToken); setStep(me.user.totpEnabled ? 'mfa' : 'enroll'); })
      .catch(() => setStep('password'));
  }, [initialStep]);

  useEffect(() => {
    if (step !== 'enroll' || !csrf || enroll) return;
    api<{ secret: string; otpauthUri: string }>('/auth/2fa/setup', { method: 'POST', csrf }).then(setEnroll)
      .catch((e) => setError(e instanceof ApiProblem ? e.message : 'Gagal memulai 2FA'));
  }, [step, csrf, enroll]);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError('');
    try { await fn(); } catch (e) { setError(e instanceof ApiProblem ? e.message : 'Terjadi kesalahan'); } finally { setBusy(false); }
  }

  const onPassword = (form: FormData) => run(async () => {
    const r = await api<{ next: 'done' | 'mfa' | 'enroll'; csrfToken: string }>('/auth/login', {
      method: 'POST', body: { email: form.get('email'), password: form.get('password') },
    });
    if (r.next === 'done') { router.replace('/admin'); router.refresh(); return; }
    setCsrf(r.csrfToken);
    setStep(r.next);
  });

  const onCode = (form: FormData) => run(async () => {
    await api('/auth/2fa/verify', { method: 'POST', csrf, body: { code: String(form.get('code') ?? '').replace(/\s/g, '') } });
    router.replace('/admin');
    router.refresh();
  });

  return (
    <div className="w-full max-w-sm">
      <div className="mb-8 text-center">
        <div className="text-3xl font-black tracking-tight">LENTERA<span className="ml-1 inline-block h-2.5 w-2.5 -translate-y-3 rounded-full bg-amber" /></div>
        <p className="mt-1 text-sm text-muted">News Center</p>
      </div>
      <div className="rounded-xl border border-rule bg-white p-6 shadow-sm">
        {error && <div className="mb-4"><Notice kind="error">{error}</Notice></div>}
        {step === 'password' && (
          <form action={onPassword} className="space-y-4">
            <Field label="Email"><input name="email" type="email" required autoComplete="username" className={inputCls} /></Field>
            <Field label="Password"><input name="password" type="password" required autoComplete="current-password" className={inputCls} /></Field>
            <button disabled={busy} className={`${btn.primary} w-full`}>{busy ? 'Memeriksa…' : 'Masuk'}</button>
          </form>
        )}
        {step === 'enroll' && (
          <form action={onCode} className="space-y-4">
            <h1 className="font-bold">Aktifkan verifikasi dua langkah</h1>
            <p className="text-sm text-ink-2">Peran Anda wajib memakai 2FA. Tambahkan akun di aplikasi autentikator (Google Authenticator, Microsoft Authenticator, Aegis, 1Password) dengan kunci berikut:</p>
            <code className="block break-all rounded-md bg-paper-2 p-3 text-center font-mono text-sm tracking-widest">{enroll?.secret ?? '…'}</code>
            {enroll && <a href={enroll.otpauthUri} className="block text-center text-xs font-semibold text-ember underline">Buka di aplikasi autentikator (perangkat ini)</a>}
            <Field label="Kode 6 digit"><input name="code" inputMode="numeric" pattern="[0-9 ]{6,7}" required autoComplete="one-time-code" className={`${inputCls} text-center text-lg tracking-[0.4em]`} /></Field>
            <button disabled={busy || !enroll} className={`${btn.primary} w-full`}>Verifikasi dan aktifkan</button>
          </form>
        )}
        {step === 'mfa' && (
          <form action={onCode} className="space-y-4">
            <h1 className="font-bold">Verifikasi dua langkah</h1>
            <p className="text-sm text-ink-2">Masukkan kode dari aplikasi autentikator.</p>
            <Field label="Kode 6 digit"><input name="code" inputMode="numeric" pattern="[0-9 ]{6,7}" required autoFocus autoComplete="one-time-code" className={`${inputCls} text-center text-lg tracking-[0.4em]`} /></Field>
            <button disabled={busy} className={`${btn.primary} w-full`}>Verifikasi</button>
          </form>
        )}
      </div>
      <p className="mt-6 text-center text-xs text-muted">Akses dicatat. Lima kali gagal mengunci akun selama 15 menit.</p>
    </div>
  );
}
