import type { Store } from '../types';
import { withRedisCache, type Invalidator } from '../cache';
import { createMemoryStore } from './memory';
import { createMysqlStore } from './mysql';

// One store per process.
//   DATABASE_URL (mysql://...) switches from the sample store to MySQL 8.4.
//   REDIS_URL (redis://...) adds the read-through cache in front of it.
const g = globalThis as unknown as { __lentera?: { store: Store; invalidate: Invalidator } };

function build() {
  const db = process.env.DATABASE_URL;
  const base = db ? createMysqlStore(db) : createMemoryStore();
  if (process.env.REDIS_URL) {
    const { store, invalidate } = withRedisCache(base, process.env.REDIS_URL);
    return { store, invalidate };
  }
  const noop: Invalidator = async () => {};
  return { store: base, invalidate: noop };
}

export function repo(): Store {
  g.__lentera ??= build();
  return g.__lentera.store;
}

export function invalidateCache(tenantIds: number[], global = false) {
  g.__lentera ??= build();
  return g.__lentera.invalidate(tenantIds, global);
}

export const usingSampleData = () => !process.env.DATABASE_URL;
