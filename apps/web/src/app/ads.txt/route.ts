import { currentTenant } from '@/lib/current';
import { repo } from '@/lib/repo';

// Each domain serves its own ads.txt (tenant_configs.ads_txt), so pusat and every cabang authorise their
// own ad sellers. A domain without one answers 404.
export async function GET() {
  const tenant = await currentTenant();
  const text = await repo().adsTxt(tenant.id);
  if (!text) return new Response('Not found\n', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  return new Response(text, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
}
