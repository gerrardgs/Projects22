import { createClient } from 'redis';
import type { Repository, Store } from './types';

// Read-through Redis cache for the public read methods. Invalidation is version based: every key
// embeds the tenant's content version, and an admin write bumps the version of each affected
// tenant, so stale entries simply stop being read and expire by TTL. A Redis failure never takes
// the site down: every call falls back to the database.

type Redis = ReturnType<typeof createClient>;

const TTL = { default: 300, short: 60 } as const;
const PREFIX = 'lentera:';

// [method, ttl seconds, tenant argument index or null for global data]
const CACHED: Array<[keyof Repository, number, number | null]> = [
  ['tenantByHost', TTL.default, null], ['tenantByCode', TTL.default, null], ['tenants', TTL.default, null],
  ['categories', TTL.default, null], ['category', TTL.default, null], ['tag', TTL.default, null],
  ['article', TTL.default, 0], ['latest', TTL.default, 0], ['countLatest', TTL.default, 0],
  ['mostRead', TTL.short, 0], ['page', TTL.default, 0], ['pages', TTL.default, 0],
  ['legacyUrl', TTL.default, 0], ['adSlots', TTL.default, 0],
];

export type Invalidator = (tenantIds: number[], global?: boolean) => Promise<void>;

export function withRedisCache(store: Store, url: string): { store: Store; invalidate: Invalidator; client: Redis } {
  const client: Redis = createClient({ url, socket: { reconnectStrategy: (n) => Math.min(n * 200, 5000) } });
  let healthy = false;
  client.on('ready', () => { healthy = true; });
  client.on('end', () => { healthy = false; });
  client.on('error', () => { healthy = false; }); // logged by the platform; never thrown to requests
  const connecting = client.connect().catch(() => undefined);

  const version = async (tenant: number | null) => (await client.get(`${PREFIX}v:${tenant ?? 'g'}`)) ?? '0';

  const wrapped: Store = { ...store };
  for (const [method, ttl, tenantArg] of CACHED) {
    const original = store[method] as (...a: unknown[]) => Promise<unknown>;
    (wrapped as unknown as Record<string, unknown>)[method] = async (...args: unknown[]) => {
      await connecting;
      if (!healthy) return original.apply(store, args);
      try {
        const g = await version(null);
        const t = tenantArg === null ? '-' : await version(args[tenantArg] as number);
        const key = `${PREFIX}c:${g}:${t}:${method}:${JSON.stringify(args)}`;
        const hit = await client.get(key);
        if (hit !== null) return JSON.parse(hit);
        const value = await original.apply(store, args);
        await client.set(key, JSON.stringify(value ?? null), { EX: ttl });
        return value;
      } catch {
        return original.apply(store, args);
      }
    };
  }

  const invalidate: Invalidator = async (tenantIds, global = false) => {
    await connecting;
    if (!healthy) return;
    try {
      await Promise.all([...new Set(tenantIds)].map((t) => client.incr(`${PREFIX}v:${t}`)));
      if (global) await client.incr(`${PREFIX}v:g`);
    } catch {
      // Entries expire by TTL anyway.
    }
  };
  return { store: wrapped, invalidate, client };
}
