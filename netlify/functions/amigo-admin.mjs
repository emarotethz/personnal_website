import {
  amigoStore, readState, updateState, seenIds, isOrganizer, cleanName, sameName, newId, pairKey,
  drawAssignments, newCodes, seal, makeBackup, readBackup, MAX_PEOPLE, ID_RE,
} from '../lib/amigo.mjs';
import { json, fail, readJsonBody, NO_STORE } from '../lib/http.mjs';

// Everything the organizer sees. Never who gives to whom.
function view(state, seen) {
  return {
    people: state.people.map((p) => ({
      id: p.id, name: p.name,
      ...(state.locked ? { code: state.codes[p.id], seen: seen.has(p.id) } : {}),
    })),
    pairs: state.pairs,
    drawn: !!state.draw, drawnAt: state.drawnAt, draws: state.draws,
    locked: state.locked, lockedAt: state.lockedAt,
  };
}

const no = (status, error, extra = {}) => ({ ok: false, status, error, ...extra });
const clearDraw = (s) => { s.draw = null; s.drawnAt = null; return s; };

function apply(s, body, env) {
  const { action } = body;
  const person = (id) => (typeof id === 'string' && ID_RE.test(id) ? s.people.find((p) => p.id === id) : null);

  if (action === 'rename') {
    const p = person(body.id);
    const name = cleanName(body.name);
    if (!p) return no(404, 'no-such-person');
    if (!name) return no(400, 'invalid', { field: 'name' });
    if (s.people.some((q) => q.id !== p.id && sameName(q.name, name))) return no(409, 'duplicate');
    p.name = name;
    return { ok: true, state: s };
  }

  if (action === 'restart') {
    if (!s.locked) return no(409, 'not-locked');
    s.usedCodes = [...s.usedCodes, ...Object.values(s.codes || {})].slice(-2000);
    s.locked = false; s.lockedAt = null; s.codes = null; s.round += 1;
    return { ok: true, state: clearDraw(s) };
  }

  if (s.locked) return no(409, 'locked');

  if (action === 'add') {
    const name = cleanName(body.name);
    if (!name) return no(400, 'invalid', { field: 'name' });
    if (s.people.length >= MAX_PEOPLE) return no(409, 'full');
    if (s.people.some((q) => sameName(q.name, name))) return no(409, 'duplicate');
    s.people.push({ id: newId(), name });
    return { ok: true, state: clearDraw(s) };
  }
  if (action === 'remove') {
    const p = person(body.id);
    if (!p) return no(404, 'no-such-person');
    s.people = s.people.filter((q) => q.id !== p.id);
    s.pairs = s.pairs.filter(([a, b]) => a !== p.id && b !== p.id);
    return { ok: true, state: clearDraw(s) };
  }
  if (action === 'pair' || action === 'unpair') {
    const a = person(body.a), b = person(body.b);
    if (!a || !b) return no(404, 'no-such-person');
    if (a.id === b.id) return no(400, 'invalid', { field: 'pair' });
    const k = pairKey(a.id, b.id);
    const has = s.pairs.some(([x, y]) => pairKey(x, y) === k);
    if (action === 'pair') {
      if (has) return no(409, 'duplicate');
      s.pairs.push(a.id < b.id ? [a.id, b.id] : [b.id, a.id]);
    } else {
      if (!has) return no(404, 'no-such-pair');
      s.pairs = s.pairs.filter(([x, y]) => pairKey(x, y) !== k);
    }
    return { ok: true, state: clearDraw(s) };
  }
  if (action === 'draw') {
    if (s.people.length < 3) return no(409, 'too-few');
    const draw = drawAssignments(s.people.map((p) => p.id), s.pairs);
    if (!draw) return no(409, 'impossible');
    s.draw = seal(draw, env, 'draw'); s.drawnAt = Date.now(); s.draws += 1;
    return { ok: true, state: s };
  }
  if (action === 'lock') {
    if (!s.draw) return no(409, 'not-drawn');
    s.codes = newCodes(s.people.map((p) => p.id), s.usedCodes);
    s.locked = true; s.lockedAt = Date.now();
    return { ok: true, state: s };
  }
  if (action === 'restore') {
    // Puts back a closed draw from a downloaded copy; the codes already sent work again.
    const b = readBackup(body.backup, env);
    if (!b) return no(400, 'bad-backup');
    const back = new Set(Object.values(b.codes));
    s.usedCodes = s.usedCodes.filter((c) => !back.has(c));
    Object.assign(s, {
      people: b.people, pairs: b.pairs, draw: b.draw, drawnAt: b.drawnAt, draws: Math.max(s.draws, b.draws || 0),
      locked: true, lockedAt: b.lockedAt, codes: b.codes, round: s.round + 1,
    });
    return { ok: true, state: s };
  }
  return no(400, 'invalid', { field: 'action' });
}

export default async (req) => {
  const env = process.env;
  if (!env.AMIGO_KEY || !env.AMIGO_SECRET) return fail(503, 'not-configured');
  if (!isOrganizer(req, env)) return fail(401, 'unauthorized');
  const store = amigoStore();

  if (req.method === 'GET') {
    const { state } = await readState(store);
    return json(view(state, await seenIds(store, state)), { headers: NO_STORE });
  }
  if (req.method !== 'POST') return fail(405, 'method');

  const parsed = await readJsonBody(req, 128 * 1024);
  if (!parsed.ok || !parsed.body || typeof parsed.body !== 'object') return fail(400, 'invalid');
  if (parsed.body.action === 'backup') {
    const { state } = await readState(store);
    if (!state.locked) return fail(409, 'not-locked');
    return json({ backup: makeBackup(state, env) }, { headers: NO_STORE });
  }
  const out = await updateState(store, (s) => apply(s, parsed.body, env));
  if (!out.ok) return fail(out.status, out.error, out.field ? { field: out.field } : {});
  return json(view(out.state, await seenIds(store, out.state)), { headers: NO_STORE });
};

export const config = { path: '/api/amigo-admin' };
