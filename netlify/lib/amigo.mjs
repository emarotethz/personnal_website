import { getStore } from '@netlify/blobs';
import { randomInt, randomBytes, createHash, timingSafeEqual } from 'node:crypto';

export const MAX_PEOPLE = 60;
export const MAX_NAME = 40;
export const CODE_RE = /^\d{6}$/;
export const ID_RE = /^p[0-9a-f]{8}$/;
export const RATE_MAX = 10;
export const RATE_MS = 15 * 60 * 1000;

const JSON_STRONG = { type: 'json', consistency: 'strong' };

export function amigoStore() {
  return getStore({ name: 'amigo', consistency: 'strong' });
}

export function emptyState() {
  return { people: [], pairs: [], draw: null, drawnAt: null, draws: 0, locked: false, lockedAt: null, codes: null, usedCodes: [], round: 0 };
}

// Each change is a new blob s/<n>, created only if new, so two writers can't both win.
const HEAD = 'head';
const verKey = (n) => `s/${String(n).padStart(7, '0')}`;

export async function readState(store) {
  let v = (await store.get(HEAD, JSON_STRONG))?.v || 0;
  let state = v ? await store.get(verKey(v), JSON_STRONG) : null;
  for (;;) {
    const next = await store.get(verKey(v + 1), JSON_STRONG);
    if (!next) break;
    v += 1; state = next;
  }
  return { state: { ...emptyState(), ...(state || {}) }, v };
}

export async function updateState(store, mutate, attempts = 6) {
  for (let i = 0; i < attempts; i++) {
    const { state, v } = await readState(store);
    const out = mutate(structuredClone(state));
    if (!out.ok) return out;
    const w = await store.setJSON(verKey(v + 1), out.state, { onlyIfNew: true });
    if (w.modified) {
      if (((await store.get(HEAD, JSON_STRONG))?.v || 0) < v + 1) await store.setJSON(HEAD, { v: v + 1 });
      return { ok: true, state: out.state };
    }
  }
  return { ok: false, status: 503, error: 'busy' };
}

export const seenKey = (round, id) => `seen/r${round}/${id}`;

export async function seenIds(store, state) {
  if (!state.locked) return new Set();
  const { blobs } = await store.list({ prefix: `seen/r${state.round}/` });
  return new Set(blobs.map((b) => b.key.split('/').pop()));
}

// ---- names ----

export function cleanName(v) {
  if (typeof v !== 'string') return null;
  const s = v.normalize('NFC').replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim();
  if (!s || s.length > MAX_NAME) return null;
  return s;
}

const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const sameName = (a, b) => fold(a) === fold(b);

export const newId = () => `p${randomBytes(4).toString('hex')}`;

export const pairKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);

// ---- the draw ----

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function allowedFn(pairs) {
  const banned = new Set(pairs.map(([a, b]) => pairKey(a, b)));
  return (g, r) => g !== r && !banned.has(pairKey(g, r));
}

// Can every giver get a different receiver? (Kuhn's matching)
function fullMatch(givers, receivers, ok) {
  const owner = new Map();
  const tryGive = (g, seen) => {
    for (const r of receivers) {
      if (seen.has(r) || !ok(g, r)) continue;
      seen.add(r);
      if (!owner.has(r) || tryGive(owner.get(r), seen)) { owner.set(r, g); return true; }
    }
    return false;
  };
  return givers.every((g) => tryGive(g, new Set()));
}

// Returns { giverId: receiverId } or null when the exclusions leave no way.
export function drawAssignments(ids, pairs) {
  const ok = allowedFn(pairs);
  if (ids.length < 2 || !fullMatch(ids, ids, ok)) return null;

  // Uniform: shuffle until one fits.
  for (let t = 0; t < 4000; t++) {
    const perm = shuffle(ids);
    if (ids.every((g, i) => ok(g, perm[i]))) return Object.fromEntries(ids.map((g, i) => [g, perm[i]]));
  }

  // Tight exclusions: pick one at a time, keeping the rest solvable.
  const givers = shuffle(ids);
  let left = ids.slice();
  const out = {};
  for (let i = 0; i < givers.length; i++) {
    const g = givers[i];
    const rest = givers.slice(i + 1);
    const pick = shuffle(left.filter((r) => ok(g, r))).find((r) => fullMatch(rest, left.filter((x) => x !== r), ok));
    if (!pick) return null;
    out[g] = pick;
    left = left.filter((x) => x !== pick);
  }
  return out;
}

export function newCodes(ids, used) {
  const taken = new Set(used);
  const out = {};
  for (const id of ids) {
    let c;
    do c = String(randomInt(100000, 1000000)); while (taken.has(c));
    taken.add(c);
    out[id] = c;
  }
  return out;
}

// ---- access ----

const digest = (s) => createHash('sha256').update(String(s)).digest();

export function isOrganizer(req, env) {
  const want = env.AMIGO_KEY;
  const got = req.headers.get('x-amigo-key');
  if (!want || typeof got !== 'string' || !got) return false;
  return timingSafeEqual(digest(got), digest(want));
}

export const ipKey = (ip, env) => `rate/${createHash('sha256').update(`${env.HMAC_SECRET || ''}|${ip || '?'}`).digest('hex').slice(0, 32)}`;
