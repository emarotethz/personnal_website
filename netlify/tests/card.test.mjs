// The /2027/ card's two functions, run in-process against a local Blobs server.
import { check, section, finish } from './helpers.mjs';
import { getStore } from '@netlify/blobs';
import { BlobsServer } from '@netlify/blobs/server';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

const dir = mkdtempSync(join(tmpdir(), 'card-blobs-'));
const server = new BlobsServer({ directory: dir, token: 't', port: 0 });
const { port } = await server.start();
process.env.NETLIFY_BLOBS_CONTEXT = Buffer.from(JSON.stringify({
  edgeURL: `http://localhost:${port}`, uncachedEdgeURL: `http://localhost:${port}`, token: 't', siteID: 's',
})).toString('base64');

const store = getStore('card-2026');
await store.set('0123456789abcdef.webp', new Uint8Array([1, 2, 3]));
await store.set('tiles-0123456789abcdef.webp', new Uint8Array([4, 5]));
await store.set('tiles-0123456789abcdef.avif', new Uint8Array([6, 7, 8]));
await store.set('back-0123456789abcdef.json', new TextEncoder().encode('[{"f":"x"}]'));
const { default: list } = await import('../functions/card-2026.mjs');
const { default: image } = await import('../functions/card-2026-img.mjs');

const ask = async (key) => {
  const headers = key === undefined ? {} : { 'x-card-key': key };
  const r = await list(new Request('http://x/api/card-2026', { headers }));
  return [r.status, r.headers.get('cache-control')];
};
const byPath = async (t) => {
  const r = await list(new Request(`http://x/api/card-2026/${t}`), { params: { t } });
  return [r.status, r.headers.get('cache-control'), r.headers.get('netlify-cdn-cache-control')];
};
const hex = (s) => createHash('sha256').update(s).digest('hex');
const get = async (name) => {
  const r = await image(new Request(`http://x/2027/img/${name}`), { params: { name } });
  return [r.status, r.headers.get('content-type'), r.headers.get('cache-control'), (await r.arrayBuffer()).byteLength];
};

section('[photo list]');
delete process.env.CARD_KEY;
check('no CARD_KEY set', (await ask('anything'))[0], 503);
process.env.CARD_KEY = 'right-key';
check('no key', await ask(undefined), [404, 'private, no-store']);
check('empty key', (await ask(''))[0], 404);
check('wrong key', (await ask('wrong-key'))[0], 404);
check('right key, nothing uploaded', (await ask('right-key'))[0], 404);
await store.set('manifest.json', JSON.stringify({ photos: [] }));
check('right key', await ask('right-key'), [200, 'private, no-store']);

section('[photo list at the key\'s address]');
check('right address: the CDN may keep it', await byPath(hex('right-key')),
  [200, 'public, max-age=0, must-revalidate', 'public, durable, s-maxage=600, stale-while-revalidate=31536000']);
check('the key itself is not the address', (await byPath('right-key'))[0], 404);
check('wrong address: never kept', await byPath(hex('wrong-key')), [404, 'private, no-store', null]);
check('empty address', (await byPath(''))[0], 404);
check('upper case', (await byPath(hex('right-key').toUpperCase()))[0], 404);

section('[photos]');
check('photo', await get('0123456789abcdef.webp'), [200, 'image/webp', 'public, max-age=31536000, immutable', 3]);
check('sprite', (await get('tiles-0123456789abcdef.webp'))[0], 200);
check('sprite as AVIF', await get('tiles-0123456789abcdef.avif'), [200, 'image/avif', 'public, max-age=31536000, immutable', 3]);
check('missing', (await get('fedcba9876543210.webp')).filter((_, i) => i !== 1), [404, 'no-store', 9]);
check('path tricks', (await get('../manifest.json'))[0], 404);
check('the list is not a photo', (await get('manifest.json'))[0], 404);
check('the back photos\' list', await get('back-0123456789abcdef.json'), [200, 'application/json; charset=utf-8', 'public, max-age=31536000, immutable', 11]);
check('other extension', (await get('0123456789abcdef.png'))[0], 404);

await server.stop();
rmSync(dir, { recursive: true, force: true });
finish();
