import { NextResponse } from 'next/server';
import { handler, intParam } from '@/lib/api';
import { repo } from '@/lib/repo';

// Read beacon sent by the article page after load (navigator.sendBeacon). Anonymous by design;
// the Origin check in handler() stops other sites from inflating counts from their pages.
export const POST = handler<{ id: string }>({ auth: false }, async ({ params }) => {
  await repo().recordView(intParam(params.id));
  return new NextResponse(null, { status: 204 });
});
