import type { Metadata } from 'next';
import { SiteShell } from '@/components/SiteShell';
import { currentOrigin, currentTenant } from '@/lib/current';

export async function generateMetadata(): Promise<Metadata> {
  const tenant = await currentTenant();
  return {
    metadataBase: new URL(await currentOrigin()),
    title: { default: tenant.tagline ? `${tenant.displayName}: ${tenant.tagline}` : tenant.displayName, template: `%s | ${tenant.displayName}` },
    description: `Berita terkini dari ${tenant.displayName}, jaringan Lentera Media Group.`,
  };
}

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return <SiteShell>{children}</SiteShell>;
}
