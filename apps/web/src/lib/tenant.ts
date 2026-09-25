import type { Repository, Tenant } from './types';

const LOCAL = new Set(['localhost', '127.0.0.1', '[::1]']);

// Production: Host header -> tenants.hostname or tenant_aliases.
// Development: localhost -> DEFAULT_TENANT (default "today"); {code}.localhost -> tenant by code,
// e.g. http://regional-a.localhost:3000 (browsers resolve *.localhost to loopback).
export async function tenantForHost(repo: Repository, rawHost: string | null): Promise<Tenant | null> {
  const host = (rawHost ?? '').toLowerCase().replace(/:\d+$/, '');
  if (LOCAL.has(host)) return repo.tenantByCode(process.env.DEFAULT_TENANT ?? 'today');
  if (host.endsWith('.localhost')) return repo.tenantByCode(host.slice(0, -'.localhost'.length));
  return repo.tenantByHost(host);
}

// True when the request host is an alias (e.g. www.) that must 301 to the canonical hostname.
export function isAlias(tenant: Tenant, rawHost: string | null): boolean {
  const host = (rawHost ?? '').toLowerCase().replace(/:\d+$/, '');
  if (LOCAL.has(host) || host.endsWith('.localhost')) return false;
  return host !== tenant.hostname;
}
