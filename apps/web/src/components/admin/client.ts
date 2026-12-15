'use client';

// Browser-side API client for the News Center. Sends the CSRF token on every mutating call and
// turns RFC 9457 problem responses into readable errors.
export class ApiProblem extends Error {
  constructor(public status: number, public type: string, message: string) { super(message); }
}

export async function api<T = unknown>(path: string, opts: { method?: string; body?: unknown; csrf?: string; idempotencyKey?: string } = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (opts.body !== undefined) headers['content-type'] = 'application/json';
  if (opts.csrf) headers['x-csrf-token'] = opts.csrf;
  if (opts.idempotencyKey) headers['idempotency-key'] = opts.idempotencyKey;
  const res = await fetch(`/api/v1${path}`, { method: opts.method ?? 'GET', headers, body: opts.body === undefined ? undefined : JSON.stringify(opts.body), credentials: 'same-origin' });
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiProblem(res.status, String(data.type ?? '').split('/').pop() ?? '', [data.title, data.detail].filter(Boolean).join(': ') || `HTTP ${res.status}`);
  return data as T;
}

// Uploads a file through the signed target issued by the API; returns the object key.
// A file already in the central store is not uploaded again: the existing key is reused (reused: true).
export async function uploadFile(file: File, csrf: string): Promise<{ key: string; publicUrl: string; reused: boolean }> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer()));
  const sha256 = Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('');
  const t = await api<{ key: string; publicUrl: string; reused: boolean; upload?: { method: string; url: string; headers: Record<string, string> } }>(
    '/media/uploads', { method: 'POST', csrf, body: { contentType: file.type, size: file.size, sha256 } });
  if (t.reused || !t.upload) return { key: t.key, publicUrl: t.publicUrl, reused: true };
  const r = await fetch(t.upload.url, { method: t.upload.method, headers: t.upload.headers, body: file });
  if (!r.ok) throw new Error(`Unggah gagal (HTTP ${r.status})`);
  return { key: t.key, publicUrl: t.publicUrl, reused: false };
}

export type CentralMedia = { id: number; objectKey: string; mimeType: string; publicUrl: string; createdAt: string };
export const listCentralMedia = (before?: number) =>
  api<{ items: CentralMedia[]; next: number | null }>(`/media?type=image${before ? `&before=${before}` : ''}`);
