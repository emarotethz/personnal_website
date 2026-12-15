import { getStore } from '@netlify/blobs';

// Photos for /2027/ (the New Year 2027 card; the store keeps its first name), kept in Blobs so they stay out of the repo,
// and the list of the photos on the card's back (back-<hash>.json). Names carry a content hash, so they never change.
const NAME = /^(?:tiles-|back-)?[0-9a-f]{16}\.(webp|avif|jpg|json)$/;
const TYPES = { webp: 'image/webp', avif: 'image/avif', jpg: 'image/jpeg', json: 'application/json; charset=utf-8' };
const FOREVER = 'public, max-age=31536000, immutable';

export default async (req, context) => {
  const name = context.params?.name ?? '';
  const m = NAME.exec(name);
  if (!m) return new Response('Not found', { status: 404 });
  const data = await getStore('card-2026').get(name, { type: 'arrayBuffer' });
  if (!data) return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });
  return new Response(data, {
    headers: {
      'content-type': TYPES[m[1]],
      'cache-control': FOREVER,
      'netlify-cdn-cache-control': `${FOREVER}, durable`,
      'x-robots-tag': 'noindex',
    },
  });
};

export const config = { path: '/2027/img/:name', method: ['GET', 'HEAD'] };
