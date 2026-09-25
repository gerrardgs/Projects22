'use client';

import { useEffect } from 'react';

// Counts one read per article per browser tab session (article_stats.views). Sent after load so
// prefetches and bots that do not execute JavaScript are not counted.
export function ViewBeacon({ id }: { id: number }) {
  useEffect(() => {
    const key = `lentera:viewed:${id}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, '1');
    } catch {
      // storage blocked: still count once for this page view
    }
    const url = `/api/v1/views/${id}`;
    if (!navigator.sendBeacon?.(url)) fetch(url, { method: 'POST', keepalive: true }).catch(() => {});
  }, [id]);
  return null;
}
