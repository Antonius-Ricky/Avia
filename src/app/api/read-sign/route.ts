import { NextResponse } from 'next/server';
import { ROOM_CODE } from '@/lib/rooms';

/**
 * Passes a sign photo to the reading server (server/), so that its address and
 * key stay on the server side and the browser needs no cross-origin access.
 */
export const maxDuration = 30;

// Vercel rejects request bodies above 4.5 MB; the client sends far less.
const MAX_BYTES = 4 * 1024 * 1024;

const fail = (status: number, error: string) => NextResponse.json({ error }, { status });

export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const image = form?.get('image');
  const destination = form?.get('destination');

  if (!(image instanceof File) || typeof destination !== 'string' || !ROOM_CODE.test(destination)) {
    return fail(400, 'bad_request');
  }
  if (image.size > MAX_BYTES) return fail(413, 'too_large');

  const body = new FormData();
  body.set('image', image, 'sign.jpg');
  body.set('destination', destination);

  const base = process.env.SIGN_API_URL ?? 'http://127.0.0.1:8000';
  const key = process.env.SIGN_API_KEY;

  try {
    const response = await fetch(`${base.replace(/\/$/, '')}/read`, {
      method: 'POST',
      body,
      headers: key ? { 'x-api-key': key } : undefined,
      signal: AbortSignal.timeout(25_000),
      cache: 'no-store',
    });
    if (!response.ok) return fail(502, 'reader_error');
    return NextResponse.json(await response.json());
  } catch {
    return fail(503, 'reader_unavailable');
  }
}
