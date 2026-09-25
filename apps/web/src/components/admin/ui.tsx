import type { ReactNode } from 'react';

export const inputCls = 'w-full rounded-md border border-rule bg-white px-3 py-2 text-sm outline-none focus:border-ink focus:ring-2 focus:ring-ink/10';
export const btnCls = 'inline-flex items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50';
export const btn = {
  primary: `${btnCls} bg-ink text-white hover:bg-black`,
  ember: `${btnCls} bg-ember text-white hover:brightness-110`,
  ghost: `${btnCls} border border-rule bg-white hover:border-ink`,
  danger: `${btnCls} border border-red-200 bg-white text-red-700 hover:bg-red-50`,
};

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-2">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

const STATUS: Record<string, string> = {
  draft: 'bg-paper-2 text-ink-2', review: 'bg-amber/20 text-[#8a5a00]', published: 'bg-emerald-100 text-emerald-800', unpublished: 'bg-red-100 text-red-800',
};
const STATUS_LABEL: Record<string, string> = { draft: 'Draf', review: 'Menunggu review', published: 'Terbit', unpublished: 'Ditarik' };
export function StatusBadge({ status }: { status: string }) {
  return <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS[status] ?? ''}`}>{STATUS_LABEL[status] ?? status}</span>;
}

export function Card({ title, children, action }: { title?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="rounded-xl border border-rule bg-white p-5 shadow-sm">
      {title && (
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-wide">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Notice({ kind, children }: { kind: 'error' | 'ok' | 'info'; children: ReactNode }) {
  const cls = kind === 'error' ? 'border-red-200 bg-red-50 text-red-800' : kind === 'ok' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-rule bg-paper-2 text-ink-2';
  return <div role={kind === 'error' ? 'alert' : 'status'} className={`rounded-md border px-3 py-2 text-sm ${cls}`}>{children}</div>;
}
