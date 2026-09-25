import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { repo } from './repo';
import { tenantForHost } from './tenant';
import type { Tenant } from './types';

// Tenant for the current request. The proxy sets x-tenant-code; routes outside the proxy
// matcher (sitemap, robots) fall back to the Host header.
export async function currentTenant(): Promise<Tenant> {
  const h = await headers();
  const code = h.get('x-tenant-code');
  const tenant = code ? await repo().tenantByCode(code) : await tenantForHost(repo(), h.get('host'));
  if (!tenant) notFound();
  return tenant;
}

export async function currentOrigin(): Promise<string> {
  const h = await headers();
  const host = h.get('host') ?? 'localhost';
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') || host.includes('.localhost') ? 'http' : 'https');
  return `${proto}://${host}`;
}
