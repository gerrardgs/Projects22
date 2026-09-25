import type { Article, Tenant } from '../types';
import { articlePath, reelPath } from '../url-contract';

// API shape: tenant ids become codes, so clients never depend on numeric tenant ids.
export function articleJson(a: Article, tenants: Tenant[]) {
  const code = (id: number) => tenants.find((t) => t.id === id)?.code ?? String(id);
  const { tenantIds, primaryTenantId, ...rest } = a;
  return {
    ...rest,
    primaryTenant: code(primaryTenantId),
    tenants: tenantIds.map(code),
    path: articlePath(a),
    ...(a.kind === 'reel' ? { reelPath: reelPath(a) } : {}),
  };
}
