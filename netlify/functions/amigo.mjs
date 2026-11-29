import { amigoStore, readState, unseal, CODE_RE, RATE_MAX, RATE_MS, ipKey, seenKey } from '../lib/amigo.mjs';
import { json, fail, readJsonBody, NO_STORE } from '../lib/http.mjs';

// POST { code }: who that code's owner gives a present to, once the draw is closed.
export default async (req, context) => {
  if (req.method !== 'POST') return fail(405, 'method');
  const parsed = await readJsonBody(req);
  if (!parsed.ok) return fail(400, 'invalid');
  const code = String(parsed.body?.code ?? '').replace(/\s/g, '');
  if (!CODE_RE.test(code)) return fail(400, 'invalid');

  const env = process.env;
  if (!env.AMIGO_SECRET) return fail(503, 'not-configured');
  const store = amigoStore();
  // netlify dev only: tests pick their own IP
  const ip = (env.NETLIFY_DEV === 'true' && req.headers.get('x-debug-ip')) || context?.ip;
  const rk = ipKey(ip, env);
  const now = Date.now();
  const prev = await store.get(rk, { type: 'json', consistency: 'strong' });
  const rate = prev && now - prev.since < RATE_MS ? prev : { n: 0, since: now };
  if (rate.n >= RATE_MAX) return fail(429, 'wait', { minutes: Math.ceil((rate.since + RATE_MS - now) / 60000) });

  const { state } = await readState(store);
  if (!state.locked) return fail(409, 'not-ready');

  const id = Object.keys(state.codes).find((k) => state.codes[k] === code);
  if (!id) {
    await store.setJSON(rk, { n: rate.n + 1, since: rate.since });
    return fail(422, 'bad-code');
  }
  const draw = unseal(state.draw, env, 'draw');
  if (!draw) return fail(503, 'not-configured');
  const nameOf = (pid) => state.people.find((p) => p.id === pid)?.name || '';
  await store.setJSON(seenKey(state.round, id), { at: now });
  return json({ name: nameOf(id), gives: nameOf(draw[id]) }, { headers: NO_STORE });
};

export const config = { path: '/api/amigo' };
