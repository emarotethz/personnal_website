import { getStore } from '@netlify/blobs';
import { createHash, timingSafeEqual } from 'node:crypto';
import { fail, NO_STORE } from '../lib/http.mjs';

// The photo list for /2027/, only for links that carry CARD_KEY. Without it the page shows no photos,
// and the photos' names (content hashes) can't be guessed.
//
// Two ways to ask:
// - /api/card-2026/<SHA-256 of the key, in hex>: what the page uses. The address itself is the secret, so Netlify's CDN
//   may keep the answer (any other address misses the cache and gets a 404 here). It is kept for 10 minutes, then
//   served once more while a fresh copy is fetched; every deploy clears it.
// - /api/card-2026 with the key in an x-card-key header: never cached.
const digest = (s) => createHash('sha256').update(String(s)).digest();
const same = (a, b) => timingSafeEqual(digest(a), digest(b));
const CDN = 'public, durable, s-maxage=600, stale-while-revalidate=31536000';

export default async (req, context) => {
  const want = process.env.CARD_KEY;
  if (!want) return fail(503, 'not-configured');
  const byPath = context?.params?.t !== undefined;
  const got = byPath ? context.params.t : req.headers.get('x-card-key');
  const ok = typeof got === 'string' && got !== '' && (byPath ? same(got, digest(want).toString('hex')) : same(got, want));
  if (!ok) return fail(404, 'not-found');
  const manifest = await getStore('card-2026').get('manifest.json');
  if (!manifest) return fail(404, 'not-found');
  const cache = byPath
    ? { 'cache-control': 'public, max-age=0, must-revalidate', 'netlify-cdn-cache-control': CDN, 'netlify-cache-tag': 'card-2026' }
    : NO_STORE;
  return new Response(manifest, {
    headers: { 'content-type': 'application/json; charset=utf-8', ...cache, 'x-robots-tag': 'noindex' },
  });
};

export const config = { path: ['/api/card-2026', '/api/card-2026/:t'], method: 'GET' };
