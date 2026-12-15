'use client';

import Script from 'next/script';
import { useEffect, useRef } from 'react';

declare global { interface Window { adsbygoogle?: unknown[] } }

// Google AdSense unit built from two validated ids (lib/ads.ts). The script URL and markup are fixed here;
// the ad team only supplies ca-pub-... and the unit id, so no third-party HTML is stored or injected.
export function AdsenseUnit({ client, slot, width, height }: { client: string; slot: string; width: number; height: number }) {
  const pushed = useRef(false);
  useEffect(() => {
    if (pushed.current) return;
    pushed.current = true;
    try { (window.adsbygoogle = window.adsbygoogle ?? []).push({}); } catch { /* blocked by an ad blocker */ }
  }, []);
  return (
    <>
      <Script id={`adsense-${client}`} async strategy="afterInteractive" crossOrigin="anonymous"
        src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}`} />
      <ins className="adsbygoogle" style={{ display: 'inline-block', width, height }} data-ad-client={client} data-ad-slot={slot} />
    </>
  );
}
