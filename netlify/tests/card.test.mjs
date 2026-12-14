// The /2027/ card's two functions, run in-process against a local Blobs server.
import { check, section, finish } from './helpers.mjs';
import { getStore } from '@netlify/blobs';
import { BlobsServer } from '@netlify/blobs/server';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dir = mkdtempSync(join(tmpdir(), 'card-blobs-'));
const server = new BlobsServer({ directory: dir, token: 't', port: 0 });
const { port } = await server.start();
process.env.NETLIFY_BLOBS_CONTEXT = Buffer.from(JSON.stringify({
  edgeURL: `http://localhost:${port}`, uncachedEdgeURL: `http://localhost:${port}`, token: 't', siteID: 's',
})).toString('base64');

const store = getStore('card-2026');
await store.set('0123456789abcdef.webp', new Uint8Array([1, 2, 3]));
await store.set('tiles-0123456789abcdef.webp', new Uint8Array([4, 5]));
const { default: list } = await import('../functions/card-2026.mjs');
const { default: image } = await import('../functions/card-2026-img.mjs');

const ask = async (key) => {
  const headers = key === undefined ? {} : { 'x-card-key': key };
  const r = await list(new Request('http://x/api/card-2026', { headers }));
  return [r.status, r.headers.get('cache-control')];
};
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

section('[photos]');
check('photo', await get('0123456789abcdef.webp'), [200, 'image/webp', 'public, max-age=31536000, immutable', 3]);
check('sprite', (await get('tiles-0123456789abcdef.webp'))[0], 200);
check('missing', (await get('fedcba9876543210.webp')).filter((_, i) => i !== 1), [404, 'no-store', 9]);
check('path tricks', (await get('../manifest.json'))[0], 404);
check('the list is not a photo', (await get('manifest.json'))[0], 404);
check('other extension', (await get('0123456789abcdef.png'))[0], 404);

await server.stop();
rmSync(dir, { recursive: true, force: true });
finish();
