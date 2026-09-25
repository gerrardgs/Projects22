import { NextResponse } from 'next/server';
import { handler } from '@/lib/api';
import { repo } from '@/lib/repo';

export const GET = handler({}, async () => NextResponse.json(await repo().categories()));
