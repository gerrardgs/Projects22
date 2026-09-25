import { NextResponse } from 'next/server';
import { repo, usingSampleData } from '@/lib/repo';
import { storageDriver } from '@/lib/storage';

// Liveness + database reachability. No secrets, no counts that reveal business data.
export async function GET() {
  const started = Date.now();
  try {
    await repo().tenants();
    return NextResponse.json({ status: 'ok', db: usingSampleData() ? 'memory' : 'mysql', cache: process.env.REDIS_URL ? 'redis' : 'none',
      storage: storageDriver(), latencyMs: Date.now() - started }, { headers: { 'cache-control': 'no-store' } });
  } catch {
    return NextResponse.json({ status: 'degraded', db: 'unreachable' }, { status: 503, headers: { 'cache-control': 'no-store' } });
  }
}
