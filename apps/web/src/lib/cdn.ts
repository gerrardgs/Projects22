// Cloudflare purge-by-URL after publish/unpublish so the edge never serves a stale copy.
// Needs CLOUDFLARE_ZONE_ID and CLOUDFLARE_API_TOKEN (permission: Zone.Cache Purge); no-op otherwise.
// Free plan limits (Cloudflare docs, checked 25 Sep 2026): 100 URLs per request, 5 requests per minute.
const BATCH = 100;

export async function purgeUrls(urls: string[]): Promise<{ purged: number; skipped: boolean }> {
  const zone = process.env.CLOUDFLARE_ZONE_ID;
  const token = process.env.CLOUDFLARE_API_TOKEN;
  const unique = [...new Set(urls)];
  if (!zone || !token || !unique.length) return { purged: 0, skipped: true };
  let purged = 0;
  for (let i = 0; i < unique.length; i += BATCH) {
    const files = unique.slice(i, i + BATCH);
    const r = await fetch(`https://api.cloudflare.com/client/v4/zones/${zone}/purge_cache`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ files }),
      signal: AbortSignal.timeout(10_000),
    });
    if (r.ok) purged += files.length;
    else console.error('cloudflare purge failed', r.status, await r.text().catch(() => ''));
  }
  return { purged, skipped: false };
}
