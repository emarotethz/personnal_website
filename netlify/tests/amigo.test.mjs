import { check, section, finish, BASE, J } from './helpers.mjs';
import { readFileSync } from 'node:fs';
import { seal, unseal } from '../lib/amigo.mjs';

const KEY = process.env.AMIGO_KEY || (readFileSync(new URL('../../.env', import.meta.url), 'utf8').match(/^AMIGO_KEY=(.*)$/m) || [])[1]?.trim();
const ip = `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;

async function admin(body, key = KEY) {
  const r = await fetch(`${BASE}/api/amigo-admin`, {
    method: body ? 'POST' : 'GET', headers: { ...J, 'x-amigo-key': key }, body: body ? JSON.stringify(body) : undefined,
  });
  return { status: r.status, body: await r.json() };
}
async function look(code, from = ip, extra = {}) {
  const r = await fetch(`${BASE}/api/amigo`, { method: 'POST', headers: { ...J, 'x-debug-ip': from }, body: JSON.stringify({ code, ...extra }) });
  return { status: r.status, body: await r.json() };
}
const ids = (v) => Object.fromEntries(v.people.map((p) => [p.name, p.id]));

section('[sealing]');
const env1 = { AMIGO_SECRET: 'one' }, sealed = seal({ a: 'b' }, env1, 'draw');
check('round trip', unseal(sealed, env1, 'draw'), { a: 'b' });
check('other label', unseal(sealed, env1, 'backup'), null);
check('other secret', unseal(sealed, { AMIGO_SECRET: 'two' }, 'draw'), null);
const [iv, body] = sealed.split('.'), raw = Buffer.from(body, 'base64url');
check('short tag', unseal(`${iv}.${raw.subarray(0, -12).toString('base64url')}`, env1, 'draw'), null);
raw[0] ^= 1;
check('changed byte', unseal(`${iv}.${raw.toString('base64url')}`, env1, 'draw'), null);
check('garbage', [unseal('', env1, 'draw'), unseal('a.b.c', env1, 'draw'), unseal(null, env1, 'draw')], [null, null, null]);

section('[0] start clean');
let s = (await admin()).body;
if (s.locked) s = (await admin({ action: 'restart' })).body;
for (const p of s.people) s = (await admin({ action: 'remove', id: p.id })).body;
check('empty', [s.people.length, s.pairs.length, s.drawn], [0, 0, false]);

section('[1] only the organizer gets in');
check('wrong key', (await admin(null, 'nope')).status, 401);
check('no key', (await admin(null, '')).status, 401);
check('wrong key cannot add', (await admin({ action: 'add', name: 'X' }, 'nope')).status, 401);

section('[2] people');
for (const n of ['Ana', 'Luis', 'Pedro', 'María José', 'Carmen', 'Diego']) await admin({ action: 'add', name: n });
s = (await admin()).body;
check('six added', s.people.map((p) => p.name), ['Ana', 'Luis', 'Pedro', 'María José', 'Carmen', 'Diego']);
check('same name, other accents and case', [(await admin({ action: 'add', name: '  maria   JOSE ' })).body.error], ['duplicate']);
check('empty name', (await admin({ action: 'add', name: '   ' })).body.field, 'name');
check('long name', (await admin({ action: 'add', name: 'x'.repeat(41) })).body.field, 'name');
check('name not a string', (await admin({ action: 'add', name: 7 })).body.field, 'name');
check('bad action', (await admin({ action: 'peek' })).body.field, 'action');
let id = ids(s);
check('rename', (await admin({ action: 'rename', id: id.Diego, name: 'Diego F.' })).body.people.at(-1).name, 'Diego F.');
check('rename onto another name', (await admin({ action: 'rename', id: id.Ana, name: 'luis' })).body.error, 'duplicate');
check('remove unknown', (await admin({ action: 'remove', id: 'p00000000' })).status, 404);

section('[3] exclusions');
check('pair', (await admin({ action: 'pair', a: id.Ana, b: id.Luis })).body.pairs.length, 1);
check('same pair the other way', (await admin({ action: 'pair', a: id.Luis, b: id.Ana })).body.error, 'duplicate');
check('pair with self', (await admin({ action: 'pair', a: id.Ana, b: id.Ana })).body.field, 'pair');
await admin({ action: 'pair', a: id.Pedro, b: id['María José'] });
s = (await admin({ action: 'pair', a: id.Carmen, b: id.Diego })).body;
check('three pairs', s.pairs.length, 3);
check('unpair', (await admin({ action: 'unpair', a: id.Diego, b: id.Carmen })).body.pairs.length, 2);
s = (await admin({ action: 'pair', a: id.Carmen, b: id.Diego })).body;

section('[4] draw');
check('not ready before the draw', (await look('123456')).body.error, 'not-ready');
check('lock needs a draw', (await admin({ action: 'lock' })).body.error, 'not-drawn');
const before = s.draws;
s = (await admin({ action: 'draw' })).body;
check('drawn', [s.drawn, s.draws], [true, before + 1]);
check('organizer view has no assignments', JSON.stringify(s).includes('draw":{') || 'draw' in s, false);
check('no codes before lock', s.people.some((p) => 'code' in p), false);
check('not ready before lock', (await look('123456')).body.error, 'not-ready');
s = (await admin({ action: 'draw' })).body;
check('draw again', s.draws, before + 2);
s = (await admin({ action: 'add', name: 'Zoe' })).body;
check('a change clears the draw', s.drawn, false);
s = (await admin({ action: 'remove', id: ids(s).Zoe })).body;

const tri = ['T1', 'T2', 'T3'];
section('[5] impossible exclusions');
for (const n of tri) await admin({ action: 'add', name: n });
s = (await admin()).body; id = ids(s);
// T1 can't give to anyone but T2 and T3 ... make T1 excluded from everyone
for (const p of s.people) if (p.id !== id.T1) await admin({ action: 'pair', a: id.T1, b: p.id });
check('impossible', (await admin({ action: 'draw' })).body.error, 'impossible');
for (const n of tri) s = (await admin({ action: 'remove', id: id[n] })).body;
check('back to six, three pairs', [s.people.length, s.pairs.length], [6, 3]);

section('[6] lock and look');
await admin({ action: 'draw' });
s = (await admin({ action: 'lock' })).body;
check('locked', s.locked, true);
const codes = s.people.map((p) => p.code);
check('six different 6-digit codes', [codes.every((c) => /^\d{6}$/.test(c)), new Set(codes).size], [true, 6]);
check('nobody has looked', s.people.every((p) => p.seen === false), true);
check('cannot add when locked', (await admin({ action: 'add', name: 'Late' })).body.error, 'locked');
check('cannot draw when locked', (await admin({ action: 'draw' })).body.error, 'locked');
check('cannot unpair when locked', (await admin({ action: 'unpair', a: id.Ana, b: id.Luis })).body.error, 'locked');
check('still no assignments', 'draw' in s, false);

const names = s.people.map((p) => p.name);
const pairsByName = s.pairs.map(([a, b]) => [s.people.find((p) => p.id === a).name, s.people.find((p) => p.id === b).name]);
const gives = {};
for (const p of s.people) {
  const r = await look(p.code);
  check(`${p.name} sees their own name`, [r.status, r.body.name], [200, p.name]);
  gives[r.body.name] = r.body.gives;
}
check('everyone gives to someone else', names.every((n) => gives[n] && gives[n] !== n), true);
check('everyone gets exactly one present', [...Object.values(gives)].sort(), [...names].sort());
check('exclusions respected', pairsByName.every(([a, b]) => gives[a] !== b && gives[b] !== a), true);
s = (await admin()).body;
check('all marked as looked', s.people.every((p) => p.seen), true);
check('rename still works when locked', (await admin({ action: 'rename', id: id['María José'], name: 'Majo' })).body.people.find((p) => p.id === id['María José']).name, 'Majo');
check('the giver sees the new name', (await look(s.people.find((p) => gives[p.name] === 'María José').code)).body.gives, 'Majo');

section('[7] wrong codes are limited');
check('letters', (await look('12a456')).status, 400);
check('five digits', (await look('12345')).status, 400);
const used = new Set(codes);
let bad = '100000';
const nextBad = () => { do bad = String(Number(bad) + 1); while (used.has(bad)); return bad; };
const other = `10.251.${Math.floor(Math.random() * 250)}.1`;
let last;
for (let i = 0; i < 10; i++) last = await look(nextBad(), other);
check('ten wrong codes', last.status, 422);
last = await look(codes[0], other);
check('then even a good code waits', [last.status, last.body.error], [429, 'wait']);
check('another IP is fine', (await look(codes[0])).status, 200);

section('[8] start again');
s = (await admin({ action: 'restart' })).body;
check('unlocked, no draw, no codes', [s.locked, s.drawn, s.people.some((p) => 'code' in p)], [false, false, false]);
check('people and exclusions kept', [s.people.length, s.pairs.length], [6, 3]);
check('old code does nothing', (await look(codes[1])).body.error, 'not-ready');
await admin({ action: 'draw' });
s = (await admin({ action: 'lock' })).body;
check('new codes', s.people.every((p) => !used.has(p.code)), true);
check('old code is gone', (await look(codes[1])).body.error, 'bad-code');
check('nobody has looked at the new draw', s.people.every((p) => !p.seen), true);

section('[9] encrypted copy');
const codes2 = s.people.map((p) => p.code), gives2 = {};
const copy = (await admin({ action: 'backup' })).body.backup;
check('copy is sealed', /^amigo1\.[\w-]+\.[\w-]+$/.test(copy), true);
check('no names or codes in it', [...names, 'Majo', ...codes2].some((x) => copy.includes(x)), false);
check('no restore over a closed draw', (await admin({ action: 'restore', backup: copy })).body.error, 'locked');
for (const p of s.people) gives2[p.code] = (await look(p.code)).body.gives;
s = (await admin({ action: 'restart' })).body;
check('copy only once closed', (await admin({ action: 'backup' })).body.error, 'not-locked');
for (const p of s.people) s = (await admin({ action: 'remove', id: p.id })).body;
check('wiped', s.people.length, 0);
check('made-up copy', (await admin({ action: 'restore', backup: 'amigo1.abc.def' })).body.error, 'bad-backup');
const flip = copy.slice(0, 20) + (copy[20] === 'A' ? 'B' : 'A') + copy.slice(21);
check('changed copy', (await admin({ action: 'restore', backup: flip })).body.error, 'bad-backup');
check('no copy', (await admin({ action: 'restore' })).body.error, 'bad-backup');
s = (await admin({ action: 'restore', backup: `Copia cifrada...\n\n${copy}\n` })).body;
check('back, closed, same people', [s.locked, s.people.length, s.pairs.length], [true, 6, 3]);
check('same codes', s.people.map((p) => p.code), codes2);
check('nobody marked as looked', s.people.some((p) => p.seen), false);
const again = {};
for (const c of codes2) again[c] = (await look(c)).body.gives;
check('same draw', again, gives2);
check('codes of the draw in between still dead', (await look(codes[1])).body.error, 'bad-code');
s = (await admin({ action: 'restart' })).body;
await admin({ action: 'draw' });
s = (await admin({ action: 'lock' })).body;
check('later codes avoid the restored ones', s.people.some((p) => codes2.includes(p.code) || codes.includes(p.code)), false);

section('[10] wish lists');
const wish = (code, wishes, from) => look(code, from, { wishes });
const [w0, w1] = s.people;
let r = await look(w0.code);
check('nothing written yet', [r.body.mine, r.body.theirs], [['', '', ''], []]);
r = await wish(w0.code, ['  Un libro ', '', 'Medias\n   bonitas']);
check('saved, tidied, in place', [r.status, r.body.mine], [200, ['Un libro', '', 'Medias bonitas']]);
check('still says who they give to', r.body.gives, (await look(w0.code)).body.gives);
check('kept', (await look(w0.code)).body.mine, ['Un libro', '', 'Medias bonitas']);
const giverOf = async (name) => { for (const p of s.people) if ((await look(p.code)).body.gives === name) return p; };
const g0 = await giverOf(w0.name);
check('their giver sees it, no blanks', (await look(g0.code)).body.theirs, ['Un libro', 'Medias bonitas']);
check('one item is fine', (await wish(w1.code, ['Chocolates'])).body.mine, ['Chocolates', '', '']);
check('accents up to the limit', (await wish(w1.code, ['ñ'.repeat(200), 'é'.repeat(200), '🎁'.repeat(100)])).status, 200);
check('four items', (await wish(w1.code, ['a', 'b', 'c', 'd'])).body.field, 'wishes');
check('too long', (await wish(w1.code, ['x'.repeat(201)])).body.field, 'wishes');
check('not text', (await wish(w1.code, [7])).body.field, 'wishes');
check('not a list', (await wish(w1.code, 'un libro')).body.field, 'wishes');
check('wrong code saves nothing', [(await wish(nextBad(), ['Robado'])).body.error, (await look(g0.code)).body.theirs], ['bad-code', ['Un libro', 'Medias bonitas']]);
check('organizer never sees lists', JSON.stringify((await admin()).body).includes('Un libro'), false);
check('emptied', (await wish(w0.code, ['', '', ''])).body.mine, ['', '', '']);
check('giver sees it empty', (await look(g0.code)).body.theirs, []);
await wish(w0.code, ['Un libro']);
s = (await admin({ action: 'restart' })).body;
await admin({ action: 'draw' });
s = (await admin({ action: 'lock' })).body;
check('lists outlive a new draw', (await look(s.people.find((p) => p.id === w0.id).code)).body.mine, ['Un libro', '', '']);

finish();
