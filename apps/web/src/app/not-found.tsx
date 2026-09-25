import { NotFoundBody } from '@/components/NotFoundBody';
import { SiteShell } from '@/components/SiteShell';

// Unmatched URLs: rendered inside the root layout only, so the public chrome is added here.
export default function NotFound() {
  return <SiteShell><NotFoundBody /></SiteShell>;
}
