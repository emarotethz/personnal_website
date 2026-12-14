import { getStore } from '@netlify/blobs';
import { createHash, timingSafeEqual } from 'node:crypto';
import { fail, NO_STORE } from '../lib/http.mjs';

// The photo list for /2026/, only for links that carry CARD_KEY. Without it the page shows no photos,
// and the photos' names (content hashes) can't be guessed.
const digest = (s) => createHash('sha256').update(String(s)).digest();

export default async (req) => {
  const want = process.env.CARD_KEY;
  const got = req.headers.get('x-card-key');
  if (!want) return fail(503, 'not-configured');
  if (typeof got !== 'string' || !got || !timingSafeEqual(digest(got), digest(want))) return fail(404, 'not-found');
  const manifest = await getStore('card-2026').get('manifest.json');
  if (!manifest) return fail(404, 'not-found');
  return new Response(manifest, {
    headers: { 'content-type': 'application/json; charset=utf-8', ...NO_STORE, 'x-robots-tag': 'noindex' },
  });
};

export const config = { path: '/api/card-2026', method: 'GET' };
