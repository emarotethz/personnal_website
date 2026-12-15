// The back of the New Year card (/2027/): a photo of each of us, and doodle arms that carry on from our real arms.
// The page loads this file once its photo wall is in (or as soon as the card is turned over, if that is sooner) and
// hands it what it needs: the list of back photos, a photo's address, the colours, and when the wall is in.
window.cardBack = ({ back, img, narrow, wall, closeAll, HUE }) => {
  // The arms take new colours in every scene: two that are far apart round the colour wheel, each a different one from
  // the scene before.
  const ARM_HUES = Object.values(HUE), armHue = [HUE.blue, HUE.coral];
  const wheel = (h) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255), M = Math.max(r, g, b), d = M - Math.min(r, g, b);
    return (((M === r ? (g - b) / d : M === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60) + 360) % 360; };
  const apart = (a, b) => { const d = Math.abs(wheel(a) - wheel(b)); return Math.min(d, 360 - d) >= 60; };
  const newArms = () => { const ok = [];
    for (const a of ARM_HUES) for (const b of ARM_HUES) if (a !== b && apart(a, b) && !armHue.includes(a) && !armHue.includes(b)) ok.push([a, b]);   // (both new: neither arm had it last time)
    [armHue[0], armHue[1]] = ok[Math.floor(Math.random() * ok.length)]; };
  // the effects (sparks, rays, stars, hearts) in colours too, each one the next colour along
  const FXC = [HUE.gold, HUE.pink, HUE.teal, HUE.coral, HUE.violet, HUE.blue, HUE.green], HEARTS = [HUE.pink, HUE.coral, HUE.violet, HUE.gold];
  const fxc = (i) => FXC[((i % FXC.length) + FXC.length) % FXC.length];
  function initBack() {
    const card = document.querySelector('.card'), front = card.querySelector('.front'), backEl = card.querySelector('.back');
    const flip = document.querySelector('.flip'), svg = backEl.querySelector('.stage');
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const PI = Math.PI, TAU = 2 * PI;

    // small vector helpers
    const add = (p, x, y) => [p[0] + x, p[1] + y];
    const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
    const c01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
    const eo = (x) => 1 - (1 - c01(x)) ** 3;
    const eio = (x) => { x = c01(x); return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2; };
    const pop = (x) => { x = c01(x); return 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2; };
    const grow = (t, t0, d) => eio((t - t0) / d);
    const f1 = (v) => Math.round(v * 10) / 10;
    const pl = (P) => 'M' + P.map((p) => f1(p[0]) + ' ' + f1(p[1])).join('L');

    // photos: each of us has a pile of photos, shuffled; every photo is shown once before any comes back. A photo can go
    // in the left frame, the right one or both (b.p), and s says which photo a crop is of.
    const pile = { e: new Map(), r: new Map() }, bags = {};
    for (const b of back) { const id = b.s ?? b.f; if (!pile[b.who].has(id)) pile[b.who].set(id, {}); pile[b.who].get(id)[b.p] = b; }
    const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const draw = (key, list, ok = () => true) => {  // the next one from a shuffled bag (refilled when none is left that will do)
      const last = bags[key + '!'], fresh = (x) => ok(x) && x !== last;  // (never the one just shown, if there is another)
      let i = bags[key] ? bags[key].findLastIndex(fresh) : -1;
      if (i < 0) { bags[key] = shuffle([...list]); i = bags[key].findLastIndex(fresh); if (i < 0) i = bags[key].findLastIndex(ok); }
      if (i < 0) return null;
      return (bags[key + '!'] = bags[key].splice(i, 1)[0]);
    };
    const met = new Set();
    function nextPair() {
      const gOf = (x) => (x.l || x.r).g, sOf = (x) => (x.l || x.r).s, E = draw('e', [...pile.e.values()]);
      // (never the two halves of one photo of us both)
      const fits = (x) => gOf(x) === undefined || gOf(x) !== gOf(E);
      // (and not someone this photo has been shown with before, while there is anyone else)
      const R = draw('r', [...pile.r.values()], (x) => fits(x) && !met.has(sOf(E) + '|' + sOf(x))) || draw('r', [...pile.r.values()], fits);
      if (!R) return nextPair();
      met.add(sOf(E) + '|' + sOf(R));  // (a photo of Ethan's with no partner that fits: on to the next)
      // Who goes left and who right: where each photo has a crop made for that frame, if that can be. Otherwise a photo
      // goes in the other frame as it is (out), and its arm comes out on the photo's outer side.
      const seat = (A, B) => { const a = A.l || { ...A.r, out: 1 }, b = B.r || { ...B.l, out: 1 }; return { pair: [a, b], n: (a.out || 0) + (b.out || 0) }; };
      const both = [seat(E, R), seat(R, E)], least = Math.min(both[0].n, both[1].n), opts = both.filter((o) => o.n === least);
      return opts[Math.floor(Math.random() * opts.length)].pair;
    }

    // The lines wobble like a pen's: an SVG filter pushes them about by a little noise. Each filter covers only what it
    // draws on, a fifth more on every side (Safari works a filter out for every point of its area, every frame: over the
    // whole stage, the arms moved at two frames a second there).
    svg.innerHTML = '<defs><filter id="wob" x="-0.1" y="-0.1" width="1.2" height="1.2">' +
      '<feTurbulence type="fractalNoise" baseFrequency="0.022" numOctaves="1" seed="1" result="n1"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="n1" scale="4.5" xChannelSelector="R" yChannelSelector="G" result="d1"/>' +
      '<feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="1" seed="1" result="n2"/>' +
      '<feDisplacementMap in="d1" in2="n2" scale="1.6" xChannelSelector="R" yChannelSelector="G"/></filter>' +
      // arms and hands get only a fine pen jitter: a coarse one moves the two sides of an arm apart, so it swells and pinches
      '<filter id="pen" x="-0.2" y="-0.2" width="1.4" height="1.4">' +
      '<feTurbulence type="fractalNoise" baseFrequency="0.07" numOctaves="1" seed="1" result="n"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="n" scale="1.9" xChannelSelector="R" yChannelSelector="G"/></filter>' +

      '<clipPath id="cl0"><rect rx="4"/></clipPath><clipPath id="cl1"><rect rx="4"/></clipPath>' +
      // an arm is never drawn over its own photo (or that photo's frame line): each arm is masked by the photo it comes
      // out of, the mask moving with the photo
      [0, 1].map((k) => `<mask id="off${k}" maskUnits="userSpaceOnUse" x="-3000" y="-3000" width="7000" height="7000">` +
        '<rect x="-3000" y="-3000" width="7000" height="7000" fill="#fff"/><g class="mk"><rect fill="#000"/></g></mask>').join('') + '</defs>' +
      '<g class="under" filter="url(#pen)"></g>' +
      [0, 1].map((k) => `<g class="ph" opacity="0"><image clip-path="url(#cl${k})" preserveAspectRatio="none"/>` +
        '<rect fill="none" stroke="#111" rx="4" filter="url(#wob)"/><g class="acc" filter="url(#pen)"></g></g>').join('') +
      '<g class="ink" filter="url(#pen)"></g>';
    const turb = [...svg.querySelectorAll('feTurbulence')], ink = svg.querySelector('.ink'), under = svg.querySelector('.under');
    const G = [...svg.querySelectorAll('.ph')], MK = [...svg.querySelectorAll('.mk')], ACC = [...svg.querySelectorAll('.acc')];

    // Two layouts: side by side on a wide screen, a bit taller on a phone. The room under the photos is for the arms.
    const LAY = {
      wide: { vw: 1000, vh: 700, top: 44, foot: 40, w: 300, h: 400, cy: 222, cyUp: 415, cx: [215, 785], lw: 3.6 },
      tall: { vw: 600, vh: 800, top: 22, foot: 12, w: 236, h: 315, cy: 190, cyUp: 520, cx: [124, 476], lw: 3 },
    };
    let lay, high = false;  // high: in this scene the photos sit low and our hands meet above them
    const cyNow = () => (high ? lay.cyUp : lay.cy);
    function setLayout() {
      lay = LAY[narrow.matches ? 'tall' : 'wide'];
      svg.setAttribute('viewBox', `0 ${-lay.top} ${lay.vw} ${lay.vh + lay.top + lay.foot}`);  // (top, foot: spare room above and below, so that no arm, hand, hat or star reaches the words over and under the stage)
      svg.classList.toggle('tall', lay === LAY.tall);
      for (const el of svg.querySelectorAll('.ph image, .ph rect, clipPath rect')) {
        el.setAttribute('x', -lay.w / 2); el.setAttribute('y', -lay.h / 2); el.setAttribute('width', lay.w); el.setAttribute('height', lay.h);
      }
      for (const g of G) g.querySelector('rect').setAttribute('stroke-width', lay.lw);
      const e = lay.lw / 2 + 3;  // the frame line and its wobble
      for (const g of MK) { const r = g.querySelector('rect');
        r.setAttribute('x', -lay.w / 2 - e); r.setAttribute('y', -lay.h / 2 - e); r.setAttribute('width', lay.w + 2 * e); r.setAttribute('height', lay.h + 2 * e); r.setAttribute('rx', 4 + e); }
    }
    setLayout();
    narrow.addEventListener('change', setLayout);

    const P = [{ rot: 0 }, { rot: 0 }];
    const loc = (k, u, v) => {  // a point of photo k (fractions of the photo) on the stage
      const x = (u - 0.5) * lay.w, y = (v - 0.5) * lay.h, c = Math.cos(P[k].rot), s = Math.sin(P[k].rot);
      return [lay.cx[k] + x * c - y * s, cyNow() + x * s + y * c];
    };
    function ctx() {
      const o = [0, 1].map((k) => {
        const b = P[k].b, c = Math.cos(P[k].rot), s = Math.sin(P[k].rot);
        const T = Math.min(0.075, Math.max(0.058, b.t * 0.7)) * lay.h;
        // the drawn arm carries on the way the real one is heading where it leaves the photo (never quite along the edge)
        let v = [b.v[0] * c - b.v[1] * s, b.v[0] * s + b.v[1] * c];
        if (b.e === 'b') { const w = [v[0] * 0.9, Math.max(v[1], 0.5) + 0.1], L = Math.hypot(...w); v = [w[0] / L, w[1] / L]; }
        return { k, d: k ? -1 : 1, b, T, X: loc(k, ...b.x), v, e: b.e,
          corner: loc(k, k ? 0 : 1, 1), topIn: loc(k, k ? 0 : 1, 0), nose: loc(k, ...b.nose), head: loc(k, ...b.head) };
      });
      const box = [0, 1].map((k) => { const Q = [loc(k, 0, 0), loc(k, 1, 0), loc(k, 0, 1), loc(k, 1, 1)];
        return [Math.min(...Q.map((p) => p[0])), Math.min(...Q.map((p) => p[1])), Math.max(...Q.map((p) => p[0])), Math.max(...Q.map((p) => p[1]))]; });
      return { o, box, T: (o[0].T + o[1].T) / 2, lw: lay.lw, h: lay.h, up: high, top: Math.min(box[0][1], box[1][1]), tall: lay === LAY.tall, deep: lay === LAY.tall ? 3.4 : 2.0,  // (deep: on a phone the photos are close together, so our hands meet further down, where the arms have room to come round)
         gx: (o[0].corner[0] + o[1].corner[0]) / 2,
        gap: o[1].corner[0] - o[0].corner[0], bot: Math.max(o[0].corner[1], o[1].corner[1]), top: Math.min(o[0].topIn[1], o[1].topIn[1]) };
    }
    // How an arm leaves its photo: from behind the edge where the real arm crosses it, in the real arm's direction, then
    // a smooth bend (never tighter than about an arm's width) towards where it is going. "up" arms climb the gap between the photos.
    function lead(c, k, up, toward, ex) {
      const a = c.o[k], T = a.T, src = ex || a, v = src.v, nrm = src.e === 'b' ? [0, 1] : v, P = add(src.X, v[0] * 0.6 * T, v[1] * 0.6 * T);
      const pts = [add(src.X, -nrm[0] * 0.6 * T, -nrm[1] * 0.6 * T), src.X, P];
      const goal = up ? [a.corner[0] + a.d * 0.95 * T, Math.min(a.corner[1], a.X[1]) - 1.6 * T] : toward;
      if (!goal) return pts;
      if (up && src.e === 'b' && a.d * (a.corner[0] - src.X[0]) > 1.8 * T) {  // far from the inner corner: along under the photo, then round the corner (never through it)
        const r = 0.95 * T, C = a.corner, way = lead(c, k, false, [C[0] - a.d * 0.4 * T, C[1] + r], ex);
        for (const th of [PI / 2, PI / 3, PI / 6, 0]) way.push([C[0] + a.d * r * Math.cos(th), C[1] + r * Math.sin(th)]);
        way.push(goal); return way;
      }
      const th0 = Math.atan2(v[1], v[0]);
      let dA = Math.atan2(goal[1] - P[1], goal[0] - P[0]) - th0;
      dA = Math.atan2(Math.sin(dA), Math.cos(dA));
      if (up && Math.cos(th0 + dA / 2) * a.d < 0) dA -= Math.sign(dA) * TAU;  // round the inner corner, not the outer one
      const sg = Math.sign(dA) || 1, R = T * (0.8 + 0.55 * Math.abs(dA) / PI), C = [P[0] - sg * R * Math.sin(th0), P[1] + sg * R * Math.cos(th0)];
      const n = Math.ceil(Math.abs(dA) / 0.3);
      for (let i = 1; i <= n; i++) { const th = th0 + (dA * i) / n; pts.push([C[0] + sg * R * Math.sin(th), C[1] - sg * R * Math.cos(th)]); }
      if (up) pts.push(goal);
      return pts;
    }
    // keep a point out of the photos (with room for the arm) and on the stage
    function clear(c, p, m = 0.8, own) {  // own: mind only that photo (an arm that reaches into the other one)
      let [x, y] = p;
      const e = m * c.T + c.lw;
      for (const b of own === undefined ? c.box : [c.box[own]]) {
        if (x > b[0] - e && x < b[2] + e && y > b[1] - e && y < b[3] + e) {
          const dl = x - b[0] + e, dr = b[2] + e - x, dt = y - b[1] + e, db = b[3] + e - y, mn = Math.min(dl, dr, dt, db);
          if (mn === dl) x = b[0] - e; else if (mn === dr) x = b[2] + e; else if (mn === dt) y = b[1] - e; else y = b[3] + e;
        }
      }
      const g = 0.8 * c.T;
      return [Math.min(lay.vw - g, Math.max(g, x)), Math.min(lay.vh - g, Math.max(g, y))];
    }
    // n bends between A and B, each pushed sideways by up to amp arm widths (r: random numbers), kept out of the photos
    function wander(c, A, B, r, amp, n = 1) {
      const L = dist(A, B) || 1, nx = -(B[1] - A[1]) / L, ny = (B[0] - A[0]) / L, out = [];
      for (let i = 1; i <= n; i++) {
        const P = lerp(A, B, i / (n + 1)), o = (r[i - 1] - 0.5) * 2 * amp * c.T;
        out.push(clear(c, [P[0] + nx * o, P[1] + ny * o]));
      }
      return out;
    }

    // a smooth sweep from A (heading dA) to B (arriving with heading dB): a cubic curve, handles k0 and k1 of the distance,
    // bowed sideways by bow arm widths in the middle, kept out of the photos
    function swoop(c, A, dA, B, dB, k0 = 0.4, k1 = 0.4, bow = 0, sag = 0, o = {}) {  // o.wav, o.wn: a wavy line (arm widths, half waves)
      const D = dist(A, B) || 1, hl = (k) => Math.min(3.5 * c.T, Math.max((o.minH || 0.9) * c.T, k * D));  // (o.minH: a roomier bend, for an arm that turns right round)
      const C1 = add(A, dA[0] * hl(k0), dA[1] * hl(k0)), C2 = add(B, -dB[0] * hl(k1), -dB[1] * hl(k1));
      const n = Math.max(12, Math.ceil(D / (0.25 * c.T))), nx = -(B[1] - A[1]) / D, ny = (B[0] - A[0]) / D, out = [];  // (finely: the line must not shift when the number of points changes as the arm moves)
      for (let i = 1; i < n; i++) {
        const u = i / n, v = 1 - u, e = Math.sin(PI * u) ** 2, b = bow * c.T * e + (o.wav ? Math.sign(o.wav) * Math.min(Math.abs(o.wav) * c.T, 0.07 * D) * Math.sin(PI * (o.wn || 2) * u) * Math.min(1, 4 * u, 4 * v) : 0);
        const x = v * v * v * A[0] + 3 * v * v * u * C1[0] + 3 * v * u * u * C2[0] + u * u * u * B[0];
        const y = v * v * v * A[1] + 3 * v * v * u * C1[1] + 3 * v * u * u * C2[1] + u * u * u * B[1];
        out.push(clear(c, [x + nx * b, y + ny * b + sag * c.T * e], 0.7, o.own));
      }
      out.push(B);
      return out;
    }
    // Arms that reach up or across: out where the real arm leaves the photo, round under its inner corner (or straight
    // out of its side, if that is where the real arm leaves) and a little way up the gap between the photos, heading up
    const UP = [0, -1];
    // r: a random number; loop: with a loop-de-loop under the photo on the way, if there is room (the result's cuts say where it crosses itself)
    function rise(c, k, r = 0.5, loop = false) {
      const a = c.o[k], T = a.T, side = a.e !== 'b', off = Math.min(1.3 * T, 0.2 * c.gap);
      const L = lead(c, k, false, undefined, side ? { X: a.X, v: [a.d * 0.99, 0.14], e: 'i' } : undefined), P = L[L.length - 1];
      const top = (from) => [a.d * Math.max(a.d * a.corner[0] + off, a.d * from[0] + 1.0 * T), Math.min(a.corner[1], P[1]) - (side ? 1.0 : 0.4) * T];
      let out = null;
      if (loop && !side) {
        const th = Math.max(PI / 2 - 0.45, Math.min(PI / 2 + 0.45, Math.atan2(a.v[1], a.v[0]))), rr = (1.0 + 0.35 * r) * T, far = 1.2 * T + 0.45 * rr;
        const X = [P[0] + Math.cos(th) * far, P[1] + Math.sin(th) * far], O = loopAt(X, th, a.d, rr), mg = rr + 0.8 * T;
        if (O.C[0] - mg > 0 && O.C[0] + mg < lay.vw && O.C[1] + mg < lay.vh && O.C[1] - rr > c.bot + 0.4 * T) {
          const back = add(X, -Math.cos(th) * 1.1 * T, -Math.sin(th) * 1.1 * T), X2 = add(X, O.out[0] * 1.2 * T, O.out[1] * 1.2 * T), Q = top(X2);
          Q[0] = a.d * Math.max(a.d * Q[0], a.d * X2[0] + 1.5 * T);
          out = [...L, ...swoop(c, P, a.v, back, [Math.cos(th), Math.sin(th)], 0.4, 0.35).slice(0, -1), back, ...O.pts, X2, ...swoop(c, X2, O.out, Q, UP, 0.55, 0.5)];
          out.cuts = [O.far];
        }
      }
      if (!out) { out = [...L, ...swoop(c, P, side ? [a.d, 0] : a.v, top(P), UP, 0.5, 0.5)]; out.cuts = []; }
      return out;
    }
    // An arm that hangs down out of its photo and comes to a hand under the photos (wrist W, the hand pointing along D).
    // So that the arm never runs into its own hand: it goes straight into the wrist for a good stretch, and before that
    // it comes round in one wide arc on the outer side, started well clear of the hand, heading down. From the photo to
    // the top of that arc it is a plain sweep, or (o.loop) a loop-de-loop if there is room away from the hand.
    // o.ref: [W, D] where the hand rests, so the loop stays put while the hand moves; o.hand: the middle of the hands.
    // Our hands can also meet ABOVE the photos (c.up: the photos then sit low). The arm climbs the gap beside its photo, or
    // goes right round the photo: under it, up its outer side and over its top. Corners are rounded in even curves.
    function climb(c, k, W, D, o = {}) {
      const a = c.o[k], T = c.T, b = c.box[k], xi = a.d > 0 ? b[2] : b[0], xo = a.d > 0 ? b[0] : b[2], yt = b[1], yb = b[3], m = 1.3 * T;
      const A1 = add(W, -D[0] * 1.3 * T, -D[1] * 1.3 * T), own = { own: k };
      const piv = (K, f0, f1, sg) => { const out = []; for (let i = 0; i <= 4; i++) { const th = PI / 2 + sg * (f0 + ((f1 - f0) * i) / 4); out.push([K[0] + m * Math.cos(th), K[1] + m * Math.sin(th)]); } return out; };
      const room = (a.d > 0 ? xo : lay.vw - xo) > m + 0.75 * T && lay.vh - yb > 0.9 * T;
      const round = window.__route ? window.__route === 'round' : room && (o.r1 ?? 0.5) < 0.6;
      let pts; const cuts = [];
      if (round) {
        const L = lead(c, k, false), e = L[L.length - 1], way = [];
        if (a.e !== 'b') {  // out of the photo's side: first down and round its inner bottom corner
          if (e[1] < yb - 0.5 * T) way.push([xi + a.d * m, Math.max(e[1] + 0.9 * T, yb - 0.25 * T)]);
          way.push(...piv([xi, yb], PI / 2, 0, -a.d).filter((p) => p[1] > e[1] + 0.5 * T));
        }
        way.push(...piv([xo, yb], 0, PI / 2, a.d), ...piv([xo, yt], PI / 2, PI, a.d));
        const E = [xi - a.d * 0.3 * T, yt - m], run = Math.abs(xi - xo) - 1.2 * T, n = run > 8 * T && (o.r2 ?? 0.5) < 0.5 ? 2 : run > 4 * T ? 1 : 0, top = [];
        if (n && yt - m - 3.6 * T > 0.4 * T) {  // curls along the top of the photo
          const len = n * 2 * T + (n - 1) * 2.2 * T, cu = curl([xo + a.d * (0.6 * T + (run - len) * (0.25 + 0.5 * (o.r1 ?? 0.5))), yt - m], a.d > 0 ? 0 : PI, -a.d, n, T, 1.2 + 0.3 * (((o.r2 ?? 0.5) * 5.1) % 1));
          top.push(...cu.pts); cuts.push(...cu.fars);
        }
        pts = [...L, ...way.map((p) => clear(c, p, 0.7, k)), ...top, E, ...swoop(c, E, [a.d, 0], A1, D, 0.45, 0.45, 0, 0, own)];
      } else {
        const L = lead(c, k, true), g = L[L.length - 1], G2 = [a.topIn[0] + a.d * 1.0 * T, Math.min(g[1] - 0.5 * T, yt + 0.6 * T)];
        const g0 = lay.vh - 0.8 * T; for (const p of L) if (p[1] > g0) p[1] = g0;  // (stay on the stage under the photo)
        // curls up the gap (wide screens): one of us two low down, the other one higher up, so that they stay apart
        const run = g[1] - G2[1], big = Math.floor(c.o[0].X[0]) % 2 === k, n = c.tall ? 0 : big && run > 9 * T ? 2 : run > 5 * T ? 1 : 0;
        if (n) {
          const len = n * 2 * T + (n - 1) * 2.2 * T, y0 = g[1] - (big ? 0.06 : 0.94) * (run - len), cu = curl([G2[0], y0], -PI / 2, a.d, n, T, 1.2 + 0.3 * (((o.r2 ?? 0.5) * 5.1) % 1));
          cuts.push(...cu.fars);
          pts = [...L, [G2[0], Math.min(g[1], y0 + 0.8 * T)], ...cu.pts, [G2[0], Math.max(G2[1], cu.end[1] - 0.8 * T)], ...swoop(c, G2, [0, -1], A1, D, 0.45, 0.45, 0, 0, own)];
        } else pts = [...L, ...swoop(c, g, [0, -1], G2, [0, -1], 0.3, 0.3, 0, 0, own), ...swoop(c, G2, [0, -1], A1, D, 0.45, 0.45, 0, 0, own)];
      }
      pts.push(W); pts.cuts = cuts;
      return pts;
    }
    function hang(c, k, W, D, o = {}) {
      if (c.up) return climb(c, k, W, D, o);
      const a = c.o[k], T = c.T, L = lead(c, k, false), e = L[L.length - 1], sgn = -a.d;
      const arcTo = (W, D) => {
        const th1 = Math.atan2(D[1], D[0]);
        let dl = th1 - PI / 2; while (sgn * dl <= 0.05) dl += sgn * TAU; while (sgn * dl > TAU) dl -= sgn * TAU;
        // (right round, for a hand that points up: a wider arc, so that the hand has room beside the arm coming down)
        // (the arc's size changes smoothly with how far round it has to go, so nothing jumps while a hand turns)
        const U = c01((Math.abs(dl) - 1.8) / 0.6), Us = U * U * (3 - 2 * U), R = (1.5 + ((o.R || 2.0) - 1.5) * Us) * T, S = (1.8 + ((o.S || 1.3) - 1.8) * Us) * T, A1 = add(W, -D[0] * S, -D[1] * S);
        const C = [A1[0] - R * sgn * Math.sin(th1), A1[1] + R * sgn * Math.cos(th1)], n = Math.max(3, Math.ceil(Math.abs(dl) / 0.22)), out = [];
        for (let i = 0; i <= n; i++) { const th = PI / 2 + (dl * i) / n; out.push([C[0] + R * sgn * Math.sin(th), C[1] - R * sgn * Math.cos(th)]); }
        return out;
      };
      const arc = arcTo(W, D), P1 = arc[0], P1r = o.ref ? arcTo(...o.ref)[0] : P1, DN = [0, 1], r1 = o.r1 ?? 0.5, r2 = o.r2 ?? 0.5;
      // how near a path's middle line comes to a hand (wrist Wh, pointing along Dh), in arm widths
      const near = (pts, Wh, Dh) => { const dx = Dh[0] * 2.9 * T, dy = Dh[1] * 2.9 * T; let m = 99;
        for (const p of even(spline(pts), 4)) { const u = c01(((p[0] - Wh[0]) * dx + (p[1] - Wh[1]) * dy) / (dx * dx + dy * dy)); m = Math.min(m, dist(p, [Wh[0] + dx * u, Wh[1] + dy * u]) / T); }
        return m; };
      let pre = null, cuts = [];
      if (o.loop) {
        const sg = Math.sign(P1r[0] - e[0]) || a.d, r = (1.1 + 0.35 * r1) * T, far = 1.1 * T + 0.45 * r + 0.4 * T * r2;
        let t0 = Math.atan2(P1r[1] - e[1] - far, P1r[0] - e[0]); if (t0 < -PI / 2) t0 += 2 * PI;
        const th = Math.max(0.35, Math.min(PI - 0.35, t0 + (sg * PI) / 2)), X = [e[0] + Math.cos(th) * far, e[1] + Math.sin(th) * far], O = loopAt(X, th, sg, r), mg = r + 0.8 * T;
        if (O.C[0] - mg > 0 && O.C[0] + mg < lay.vw && O.C[1] + mg < lay.vh && O.C[1] - r > c.bot + 0.5 * T && dist(X, P1r) > 2.5 * T) {
          const back = add(X, -Math.cos(th) * 1.1 * T, -Math.sin(th) * 1.1 * T), head = [...L, ...swoop(c, e, a.v, back, [Math.cos(th), Math.sin(th)], 0.4, 0.35).slice(0, -1), back, ...O.pts];
          // only a loop that stays well clear of the hand, wherever the hand goes in this gesture (o.roam: how far it moves)
          const [Wr, Dr] = o.ref || [W, D];
          if (near([...head, ...swoop(c, X, O.out, P1r, DN, 0.4, 0.4).slice(1)], Wr, Dr) > 2.1 + (o.roam || 0)) { pre = [...head, ...swoop(c, X, O.out, P1, DN, 0.4, 0.4).slice(1)]; cuts = [O.far]; }
        }
      }
      // A curl on the way down, on the side away from the hand, where there is room under the photo
      let cu = null;
      if (!pre && r2 < 0.8) {
        // (whether there is one is settled by where the hand is in the gesture's pose, P1r, so it never comes and goes while the hand moves)
        const rr = 1.15 + 0.5 * r1, roomR = P1r[1] - (4 / 3) * rr * T - 0.9 * T - (c.bot + 2.2 * T), room = P1[1] - (4 / 3) * rr * T - 0.9 * T - (c.bot + 2.2 * T);  // (a bigger or smaller one, higher or lower)
        const X = [P1[0], P1[1] - (4 / 3) * rr * T - 0.9 * T - Math.max(0, room) * ((r2 * 7.3) % 1) * 0.8], farR = P1r[0] + sgn * (2 * rr + 0.6) * T;
        if (roomR > 0 && farR > 0.8 * T && farR < lay.vw - 0.8 * T) cu = curl(X, PI / 2, a.d, 1, T, rr);
      }
      const Pt = cu ? cu.pts[0] : P1;
      if (!pre) {
        // If the arm leaves its photo further in than the line it comes down on (the photos are close together, or it
        // leaves through the photo's side), it first goes out to that line, above the top of the hand, then down.
        const top = Math.min(W[1], W[1] + D[1] * 3.0 * T), inward = (e[0] - P1r[0]) * sgn < -0.8 * T;  // (settled in the pose, like the curl)
        if (inward && a.e !== 'b') {
          // out of the photo's side: down beside the photo, round its bottom corner in one even curve, then down again
          const K = a.corner, ro = 1.45 * T, mid = [];
          if (e[1] < K[1] - 0.5 * T) mid.push([K[0] + a.d * ro, Math.max(e[1] + 0.9 * T, K[1] - 0.25 * T)]);
          for (let i = 1; i <= 5; i++) { const th = (PI / 2) * (i / 5); if (K[1] + ro * Math.sin(th) > e[1] + 0.5 * T) mid.push([K[0] + a.d * ro * Math.cos(th), K[1] + ro * Math.sin(th)]); }
          const Q = mid[mid.length - 1];
          pre = [...L, ...mid, ...swoop(c, Q, [-a.d, 0], Pt, DN, 0.6, 0.3)];
        } else if (inward) {
          const V = [Pt[0], Math.min(Pt[1] - 1.2 * T, Math.max(e[1] + 1.6 * T, top - 1.5 * T))];
          pre = [...L, ...swoop(c, e, a.v, V, DN, 0.5, 0.5), ...swoop(c, V, DN, Pt, DN, 0.4, 0.4).slice(0)];
        } else pre = [...L, ...swoop(c, e, a.v, Pt, DN, 0.4, 0.4, 0, 0, dist(e, P1r) > 5 * T ? { wav: (r1 < 0.5 ? -1 : 1) * (0.4 + 0.4 * r2), wn: 2 } : {})];
      }
      if (cu) { pre = [...pre, ...cu.pts.slice(1), P1]; cuts = [...cuts, ...cu.fars]; }
      if (window.__chk) window.__chk(near(pre, W, D));  // (test hook)
      const out = [...pre, ...arc.slice(1), W]; out.cuts = cuts;
      return out;
    }
    // which of the two arms make a loop on the way (at least one of them)
    const loops = (r) => (r < 0.4 ? [1, 1] : r < 0.7 ? [1, 0] : [0, 1]);
    // Something held up in a fist under the photos, one each (a sparkler, a glass). half: how far each fist is from the
    // middle; lean(k): how far it leans towards the other one; lift(k): how far it is raised (arm widths).
    // -> for each arm: where the fist holds it (S), how it is turned (rot), and the arm
    function heldUp(c, t, q, F, half, lean, lift) {
      const T = c.T, lp = loops(q[2]);
      return c.o.map((a) => {
        const base = a.d > 0 ? 0 : PI, rot = a.d * lean(a.k), ang = base + rot, mir = a.d < 0, S = [F[0] - a.d * half * T, F[1] - lift(a.k) * T];
        const sO = hOff(AT.stem, ang, mir, T), W = add(S, -sO[0], -sO[1]), a0 = base + a.d * 0.2, s0 = hOff(AT.stem, a0, mir, T);
        const H = hang(c, a.k, W, [Math.cos(ang), Math.sin(ang)], { r1: q[6 + a.k], r2: q[4 + a.k], loop: lp[a.k], ref: [[F[0] - a.d * half * T - s0[0], F[1] - s0[1]], [Math.cos(a0), Math.sin(a0)]], roam: 1.4 });
        return { S, rot, arm: { k: a.k, g: grow(t, a.k * 0.15, 1.5), hand: POSE.fist, ang, mir, hs: T / a.T, cuts: H.cuts, soft: 0.35, pts: H } };
      });
    }
    // what is held: drawn in arm widths from the fist (0 0), up being -y, turned by rot and popped on by k. body(w): w = the line width
    const prop = (c, S, rot, k, body) => (k < 0.12 ? '' : `<g opacity="${c01((k - 0.12) / 0.4).toFixed(2)}" transform="translate(${f1(S[0])} ${f1(S[1])}) rotate(${f1((rot * 180) / PI)}) scale(${(c.T * k).toFixed(3)})">${body(c.lw / (c.T * k))}</g>`);
    // a sparkler's sparks: short lines that flicker a few times a second, and little stars thrown out and falling
    const hsh = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
    function sparks(c, p, t, sd, amp) {
      if (amp <= 0.02) return '';
      const T = c.T, st = Math.floor(t * 10); let s = '';
      for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + (hsh(st * 9 + i + sd) - 0.5) * 0.6, r0 = T * 0.3, r1 = r0 + T * (0.3 + 0.75 * hsh(st * 17 + i * 3 + sd)) * amp;
        s += line(pl([add(p, Math.cos(a) * r0, Math.sin(a) * r0), add(p, Math.cos(a) * r1, Math.sin(a) * r1)]), c.lw * 1.15, fxc(i + sd)); }
      for (let i = 0; i < 4; i++) { const ph = t * 0.8 + i / 4 + sd * 0.37, u = ph % 1, a = -PI / 2 + (hsh(Math.floor(ph) * 5 + i + sd) - 0.5) * 3.4, r = T * (0.9 + 1.0 * u), z = T * 0.2 * amp * Math.sin(PI * u);
        if (z > 0.03 * T) s += star([p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r + 0.5 * T * u * u], z, c.lw, fxc(Math.floor(ph) * 3 + i + sd)); }
      return s;
    }
    const dirOf = (L) => { const a = L[L.length - 2], b = L[L.length - 1], d = dist(a, b) || 1; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; };
    // A loop: in through X heading th, round a circle of radius r (turning s: 1 clockwise, -1 the other way) and back
    // through X at a right angle to the way in, so it crosses itself cleanly; out heading th - s*90deg.
    // Curls: n loops in a row on a straight run that starts at X and heads along th; s: the side they are on. The arm
    // crosses itself once in each (fars: where to cut it, so that the crossing is drawn as over and under).
    function curl(X, th, s, n, T, rr = 1.5) {  // rr: the loops' radius, in arm widths
      const r = rr * T, p = (4 / 3) * r, gp = 2.2 * T, u = [Math.cos(th), Math.sin(th)], nr = s > 0 ? [-u[1], u[0]] : [u[1], -u[0]], pts = [], fars = [];
      let base = 0;
      for (let k = 0; k < n; k++, base += p + gp) for (let i = 0; i <= 20; i++) {
        const f = (TAU * i) / 20, al = base + (p * i) / 20 + r * Math.sin(f), la = r * (1 - Math.cos(f)), P = [X[0] + u[0] * al + nr[0] * la, X[1] + u[1] * al + nr[1] * la];
        pts.push(P); if (i === 10) fars.push(P);
      }
      return { pts, fars, end: pts[pts.length - 1], len: n * p + (n - 1) * gp };
    }
    function loopAt(X, th, s, r) {
      const u = [Math.cos(th), Math.sin(th)], nr = s > 0 ? [-u[1], u[0]] : [u[1], -u[0]];
      const C = [X[0] + r * (u[0] + nr[0]), X[1] + r * (u[1] + nr[1])], f0 = Math.atan2(X[1] + r * u[1] - C[1], X[0] + r * u[0] - C[0]), out = [];
      for (let i = 0; i <= 24; i++) { const f = f0 + (s * 1.5 * PI * i) / 24; out.push([C[0] + r * Math.cos(f), C[1] + r * Math.sin(f)]); }
      const to = th - (s * PI) / 2;
      return { pts: [X, ...out, X], far: out[12], out: [Math.cos(to), Math.sin(to)], C };
    }
    // centripetal Catmull-Rom through the points, then even steps along it
    function spline(Q) {
      const out = [Q[0]], mix = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
      const ext = (a, b) => [2 * a[0] - b[0], 2 * a[1] - b[1]];
      for (let i = 0; i < Q.length - 1; i++) {
        const p0 = Q[i - 1] || ext(Q[i], Q[i + 1]), p1 = Q[i], p2 = Q[i + 1], p3 = Q[i + 2] || ext(Q[i + 1], Q[i]);
        const d = (a, b) => Math.max(1e-3, dist(a, b) ** 0.5);
        const t1 = d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3);
        const n = Math.max(2, Math.ceil(dist(p1, p2) / 6));
        for (let j = 1; j <= n; j++) {
          const t = t1 + ((t2 - t1) * j) / n;
          const A1 = mix(p0, p1, t / t1), A2 = mix(p1, p2, (t - t1) / (t2 - t1)), A3 = mix(p2, p3, (t - t2) / (t3 - t2));
          const B1 = mix(A1, A2, t / t2), B2 = mix(A2, A3, (t - t1) / (t3 - t1));
          out.push(mix(B1, B2, (t - t1) / (t2 - t1)));
        }
      }
      return out;
    }
    // smooth away kinks and bumps smaller than about an arm's width (sg); the first k0 and the last k1 of the arm stay put
    function soften(R, sg, k0, k1) {
      const n = R.length; if (n < 8) return R;
      const s = [0]; for (let i = 1; i < n; i++) s.push(s[i - 1] + dist(R[i - 1], R[i]));
      const L = s[n - 1], w = Math.ceil((2.5 * sg) / 3) + 1, out = [];
      for (let i = 0; i < n; i++) {
        const b = c01(Math.min(s[i] / k0, (L - s[i]) / k1)), e = b * b * (3 - 2 * b);
        if (e <= 0) { out.push(R[i]); continue; }
        let x = 0, y = 0, W = 0;
        for (let j = Math.max(0, i - w); j <= Math.min(n - 1, i + w); j++) { const g = Math.exp(-0.5 * ((s[j] - s[i]) / sg) ** 2); x += g * R[j][0]; y += g * R[j][1]; W += g; }
        out.push([R[i][0] + (x / W - R[i][0]) * e, R[i][1] + (y / W - R[i][1]) * e]);
      }
      return out;
    }
    function even(Q, step) {
      const out = [Q[0]]; let acc = 0;
      for (let i = 1; i < Q.length; i++) {
        let a = Q[i - 1], L = dist(a, Q[i]);
        while (acc + L >= step) { const u = (step - acc) / L; a = lerp(a, Q[i], u); out.push(a); L = dist(a, Q[i]); acc = 0; }
        acc += L;
      }
      if (dist(out[out.length - 1], Q[Q.length - 1]) > step * 0.3) out.push(Q[Q.length - 1]);
      return out;
    }

    // ink: every shape has a black outline; arms and hands take this scene's colours (armHue), the little things fixed ones
    const ST = (lw, fill = '#fff') => `fill="${fill}" stroke="#111" stroke-width="${lw}" stroke-linejoin="round"`;
    const line = (d, lw, col = '#111') => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${f1(lw)}" stroke-linecap="round" stroke-linejoin="round"/>`;

    // Hands: one cartoon hand for every gesture, put together from a few round shapes: a palm, four fingers and a thumb,
    // each finger a fat line with round ends. They are outlined together, so the hand has one outline and a short line
    // between neighbouring fingers. A pose says how far each finger shows and which way it points, so a hand goes smoothly
    // from one pose to another (into a fist the fingers fold away to knuckles). Units: arm widths; the wrist at 0, x
    // towards the fingers, the thumb on the -y side.
    const PALM = [[-0.2, 0], [0, -0.44], [0.5, -0.74], [1, -0.88], [1.36, -0.82], [1.48, -0.44], [1.52, 0.02], [1.45, 0.47], [1.28, 0.8], [0.9, 0.82], [0.42, 0.66], [0, 0.44]];
    const KN = [[1.3, -0.65], [1.41, -0.22], [1.39, 0.22], [1.26, 0.63]], FW = 0.47, TW = 0.5;  // knuckles; finger and thumb widths
    const n3 = (v) => (Math.round(v * 1000) / 1000).toString();
    const PALM_D = (() => {  // a smooth closed curve through the palm's points
      const n = PALM.length; let d = `M${PALM[0][0]} ${PALM[0][1]}`;
      for (let i = 0; i < n; i++) {
        const a = PALM[(i + n - 1) % n], b = PALM[i], e = PALM[(i + 1) % n], g = PALM[(i + 2) % n];
        d += `C${n3(b[0] + (e[0] - a[0]) / 6)} ${n3(b[1] + (e[1] - a[1]) / 6)} ${n3(e[0] - (g[0] - b[0]) / 6)} ${n3(e[1] - (g[1] - b[1]) / 6)} ${e[0]} ${e[1]}`;
      }
      return d + 'Z';
    })();
    const palmPath = (sy) => { const P = PALM.map(([x, y]) => [x, y * sy]), n = P.length; let d = `M${P[0][0]} ${n3(P[0][1])}`;
      for (let i = 0; i < n; i++) { const a = P[(i + n - 1) % n], b = P[i], e = P[(i + 1) % n], g = P[(i + 2) % n];
        d += `C${n3(b[0] + (e[0] - a[0]) / 6)} ${n3(b[1] + (e[1] - a[1]) / 6)} ${n3(e[0] - (g[0] - b[0]) / 6)} ${n3(e[1] - (g[1] - b[1]) / 6)} ${e[0]} ${n3(e[1])}`; }
      return d + 'Z'; };
    const PALM_SIDE = palmPath(0.5), SIDE_AT = [1.7, 0.49];  // (SIDE_AT: on the palm's edge of a hand turned side-on, where two of them meet)
    const SIDE_POSE = { f: [[1.2, -0.06], [1.36, -0.02], [1.26, 0.02], [1.0, 0.06]], th: [0.95, -1.0, 0.5, -0.5] };
    // f: [length, angle] of the index, middle, ring and little finger; th: the thumb's length, angle and where it starts
    const POSE = {
      open: { f: [[1.12, -0.14], [1.26, -0.03], [1.15, 0.08], [0.9, 0.2]], th: [0.95, -0.85, 0.55, -0.56] },
      flat: { f: [[1.25, 0.05], [1.42, 0.01], [1.3, -0.03], [1.02, -0.07]], th: [0.7, -0.16, 0.66, -0.62] },
      fist: { f: [[0.14, 0], [0.17, 0], [0.15, 0], [0.1, 0]], th: [0.4, -0.12, 0.82, -0.7] },
      point: { f: [[1.32, 0.03], [0.17, 0], [0.15, 0], [0.1, 0]], th: [0.4, -0.12, 0.82, -0.7] },
      splay: { f: [[1.12, -0.4], [1.26, -0.12], [1.15, 0.14], [0.9, 0.42]], th: [0.95, -1.15, 0.55, -0.56] },  // fingers spread wide
      // half a heart: the fingers curl over towards the thumb's side and down, the thumb points back and across to the heart's point
      heart: { f: [[1.5, -0.2, -2.0], [1.6, -0.12, -1.95], [1.4, -0.05, -1.9], [1.1, 0.02, -1.85]], th: [1.45, -2.05, 0.5, -0.6] },
      tuck: { f: [[-0.25, 0], [-0.25, 0], [-0.25, 0], [-0.25, 0]], th: [0.3, -0.1, 0.7, -0.5] },  // all folded away
    };
    const mixP = (A, B, u) => (u <= 0 ? A : u >= 1 ? B : { f: A.f.map((x, i) => [x[0] + (B.f[i][0] - x[0]) * u, x[1] + (B.f[i][1] - x[1]) * u, (x[2] || 0) + ((B.f[i][2] || 0) - (x[2] || 0)) * u]), th: A.th.map((x, i) => x + (B.th[i] - x) * u) });
    // where the other one's fingers come round the edge of the hand that is held (x along that edge)
    const WRAP = [0.36, 0.7, 1.03, 1.33];
    // a hand at wrist p pointing along ang (mir: turned over). b goes under the arm's white, w and over on top of it
    function hand(ps, p, ang, mir, T, opt = {}) {
      const s = T * (opt.scale ?? 1), cs = Math.cos(ang) * s, sn = Math.sin(ang) * s, mm = mir ? -1 : 1, L = lay.lw / s;
      const G = (x) => (x ? `<g transform="matrix(${n3(cs)} ${n3(sn)} ${n3(-mm * sn)} ${n3(mm * cs)} ${f1(p[0])} ${f1(p[1])})">${x}</g>` : '');
      const K = (d, w) => `<path d="${d}" fill="none" stroke="#111" stroke-width="${n3(w + 2 * L)}" stroke-linecap="round" stroke-linejoin="round"/>`;
      const Wh = (d, w, col = opt.fill || '#fff') => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${n3(w)}" stroke-linecap="round" stroke-linejoin="round"/>`;
      let b = '', w = '', over = '';
      // turned side-on (a high five): the same hand, narrow, its fingers one behind the other, the thumb out at the back
      const side = opt.view === 'side', sy = side ? 0.5 : 1, fw = FW * (side ? 0.74 : 1), tw = TW * (side ? 0.8 : 1), pd = side ? PALM_SIDE : PALM_D;
      const seg = (o, len, a) => `M${n3(o[0])} ${n3(o[1])}L${n3(o[0] + len * Math.cos(a))} ${n3(o[1] + len * Math.sin(a))}`;
      b += `<path d="${pd}" fill="#111" stroke="#111" stroke-width="${n3(2 * L)}" stroke-linejoin="round"/>`;
      const td = seg([ps.th[2], ps.th[3] * sy], ps.th[0] * (side ? 0.8 : 1), ps.th[1]);
      b += K(td, tw) + Wh(td, tw);
      // (a finger with a bend is a curve: straight out of the knuckle, then round by that angle)
      const fing = (o, len, a, bend) => { if (!bend) return seg(o, len, a); const m = [o[0] + 0.55 * len * Math.cos(a), o[1] + 0.55 * len * Math.sin(a)];
        return `M${n3(o[0])} ${n3(o[1])}Q${n3(m[0])} ${n3(m[1])} ${n3(m[0] + 0.5 * len * Math.cos(a + bend))} ${n3(m[1] + 0.5 * len * Math.sin(a + bend))}`; };
      for (let i = 3; i >= 0; i--) { const d = fing([KN[i][0], KN[i][1] * sy], ps.f[i][0], ps.f[i][1] * sy, ps.f[i][2]); b += K(d, fw) + Wh(d, fw); }
      w = `<path d="${pd}" fill="${opt.fill || '#fff'}"/>`;
      if (opt.wrap > 0.04) {  // the other one's fingers, round the far edge of this hand
        for (const x of WRAP) { const y = (x < 0.9 ? 0.5 + 0.36 * x : 0.82) + 0.1, d = `M${n3(x + 0.04)} ${n3(y)}L${n3(x - 0.08 * opt.wrap)} ${n3(y - 0.64 * opt.wrap)}`; over += K(d, 0.4) + Wh(d, 0.4, opt.wrapFill); }
      }
      const [rl, ra, rb] = ps.f[2];
      if (side) { /* no ring: it is on the far side */ } else if (opt.view === 'palm') {  // the palm towards us (a wave, Ethan's hand when we hold hands): one short crease, and no ring (that shows on the back of the hand)
        if (ps.f[1][0] > 0.75) over += `<path d="M0.98 -0.5Q0.66 -0.3 0.5 0.06" fill="none" stroke="#111" stroke-width="${n3(0.8 * L)}" stroke-linecap="round"/>`;
      } else if (rl > 0.75 && !(Math.abs(rb || 0) > 0.25)) {  // a band round the ring finger, bowed a little like a ring seen on a finger; on Rafa's a small stone
        const u = [Math.cos(ra), Math.sin(ra)], o = [KN[2][0] + u[0] * 0.58, KN[2][1] + u[1] * 0.58], h = FW / 2 + 0.02;
        over += `<path d="M${n3(o[0] + u[1] * h)} ${n3(o[1] - u[0] * h)}Q${n3(o[0] - u[0] * 0.1)} ${n3(o[1] - u[1] * 0.1)} ${n3(o[0] - u[1] * h)} ${n3(o[1] + u[0] * h)}" fill="none" stroke="#111" stroke-width="${n3(1.2 * L)}"/>`;
        if (opt.gem) {
          const g = [o[0] - u[0] * 0.04, o[1] - u[1] * 0.04], a1 = 0.2, a2 = 0.15;
          over += `<path d="M${n3(g[0] + u[0] * a1)} ${n3(g[1] + u[1] * a1)}L${n3(g[0] - u[1] * a2)} ${n3(g[1] + u[0] * a2)}L${n3(g[0] - u[0] * a1)} ${n3(g[1] - u[1] * a1)}L${n3(g[0] + u[1] * a2)} ${n3(g[1] - u[0] * a2)}Z" fill="#fff" stroke="#111" stroke-width="${n3(0.75 * L)}" stroke-linejoin="round"/>`;
        }
      }
      return { b: G(b), w: G(w), over: G(over) };
    }
    // a point of a hand (in its own units) as seen from its wrist, on the stage
    const hOff = (q, ang, mir, s) => { const cs = Math.cos(ang), sn = Math.sin(ang), mm = mir ? -1 : 1; return [s * (q[0] * cs - mm * q[1] * sn), s * (q[0] * sn + mm * q[1] * cs)]; };
    const tipOf = (ps, i = 0) => [KN[i][0] + (ps.f[i][0] + FW / 2) * Math.cos(ps.f[i][1]), KN[i][1] + (ps.f[i][0] + FW / 2) * Math.sin(ps.f[i][1])];
    const AT = { stem: [1.05, 0.04], pad: [1.6, 0.82] };  // where a fist holds a stem; the underside of a flat hand
    const reachOf = (ps, ang, mir, s, v) => {  // how far a pose reaches from its wrist along v
      const pr = (q) => { const r = hOff(q, ang, mir, s); return r[0] * v[0] + r[1] * v[1]; };
      const ends = ps.f.map((f, i) => [KN[i][0] + f[0] * Math.cos(f[1]), KN[i][1] + f[0] * Math.sin(f[1])]);
      ends.push([ps.th[2] + ps.th[0] * Math.cos(ps.th[1]), ps.th[3] + ps.th[0] * Math.sin(ps.th[1])]);
      return Math.max(...PALM.map(pr), ...ends.map((q) => pr(q) + 0.25 * s));
    };

    // Holding hands, arms in a V: the hand in front shows its back, closed round the other one's hand; the other one's
    // fingers come round its far edge. M: the middle of the front hand; gk: whose hand is in front.
    function gripAt(c, M, gk, tilt) {
      const A = [PI / 2 - 0.66 + tilt, PI / 2 + 0.66 + tilt], D = A.map((a) => [Math.cos(a), Math.sin(a)]);
      const W = [0, 1].map((k) => { const r = (k === gk ? 0.95 : 0.85) * c.T; return [M[0] - D[k][0] * r, M[1] - D[k][1] * r]; });
      return { k: gk, A, D, W };
    }
    const gripIn = (c, gp, k, far = 1.5) => { const W = gp.W[k], d = gp.D[k], T = c.o[k].T;
      return [[W[0] - d[0] * far * T, W[1] - d[1] * far * T], [W[0] - d[0] * 0.5 * T, W[1] - d[1] * 0.5 * T], W]; };
    // an arm's hand while we hold hands: open on the way, then (u: 0 to 1) the front one closes and the other's fingers come round it
    const held = (c, gp, k, u) => ({ k, ang: gp.A[k], mir: k === 1, hs: (c.T / c.o[k].T) * (k === gp.k ? 1 : 1 - 0.3 * u), z: k === gp.k ? 10 : -10,
      hand: mixP(POSE.open, k === gp.k ? POSE.fist : POSE.tuck, u), wrap: k === gp.k ? u : 0,
      view: c.o[k].b.who === 'e' ? 'palm' : undefined });  // (we cannot both show the back of the hand: Ethan's palm faces us, so no ring on his)

    const heart = (p, s, rot, lw, col = HUE.pink) => `<path transform="translate(${f1(p[0])} ${f1(p[1])}) rotate(${f1(rot * 57.3)}) scale(${f1(s)})" ` +
      `d="M0 .42C-.72 -.05 -.55 -.88 0 -.4C.55 -.88 .72 -.05 0 .42Z" ${ST((lw / s).toFixed(3), col)}/>`;
    // (a little bigger, with a thinner line, so that the colour shows)
    const star = (p, s, lw, col = HUE.gold) => `<path transform="translate(${f1(p[0])} ${f1(p[1])}) scale(${f1(s * 1.2)})" ` +
      `d="M0 -1Q.2 -.2 1 0Q.2 .2 0 1Q-.2 .2 -1 0Q-.2 -.2 0 -1Z" ${ST(((lw * 0.6) / (s * 1.2)).toFixed(3), col)}/>`;
    function hearts(c, o, t, t0, every, n, k = 1) {  // little hearts floating up
      let s = '';
      for (let i = 0; i < n; i++) {
        const a = (t - t0 - i * every) / 1.3; if (a < 0 || a > 1.6) continue;
        const p = [o[0] + Math.sin(a * 2.6 + i * 1.7) * c.T * 0.45 + (i % 2 ? 1 : -1) * c.T * 0.35 * a, o[1] - c.T * (0.9 + 2.2 * a)];
        const sz = c.T * 0.55 * k * Math.min(1, a * 6) * (1 - Math.max(0, a - 1.15) / 0.45) * c01((p[1] + lay.top - 0.7 * c.T) / (1.5 * c.T));  // (and gone before the top of the stage: the words are above it)
        if (sz > 1) s += heart(p, sz, Math.sin(a * 3 + i) * 0.25, c.lw, HEARTS[(i + Math.round(t0 * 10)) % HEARTS.length]);
      }
      return s;
    }
    const rays = (c, o, a0, n, spread, r0, len) => {
      let s = '';
      for (let i = 0; i < n; i++) { const a = a0 + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0); s += line(pl([add(o, Math.cos(a) * r0, Math.sin(a) * r0), add(o, Math.cos(a) * (r0 + len), Math.sin(a) * (r0 + len))]), c.lw * 1.25, fxc(i + Math.round(a0 * 3))); }
      return s;
    };
    // A little bouquet: a daisy, a tulip and a round blossom, their stems tied with a bow. Drawn in arm widths, from O (where
    // the lower hand holds the stems, the stems going up from there), turned by rot. b(i): how far bloom i has popped open.
    function bouquet(c, O, rot, b = () => 1) {
      const T = c.T, lw = c.lw;
      // each part is drawn at its own size m; line widths are divided by it, so every line is as thick as the arms' outline
      const part = (x, y, m, r, k, fn, col = '#fff') => {
        if (k < 0.01) return '';
        const w = (f = 1) => ((lw * f) / (T * m)).toFixed(3), F = `fill="${col}" stroke="#111" stroke-linejoin="round" stroke-width="${w()}"`;
        const un = (L) => L.map((d) => d.replace('/>', ` fill="#111" stroke="#111" stroke-width="${w(2)}"/>`)).join('') + L.map((d) => d.replace('/>', ` fill="${col}"/>`)).join('');
        return `<g transform="translate(${x} ${y}) rotate(${r}) scale(${(m * k).toFixed(3)})">${fn(w, F, un)}</g>`;
      };
      const stem = (d) => `<path d="${d}" fill="none" stroke="#111" stroke-width="${((lw * 1.2) / T).toFixed(3)}" stroke-linecap="round"/>`;
      const TIE = -2.95, tops = [[-1.2, -4.75], [0, -5.6], [1.25, -4.95]];
      let g = '';
      for (const x of [-0.22, 0, 0.22]) g += stem(`M${x * 1.25} ${1.55 - x * 0.6}L${x * 0.35} ${TIE}`);  // the stems, cut at a slant
      for (const [x, y] of tops) g += stem(`M0 ${TIE}Q${x * 0.15} ${TIE - 1.1} ${x} ${y}`);
      const leaf = (w, F) => `<path d="M0 0Q.48 -.34 1 0Q.48 .34 0 0Z" ${F}/><path d="M.12 0L.72 0" fill="none" stroke="#111" stroke-width="${w(0.8)}" stroke-linecap="round"/>`;
      g += part(-0.12, TIE - 0.55, 0.95, -148, 1, leaf, HUE.green) + part(0.14, TIE - 0.8, 0.85, -36, 1, leaf, HUE.green);
      // the bow: two tails, two loops and the knot
      g += part(0, TIE, 0.85, 0, 1, (w, F) => `<path d="M0 0Q-.22 .45 -.42 .85L-.2 .78Q-.08 .45 .04 .02Z" ${F}/><path d="M0 0Q.2 .45 .36 .88L.56 .78Q.3 .45 .06 .02Z" ${F}/>` +
        `<path d="M0 0C-.3 -.55 -.98 -.5 -.9 -.06C-.84 .28 -.3 .2 0 0Z" ${F}/><path d="M0 0C.3 -.55 .98 -.5 .9 -.06C.84 .28 .3 .2 0 0Z" ${F}/><ellipse rx=".19" ry=".16" ${F}/>`, HUE.teal);
      // the tulip, the daisy, the blossom
      g += part(tops[0][0], tops[0][1], 0.85, -12, b(0), (w, F) => `<path d="M-.5 -.15C-.56 -.75 -.38 -1 -.33 -1.06L-.13 -.74L0 -1.14L.13 -.74L.33 -1.06C.38 -1 .56 -.75 .5 -.15C.44 .3 -.44 .3 -.5 -.15Z" ${F}/>` +
        `<path d="M-.13 -.74Q-.02 -.38 0 -.1M.13 -.74Q.04 -.4 .02 -.1" fill="none" stroke="#111" stroke-width="${w(0.8)}" stroke-linecap="round"/>`, HUE.pink);
      g += part(tops[1][0], tops[1][1], 0.95, 0, b(1), (w, F, un) => un(Array.from({ length: 8 }, (_, i) => `<ellipse transform="rotate(${i * 45 + 10})" cx=".56" rx=".44" ry=".24"/>`)) +
        `<circle r=".33" fill="${HUE.gold}" stroke="#111" stroke-width="${w()}"/>`);
      g += part(tops[2][0], tops[2][1], 0.8, 14, b(2), (w, F, un) => un(Array.from({ length: 5 }, (_, i) => `<circle cx="${(0.42 * Math.cos((i * TAU) / 5 - PI / 2)).toFixed(3)}" cy="${(0.42 * Math.sin((i * TAU) / 5 - PI / 2)).toFixed(3)}" r=".34"/>`)) +
        `<circle r=".2" fill="${HUE.gold}" stroke="#111" stroke-width="${w()}"/><circle r=".06" fill="#111"/>`, HUE.violet);
      return `<g transform="translate(${f1(O[0])} ${f1(O[1])}) rotate(${f1(rot * 57.296)}) scale(${f1(T)})">${g}</g>`;
    }
    const turn = (p, o, a) => { const cs = Math.cos(a), sn = Math.sin(a), x = p[0] - o[0], y = p[1] - o[1]; return [o[0] + x * cs - y * sn, o[1] + x * sn + y * cs]; };

    // The gestures. Each is a pure function of time t (seconds since the arms started), the scene's random numbers q and
    // m (1, going down to 0 as the arms go back in at the end).
    const swing = (t, t0) => (t > t0 ? Math.sin((t - t0) * 3.3) * Math.min(1, (t - t0) * 0.8) : 0);
    // the way into a hand at W pointing along ang: a point behind the wrist, so the arm goes in straight
    const into = (W, ang, T, k = 0.9) => [[W[0] - Math.cos(ang) * k * T, W[1] - Math.sin(ang) * k * T], W];
    const GEST = {
      hold: { dur: 5.4, pose: 3.6, f(c, t, q, m = 1) {  // out from under the photos to hold hands, and swing them
        const gk = c.o[0].b.who === 'r' ? 0 : 1 /* Rafa's hand (its back to us) is the one in front; Ethan's open palm is behind it */, sw = swing(t, 2.7), u = eio((t - 2.3) / 0.45) * c01((m - 0.88) / 0.12);
        const M = [c.gx + (q[1] - 0.5) * 0.2 * c.gap, c.bot + ((c.tall ? 7.4 : 5.6) + 0.5 * q[2]) * c.T + 0.3 * c.T * sw], gp = gripAt(c, M, gk, 0.08 * sw);
        return { fx: () => hearts(c, [c.gx, c.bot + 0.4 * c.T], t, 2.9, 1.0, 3),
          arms: c.o.map((a) => {
            const In = gripIn(c, gp, a.k, 2.0), L = lead(c, a.k, false), e = L[L.length - 1];
            return { ...held(c, gp, a.k, u), g: grow(t, a.k === gk ? 0.5 : 0, 1.8), wig: 0.06,
              pts: [...L, ...swoop(c, e, a.v, In[0], gp.D[a.k], 0.3 + 0.25 * q[4 + a.k], 0.35 + 0.2 * q[6 + a.k], 0, 0.6 + 0.8 * q[8 + a.k], { wav: (q[10 + a.k] < 0.5 ? -1 : 1) * (0.7 + 0.5 * q[12 + a.k]), wn: 3 }), ...In.slice(1)] };
          }) };
      } },
      loop: { dur: 5.8, pose: 3.9, f(c, t, q, m = 1) {  // the same, with a loop-de-loop on the way
        const gk = c.o[0].b.who === 'r' ? 0 : 1 /* Rafa's hand (its back to us) is the one in front; Ethan's open palm is behind it */, sw = swing(t, 3.0), u = eio((t - 2.6) / 0.45) * c01((m - 0.88) / 0.12);
        const M = [c.gx + (q[1] - 0.5) * 0.2 * c.gap, c.bot + ((c.tall ? 7.6 : 5.8) + 0.4 * q[2]) * c.T + 0.3 * c.T * sw], gp = gripAt(c, M, gk, 0.08 * sw);
        // a loop just under the photo: down into X, round on the side away from the hands, out towards them. X lies
        // straight on from where the arm leaves the photo, so the arm runs into the loop in one curve. No loop that
        // would leave the card.
        const mk = (gp) => c.o.map((a) => {
          const In = gripIn(c, gp, a.k, 1.8), L = lead(c, a.k, false), e = L[L.length - 1];
          const sg = Math.sign(In[0][0] - e[0]) || a.d, r = (1.15 + 0.3 * q[5 + a.k]) * c.T, s = sg, far = 1.1 * c.T + 0.45 * r + 0.4 * c.T * q[7 + a.k];
          let t0 = Math.atan2(In[0][1] - e[1] - far, In[0][0] - e[0]); if (t0 < -PI / 2) t0 += 2 * PI;  // (no wrap past left)
          const th = Math.max(0.35, Math.min(PI - 0.35, t0 + (s * PI) / 2));
          const X = [e[0] + Math.cos(th) * far, e[1] + Math.sin(th) * far], O = loopAt(X, th, s, r), mg = r + 0.8 * c.T;
          const fits = O.C[0] - mg > 0 && O.C[0] + mg < lay.vw && O.C[1] + mg < lay.vh && O.C[1] - r > c.bot + 0.5 * c.T;
          return { In, L, e, th, X, O, fits };
        });
        // (whether a loop fits is settled once, with the hands at rest: it must not come and go as they swing)
        const plan = mk(gp), rest = mk(gripAt(c, [M[0], M[1] - 0.3 * c.T * sw], gk, 0)); plan.forEach((P, k) => { P.fits = rest[k].fits; });
        let which = q[3] < 0.3 ? [1, 1] : q[3] < 0.65 ? [1, 0] : [0, 1];
        which = which.map((w, k) => w && plan[k].fits ? 1 : 0);
        if (!which[0] && !which[1]) which = plan.map((P) => (P.fits ? 1 : 0));
        return { fx: () => hearts(c, [c.gx, c.bot + 0.4 * c.T], t, 3.2, 1.0, 3),
          arms: c.o.map((a) => {
            const { In, L, e, th, X, O } = plan[a.k], pts = [...L];
            let cut = null;
            if (which[a.k]) {
              const back = add(X, -Math.cos(th) * 1.1 * c.T, -Math.sin(th) * 1.1 * c.T);
              pts.push(...swoop(c, e, a.v, back, [Math.cos(th), Math.sin(th)], 0.4, 0.35).slice(0, -1), back, ...O.pts,
                ...swoop(c, X, O.out, In[0], gp.D[a.k], 0.35, 0.4).slice(1));
              cut = O.far;
            } else pts.push(...swoop(c, e, a.v, In[0], gp.D[a.k], 0.3 + 0.25 * q[9 + a.k], 0.4, 0, 0.2 + 0.6 * q[11 + a.k]));
            pts.push(...In.slice(1));
            return { ...held(c, gp, a.k, u), g: grow(t, a.k === gk ? 0.5 : 0, 2.1), wig: 0.05, pts, cuts: cut ? [cut] : [], soft: 0.35 };
          }) };
      } },
      flower: { dur: 6.8, pose: 5.4, f(c, t, q) {  // one of us brings flowers, the other takes them and is very happy
        const X = q[0] < 0.5 ? 0 : 1, Y = 1 - X, ax = c.o[X], dX = ax.d, T = c.T;
        // where X holds, and Y above it: low enough that Y's arm comes in under its photo, not round its corner
        const sx = c.gx + (q[1] - 0.5) * 0.16 * c.gap, by = c.bot + ((c.tall ? 3.3 : 5.4) + 0.4 * q[2]) * T, GY = 2.15 * T;  // (on wide screens well under the photos: longer arms, with room for curls; on a phone the gap is too narrow for that)
        const tb = 1.45, took = 3.45, let_go = 3.6, lift = eio((t - 4.1) / 0.9);
        // before the hand-over it turns about X's hand, a little offering wiggle; after, about Y's hand, lifted and tipped to Y
        const offer = t > 1.8 && t < 3.25 ? 0.1 * Math.sin((t - 1.8) * 5.5) * Math.min(1, (t - 1.8) * 2, (3.25 - t) * 2.5) : 0;
        const OX = [sx, by], got = t >= took, rot = got ? dX * 0.22 * lift + 0.04 * Math.sin(t * 2.4) * lift : offer;
        const GYp = got ? [sx, Math.max(c.bot + 1.1 * T, by - GY - 1.1 * T * lift)] : turn([sx, by - GY], OX, rot), O = got ? turn([GYp[0], GYp[1] + GY], GYp, rot) : OX;
        const sc = pop((t - tb) / 0.45), bl = (i) => pop((t - tb - 0.15 - 0.12 * i) / 0.4);
        // both fists hold the stems: the fist pointing at the other one, the stems behind its fingers
        const angX = (dX > 0 ? 0 : PI) + (got ? 0 : rot), angY = (dX > 0 ? PI : 0) + rot, mX = dX < 0, mY = dX > 0;
        const sX = hOff(AT.stem, angX, mX, T), sY = hOff(AT.stem, angY, mY, T);
        const WX = add(OX, -sX[0], -sX[1]), WY = add(GYp, -sY[0], -sY[1]);
        const LX = lead(c, X, false), LY = lead(c, Y, false);
        const armTo = (k, L, W, ang, bow) => [...L, ...swoop(c, L[L.length - 1], c.o[k].v, add(W, -Math.cos(ang) * 1.4 * T, -Math.sin(ang) * 1.4 * T), [Math.cos(ang), Math.sin(ang)], 0.35, 0.4, bow, 0, { wav: 0.6, wn: 2 }), W];
        // Y's fist comes straight to the stems above X's; then X's fist slides back off them and goes
        const back = t > let_go ? eio((t - let_go) / 0.4) : 0, WXo = add(WX, -dX * 1.4 * T * back, 0.2 * T * back);
        const armX = { k: X, g: grow(t, 0, 1.5) * (1 - grow(t, 3.95, 0.85)), hand: POSE.fist, ang: angX, mir: mX, hs: T / c.o[X].T,
          pts: armTo(X, LX, back ? WXo : WX, angX, (q[3] - 0.5) * 1.4) };
        const armY = { k: Y, g: grow(t, 2.0, 1.4), hand: POSE.fist, ang: angY, mir: mY, hs: T / c.o[Y].T,
          pts: armTo(Y, LY, WY, angY, (q[4] - 0.5) * 1.4) };
        // when the arms go back at the end, the flowers go with a little pop at the hand that holds them
        const P0 = got ? GYp : OX;
        return { under: (m = 1) => { const k = sc * eio((m - 0.7) / 0.3);
            return t < tb || k < 0.01 ? '' : `<g transform="translate(${f1(P0[0])} ${f1(P0[1])}) scale(${k.toFixed(3)}) translate(${f1(-P0[0])} ${f1(-P0[1])})">${bouquet(c, O, rot, bl)}</g>`; },
          fx: () => (got && t > 4.7 ? hearts(c, turn([O[0], O[1] - 6.6 * T], O, rot), t, 4.8, 0.55, 3, 0.85) : ''),
          jig: [[Y, 4.0, 0.7]],
          arms: [armX, armY] };
      } },
      // New Year's: a sparkler each. One is lit; it leans over and lights the other; then both wave about, sparks flying.
      sparkler: { dur: 7.4, pose: 4.9, f(c, t, q) {
        const T = c.T, X = q[0] < 0.5 ? 0 : 1, LEN = 4.2, F = [c.gx, c.bot + (5.9 + 0.3 * q[1] + (c.tall ? 1.6 : 0)) * T], lit = [0, 0];
        lit[X] = 1.9; lit[1 - X] = 3.05;
        const meet = eio((t - 2.3) / 0.7) * (1 - eio((t - 3.45) / 0.7)), play = c01((t - 4.3) / 0.8);
        const H = heldUp(c, t, q, F, LEN * Math.sin(0.48), (k) => 0.12 + 0.36 * meet + 0.08 * play * Math.sin((t - 4.3) * 2.1 + k * 2.2), (k) => 0.55 * play * Math.sin((t - 4.3) * 1.6 + k * 1.7 + 0.6) ** 2);
        const burn = (k) => Math.min(1.3, Math.max(0, t - lit[k]) * 0.2), tip = (h, k) => add(h.S, (LEN - burn(k)) * T * Math.sin(h.rot), -(LEN - burn(k)) * T * Math.cos(h.rot));
        const glow = (k) => c01((t - lit[k]) / 0.3) * (1 - eio((t - 6.5) / 0.5));
        return { arms: H.map((h) => h.arm), keep: H.flatMap((h) => [1.4, 2.8, 4.2].map((y) => add(h.S, y * T * Math.sin(h.rot), -y * T * Math.cos(h.rot)))),
          under: (m = 1) => H.map((h, k) => prop(c, h.S, h.rot, pop((t - 1.5 - 0.15 * k) / 0.4) * eio((m - 0.86) / 0.14), (w) => {
            const y = -(LEN - burn(k));
            return `<path d="M0 0.75L0 ${-LEN}" fill="none" stroke="#111" stroke-linecap="round" stroke-width="${n3(w * 0.9)}"/>` +
              `<path d="M0 -1.5L0 ${n3(y)}" fill="none" stroke="#111" stroke-linecap="round" stroke-width="${n3(0.2 + 2 * w * 0.8)}"/><path d="M0 -1.5L0 ${n3(y)}" fill="none" stroke="${FXC.filter((x) => !armHue.includes(x))[k]}" stroke-linecap="round" stroke-width="0.2"/>`; })).join(''),  // (a colour neither arm has)
          fx: () => { let s = '';
            H.forEach((h, k) => { s += sparks(c, tip(h, k), t, k * 31 + 7, glow(k)); });
            const a = t - lit[1 - X]; if (a > 0 && a < 0.45) s += rays(c, tip(H[1 - X], 1 - X), -PI / 2, 7, TAU * 0.86, T * (1.5 + 1.6 * a), T * 0.6 * (1 - a / 0.45));
            return s; } };
      } },
      // A toast: a glass each, a little wind-up, clink, and then they are raised.
      cheers: { dur: 6.6, pose: 3.05, f(c, t, q) {
        const T = c.T, hit = 2.9, TOP = 3.9, HW = 0.65, HITL = 0.32, F = [c.gx, c.bot + (5.9 + 0.3 * q[1] + (c.tall ? 1.8 : 0)) * T], after = t - hit;
        const wind = -0.14 * eio((t - 2.2) / 0.4) * (1 - eio((t - (hit - 0.14)) / 0.14));
        const knock = after < 0 ? eio((t - (hit - 0.14)) / 0.14) : Math.exp(-after * 3.5) * (0.6 + 0.4 * Math.cos(after * 10));
        const lean = 0.06 + wind + (HITL - 0.06) * knock, up = 0.9 * eio((t - 3.7) / 0.6) * (1 - eio((t - 5.3) / 0.6));
        const H = heldUp(c, t, q, F, TOP * Math.sin(HITL) + HW * Math.cos(HITL), () => lean, () => up);
        const slosh = after > 0 ? 0.22 * Math.exp(-after * 2.2) * Math.sin(after * 9) : 0, C = [F[0], F[1] - (TOP * Math.cos(HITL) - HW * Math.sin(HITL)) * T];
        return { arms: H.map((h) => h.arm), keep: H.flatMap((h) => [1.4, 2.7, 3.9].map((y) => add(h.S, y * T * Math.sin(h.rot), -y * T * Math.cos(h.rot)))),
          under: (m = 1) => H.map((h, k) => prop(c, h.S, h.rot, pop((t - 1.5 - 0.15 * k) / 0.4) * eio((m - 0.86) / 0.14), (w) => {
            const F1 = `fill="#fff" stroke="#111" stroke-linejoin="round" stroke-linecap="round" stroke-width="${n3(w)}"`, L1 = `fill="none" stroke="#111" stroke-linecap="round" stroke-width="${n3(w * 0.75)}"`;
            let g = `<path d="M-0.5 0.95Q0 1.13 0.5 0.95Q0 0.79 -0.5 0.95Z" ${F1}/>` +
              `<path d="M0 0.9L0 -1.5" fill="none" stroke="#111" stroke-linecap="round" stroke-width="${n3(0.15 + 2 * w * 0.8)}"/><path d="M0 0.9L0 -1.5" fill="none" stroke="#fff" stroke-linecap="round" stroke-width="0.15"/>` +
              `<path d="M-0.65 -3.9C-0.66 -2.7 -0.4 -1.55 0 -1.45C0.4 -1.55 0.66 -2.7 0.65 -3.9Z" ${F1}/><ellipse cx="0" cy="-3.9" rx="0.65" ry="0.12" ${F1}/>` +
              // (the drink stays level as the glass leans, and sloshes after the clink)
              `<ellipse cx="0" cy="-3.2" rx="0.56" ry="0.08" transform="rotate(${f1(((-h.rot + (k ? -1 : 1) * slosh) * 180) / PI)} 0 -3.2)" ${L1}/>`;
            for (let i = 0; i < 3; i++) { const u = (t * 0.45 + i / 3 + k * 0.17) % 1;
              g += `<circle cx="${n3((i - 1) * 0.2 + 0.05 * Math.sin(t * 3 + i * 2))}" cy="${n3(-1.95 - 1.1 * u)}" r="0.075" opacity="${Math.sin(PI * u).toFixed(2)}" ${L1}/>`; }
            return g; })).join(''),
          fx: () => { let s = '';
            if (after > 0 && after < 0.42) s += rays(c, add(C, 0, -0.5 * T), -PI / 2, 5, 1.9, T * (0.5 + 1.6 * after), T * 0.6 * (1 - after / 0.42));
            [[0, -2.6], [-1.3, -1.9], [1.35, -2.0]].forEach(([x, y], i) => { const u = after - 0.08 - i * 0.07; if (u > 0 && u < 2.2) s += star(add(C, x * T, y * T - 0.3 * T * Math.min(1, u) - up * T), T * 0.3 * pop(u / 0.3) * (1 - eio((u - 1.7) / 0.5)) * (0.88 + 0.12 * Math.sin(t * 9 + i * 2)), c.lw, fxc(i * 2 + 1)); });
            return s; } };
      } },
      five: { dur: 4.8, pose: 2.5, f(c, t, q) {  // under the photos: the hands come up, swing back, then slap together
        const T = c.T, F = [c.gx, c.up ? c.top - 2.9 * T : c.bot + (2.8 + 0.2 * q[0] + (c.tall ? 3.4 : 0)) * T], hit = 2.35, lp = loops(q[1]);  // F: where the palms meet
        const wind = eio((t - 1.5) / 0.5) * (1 - eio((t - (hit - 0.13)) / 0.13)), after = t - hit;
        const part = after > 0.35 ? eio((after - 0.35) / 0.6) : 0, shake = after >= 0 ? Math.sin(after * 30) * 0.05 * Math.exp(-after * 7) : 0;
        return { jig: [[0, hit, 1], [1, hit, 1]],
          fx: () => {
            if (after < 0) return '';
            const o = add(F, 0, -0.4 * T);
            let s = after < 0.45 ? rays(c, o, -PI / 2, 5, 2.0, T * (2.7 + 2.0 * after), T * 0.8 * (1 - after / 0.45)) : '';
            [[-1.7, -3.0], [1.8, -3.2], [0.1, -4.0]].forEach(([x, y], i) => { const b = after - 0.1 - i * 0.08; if (b > 0) s += star(add(F, x * T, y * T), T * 0.34 * pop(b / 0.3) * (0.9 + 0.1 * Math.sin(after * 6 + i)), c.lw, fxc(i * 2 + 2)); });
            return s;
          },
          arms: c.o.map((a) => {
            // the hands are seen from the side: they tip back, then the flats of the two palms slap together
            // (they draw apart and tip back a little about the wrist, so the arms never cross)
            const lean = 0.05 - 0.3 * wind - 0.16 * part + shake, ang = -PI / 2 + a.d * lean, mir = a.k === 1, D = [Math.cos(ang), Math.sin(ang)];
            const at = (lean, off) => { const g = -PI / 2 + a.d * lean, pc = hOff(SIDE_AT, g, mir, T); return [[F[0] - a.d * (0.04 * T + off) - pc[0], F[1] + 0.35 * off - pc[1]], [Math.cos(g), Math.sin(g)]]; };
            const [W] = at(0.05, (1.5 * wind + 0.8 * part) * T);
            const H = hang(c, a.k, W, D, { r1: q[4 + a.k], r2: q[2 + a.k], loop: lp[a.k], ref: at(0.05, 0), roam: 0.9 });
            return { k: a.k, g: grow(t, a.k * 0.15, 1.5), hand: SIDE_POSE, view: 'side', ang, mir, hs: T / a.T, wig: 0.02, cuts: H.cuts, soft: 0.35, pts: H };
          }) };
      } },
      bump: { dur: 5.6, pose: 2.5, f(c, t, q) {  // a fist bump: the fists draw back, knock together, then burst open, fingers wiggling
        const T = c.T, F = [c.gx, c.up ? c.top - 1.9 * T : c.bot + (4.3 + 0.4 * q[1] + (c.tall ? 3.4 : 0.6)) * T], hit = 2.3, tilt = 0.1, lp = loops(q[2]);
        const wind = eio((t - 1.5) / 0.5) * (1 - eio((t - (hit - 0.11)) / 0.11)), after = t - hit;
        const rec = after > 0 ? 0.4 * Math.exp(-after * 5) * Math.abs(Math.sin(after * 7)) : 0;
        const ex = eio((after - 0.4) / 0.55), wg = ex * c01((after - 0.55) / 0.3);  // the burst: back and up, hands open; then the fingers wiggle
        const ps0 = mixP(POSE.fist, POSE.splay, eo((after - 0.4) / 0.35));
        const ps = wg > 0 ? { f: ps0.f.map((x, i) => [x[0] * (1 + 0.08 * wg * Math.sin(t * 17 + i * 2.1)), x[1] + 0.16 * wg * Math.sin(t * 13 + i * 1.7)]), th: ps0.th.map((x, i) => (i === 1 ? x + 0.14 * wg * Math.sin(t * 13 + 5) : x)) } : ps0;
        return { jig: [[0, hit, 0.9], [1, hit, 0.9]],
          fx: () => {
            if (after < 0) return '';
            let s = '';
            if (after < 0.42) for (const sg of [-1, 1]) s += rays(c, F, (sg * PI) / 2, 3, 1.15, T * (1.35 + 1.7 * after), T * 0.7 * (1 - after / 0.42));
            const b = after - 0.45;  // the boom
            // (the open hands are up and out to both sides by then: the rays are a fan above them, the stars sit over,
            // between and under them, never on a hand or an arm)
            const O = add(F, 0, -2.2 * T), r0 = T * (4.4 + 1.5 * b);
            if (b > 0 && b < 0.6 && O[1] - r0 - 0.8 * T > 0.3 * T) s += rays(c, O, -PI / 2, 5, 1.5, r0, T * 0.7 * (1 - b / 0.6));
            [[0, -4.8], [-2.1, -5.0], [2.2, -4.9], [0, -0.4], [-0.9, 1.5], [1.0, 1.7]].forEach(([x, y], i) => { const u = b - 0.1 - i * 0.06, sy = F[1] + y * T - 0.2 * T * Math.min(1, u) * (y < -1 ? 1 : 0);
              if (u > 0 && sy > 0.6 * T) s += star([F[0] + x * T, sy], T * 0.3 * pop(u / 0.3) * (0.88 + 0.12 * Math.sin(t * 9 + i * 2)), c.lw, fxc(i * 2 + 3)); });  // (none that would fall off the top of the card)
            return s;
          },
          arms: c.o.map((a) => {
            const up = 0.75 * ex, ang = a.d > 0 ? -tilt - up : tilt - PI + up, mir = a.d < 0, D = [Math.cos(ang), Math.sin(ang)], D0 = [a.d, 0];
            const e = reachOf(POSE.fist, a.d > 0 ? -tilt : tilt - PI, mir, T, D0);
            const off = (1.4 * wind + rec + 1.3 * ex) * T, W = [F[0] - a.d * (e - 0.06 * T + off), F[1] - 1.3 * T * ex];
            const H = hang(c, a.k, W, D, { r1: q[6 + a.k], r2: q[4 + a.k], loop: lp[a.k], ref: [[F[0] - a.d * e, F[1]], [Math.cos(a.d > 0 ? -tilt : tilt - PI), Math.sin(a.d > 0 ? -tilt : tilt - PI)]], roam: 1.7 });
            return { k: a.k, g: grow(t, a.k * 0.15, 1.5), hand: ps, ang, mir, hs: T / a.T, wig: 0.02, cuts: H.cuts, soft: 0.35, pts: H };
          }) };
      } },
      heart: { dur: 5.4, pose: 3.4, f(c, t, q) {  // we each bring a hand up, and as they come together each curls into half a heart
        const T = c.T, B = [c.gx, c.up ? c.top - 4.0 * T : Math.max(c.bot + 1.0 * T, Math.min(c.bot + (2.4 + 0.3 * q[0] + (c.tall ? 3.4 : 2.6)) * T, lay.vh + lay.foot - 9.2 * T))], lp = loops(q[1]);  // B: the middle of the heart (high enough that the arms' turn under it stays off the words below)
        const u = eio((t - 1.6) / 0.95), join = eio((t - 1.75) / 0.95), sep = (1 - join) * 0.6 * T, ps = mixP(POSE.open, POSE.heart, u);  // (they come up from below, a little apart: sideways there is no room beside the arms)
        return { fx: () => hearts(c, add(B, 0, -1.9 * T), t, 2.9, 0.8, 3, 0.75),
          arms: c.o.map((a) => {
            // the thumbs on the inside; the tips of the two thumbs meet at the heart's point, the fingertips at the dip on top
            const lean = 0.16 * u, ang = -PI / 2 + a.d * lean, mir = a.k === 0, D = [Math.cos(ang), Math.sin(ang)];
            const tip = hOff([POSE.heart.th[2] + (POSE.heart.th[0] + TW / 2) * Math.cos(POSE.heart.th[1]), POSE.heart.th[3] + (POSE.heart.th[0] + TW / 2) * Math.sin(POSE.heart.th[1])], -PI / 2 + a.d * 0.16, mir, T);
            const Wr = [B[0] - tip[0] - a.d * 0.02 * T, B[1] + 1.25 * T - tip[1]], W = [Wr[0] - a.d * sep, Wr[1] + 1.5 * T * (1 - join)];
            const H = hang(c, a.k, W, D, { r1: q[4 + a.k], r2: q[2 + a.k], loop: lp[a.k], ref: [Wr, [Math.cos(-PI / 2 + a.d * 0.16), Math.sin(-PI / 2 + a.d * 0.16)]], roam: 0.8 });
            return { k: a.k, g: grow(t, a.k * 0.1, 1.7), hand: ps, ang, mir, hs: T / a.T, cuts: H.cuts, soft: 0.35, pts: H };
          }) };
      } },
      wave: { dur: 4.8, pose: 2.4, f(c, t, q) {  // hello!
        const marks = [], swish = [], who = q[0] < 0.6 ? [1, 1] : q[0] < 0.8 ? [1, 0] : [0, 1], lp = loops(q[5]);
        const arms = c.o.filter((a) => who[a.k]).map((a) => {
          const ph = (t - 1.4) * TAU * 0.95 + a.k * 1.4, sw = Math.sin(ph) * eio((t - 1.4) / 0.6), g = grow(t, a.k * 0.3, 1.7), T = a.T;  // (the waving swells in, it does not start with a jerk)
          const W = [c.gx - a.d * (who[1 - a.k] ? 1.6 + 0.3 * q[3 + a.k] : 0.3) * T, (c.up ? c.top - 2.5 * T : c.bot + (4.1 + 0.3 * q[1 + a.k] + (c.tall ? 3.4 : 1.4)) * T) + 0.12 * T * Math.cos(ph)];
          const ang = -PI / 2 + a.d * (0.12 + 0.34 * sw), D = [Math.cos(ang), Math.sin(ang)];
          // (how fast the hand swings, and which way: the trail is on the side it is coming from)
          const v = Math.cos(ph) * a.d * eio((t - 1.4) / 0.6) * (1 - c01((t - 4.4) / 0.25));  // (and none once the arms start home)
          if (g > 0.95 && Math.abs(v) > 0.3) swish.push({ k: a.k, W, ang, s: -Math.sign(v), n: (Math.abs(v) - 0.3) / 0.7, T });
          const H = hang(c, a.k, W, D, { r1: q[6 + a.k], r2: q[8 + a.k], loop: lp[a.k] || !who[1 - a.k], ref: [[W[0], (c.up ? c.top - 2.5 * T : c.bot + (4.1 + 0.3 * q[1 + a.k] + (c.tall ? 3.4 : 1.4)) * T)], [a.d * 0.12, -0.993]], roam: 0.9, R: c.tall ? 2.0 : 1.7, S: c.tall ? 1.3 : 1.1 });
          return { k: a.k, g, hand: POSE.open, view: 'palm', ang, mir: a.k === 1, wig: 0.03, cuts: H.cuts, soft: 0.35, pts: H };
        });
        // motion lines: two short arcs round the wrist, just behind the fingers on the side the hand swings away from,
        // longer the faster it goes; only where they are clear of the other hand, the arms and the photos
        const lines = arms.flatMap((A) => even(spline(A.pts), 0.5 * c.T)), tips = arms.map((A) => { const w = A.pts[A.pts.length - 1]; return [w[0] + Math.cos(A.ang) * 1.6 * c.T, w[1] + Math.sin(A.ang) * 1.6 * c.T]; });
        for (const m of swish) {
          const T = m.T, arcs = [[2.1, 0.82], [2.75, 0.66]].map(([r, a0]) => Array.from({ length: 7 }, (_, i) => { const th = m.ang + m.s * (a0 + (0.2 + 0.3 * m.n) * (i / 6)); return [m.W[0] + Math.cos(th) * r * T, m.W[1] + Math.sin(th) * r * T]; }));
          const free = arcs.flat().every((p) => p[0] > 0.4 * T && p[0] < lay.vw - 0.4 * T
            && c.box.every((b) => p[0] < b[0] - 0.3 * T || p[0] > b[2] + 0.3 * T || p[1] < b[1] - 0.3 * T || p[1] > b[3] + 0.3 * T)
            && tips.every((h, i) => arms[i].k === m.k || dist(h, p) > 2.3 * T) && lines.every((o) => dist(o, p) > 0.9 * T));
          if (free) for (const A of arcs) marks.push(line(pl(A), c.lw * 1.7, armHue[m.k])); }
        return { arms, fx: () => marks.join('') };
      } },
      boop: { dur: 6.9, pose: 1.8, f(c, t, q) {  // a boop on the nose, and one back once the first arm has gone home
        const X = q[0] < 0.5 ? 0 : 1, t1 = 3.0;
        const arm = (k, t0, leave) => {
          const a = c.o[k], N = c.o[1 - k].nose, tt = t - t0;
          const pull = tt > 1.6 && tt < 2.2 ? Math.sin((PI * (tt - 1.6)) / 0.6) * 0.8 * a.T : 0;
          const ang = a.d > 0 ? 0.06 : PI - 0.06, mir = a.d < 0, tip = hOff(tipOf(POSE.point), ang, mir, a.T), D = [Math.cos(ang), Math.sin(ang)];
          const W = add(N, -tip[0] - a.d * pull, -tip[1]), L = rise(c, k, q[2 + k], q[4 + k] < 0.65), P = L[L.length - 1];
          return { k, g: grow(tt, 0, 1.6) * (leave ? 1 - grow(tt, 2.6, 0.7) : 1), hand: POSE.point, ang, mir, wig: 0.04, cuts: L.cuts, soft: L.cuts.length ? 0.35 : 0.75,
            pts: [...L, ...swoop(c, P, UP, add(W, -D[0] * 1.6 * a.T, -D[1] * 1.6 * a.T), D, 0.5, 0.4, 0, 0, { own: k, wav: 0.5 + 0.4 * q[6 + k], wn: 2 }), W] };
        };
        const hits = [[1 - X, 1.6], [1 - X, 2.2], [X, t1 + 1.6], [X, t1 + 2.2]];
        return { arms: [arm(X, 0, true), arm(1 - X, t1, false)], jig: hits.map(([k, h]) => [k, h, 0.8]),
          fx: () => hits.filter((x, i) => i % 2 === 0).map(([k, h]) => { const a = t - h; if (a < 0 || a > 1.0) return '';
            return star(add(c.o[k].head, (k ? 1 : -1) * 0.9 * c.T, -0.6 * c.T - a * c.T), c.T * 0.3 * pop(a / 0.3) * (1 - Math.max(0, a - 0.7) / 0.3), c.lw, fxc(k * 3 + 1)); }).join('') };
      } },
      // Dressing up for the party: an arm reaches over with a party hat (or star glasses), shows it off, lets go, and it
      // drops onto the other one's head with a little bounce. Then the other one does the same back. (The photos sit low.)
      dress: { dur: 9.2, pose: 8.7, f(c, t, q) {
        const X = q[0] < 0.5 ? 0 : 1, acc = [], arms = [], jig = [], keep = [], fxs = [];
        const pick = (j) => { const tilt = (j ? -1 : 1) * (0.12 + 0.16 * q[8 + j]), ks = q[10 + j] < 0.55 ? ['hat', 'glasses'] : ['glasses', 'hat'];
          for (const kd of ks) { const g = accGeom(j, kd, tilt, 1.0); if (g) return { g, tilt }; } return null; };
        let t0 = 0;
        for (const k of [X, 1 - X]) {  // k carries it to j
          const j = 1 - k, pk = pick(j); if (!pk) continue;
          const { g, tilt } = pk, a = c.o[k], T = a.T, tt = t - t0, hat = g.kind === 'hat', dj = c.o[j].d, h = (hat ? 0.9 : 0.75) * g.m;
          const A = loc(j, g.at[0] / lay.w + 0.5, g.at[1] / lay.h + 0.5), tr = 2.75, land = tr + 0.28, s = tt - land, fall = c01((tt - tr) / 0.28);
          const rot = (s > 0 ? 0.07 * Math.exp(-s * 3) * Math.sin(s * 8) : 0) + (hat && s > 1 ? 0.03 * Math.sin(t * 1.5 + j * 2) * c01(s - 1) : 0);
          const y = -h * (1 - fall * fall) - (s > 0 ? 0.13 * g.m * Math.exp(-s * 6) * Math.abs(Math.sin(s * 13)) : 0);
          // the fist comes in level from the gap, low (so nothing goes up into the words), and holds the hat by its
          // pom-pom, the glasses by the near arm
          const gl = hat ? [0, -2.5] : [dj * 1.12, -0.18], rr = g.rot + P[j].rot, grab = [(gl[0] * Math.cos(rr) - gl[1] * Math.sin(rr)) * g.m, (gl[0] * Math.sin(rr) + gl[1] * Math.cos(rr)) * g.m];
          const hold = [A[0] + grab[0], A[1] - h + grab[1]], back = eio((tt - tr - 0.2) / 0.6), Gh = add(hold, dj * 1.3 * T * back, -0.5 * T * back);  // after letting go the open hand lifts away, and then goes home
          const ang = a.d > 0 ? 0.1 : PI - 0.1, mir = a.d < 0, D = [Math.cos(ang), Math.sin(ang)], sO = hOff(AT.stem, ang, mir, T), W = add(Gh, -sO[0], -sO[1]);
          const L = rise(c, k, q[2 + k], false), P0 = L[L.length - 1], tj = c.o[j].topIn;
          const app = add(W, -D[0] * 1.8 * T, -D[1] * 1.8 * T);
          const arm = { k, g: grow(tt, 0, 1.9) * (1 - grow(tt, 3.6, 0.8)), hand: mixP(POSE.fist, POSE.open, eo((tt - tr) / 0.25)), ang, mir, wig: 0, cuts: L.cuts, soft: L.cuts.length ? 0.35 : 0.75,
            pts: [...L, ...swoop(c, P0, UP, app, D, 0.55, 0.4, 0, 0, { own: k }), W] };
          arms.push(arm);
          // (it is in the hand from the moment the hand comes out, until the hand lets go)
          acc.push(tt < tr ? { k: j, kind: g.kind, tilt, extra: 1.0, u: c01(arm.g * 6), carry: { arm, grab }, rot: 0 } : { k: j, kind: g.kind, tilt, extra: 1.0, u: 1, off: [0, y], rot });
          jig.push([j, t0 + land, 0.4]); keep.push(A, add(A, 0, -1.4 * g.m), add(A, 0, -2.8 * g.m));
          if (s > 0 && s < 1.1) for (const sg of [-1, 1]) fxs.push(star(add(A, sg * (hat ? 1.5 : 1.75) * g.m, (hat ? -1.9 : -0.9) * g.m - s * 0.5 * T), T * 0.3 * pop(s / 0.3) * (1 - Math.max(0, s - 0.8) / 0.3), c.lw, fxc(j * 2 + (sg > 0 ? 1 : 4))));
          t0 += 3.9;
        }
        return { arms, acc, jig, keep, fx: () => fxs.join('') };
      } },
      pat: { dur: 5.8, pose: 2.2, f(c, t, q) {  // a pat pat pat on the head
        const X = q[0] < 0.5 ? 0 : 1, a = c.o[X], Hd = c.o[1 - X].head, tt = t - 2.0;
        const bob = tt < 1 / 3 ? 1 : tt < 2.667 ? Math.sin(tt * PI * 1.5) ** 2 : 0;  // up and down, softly (it starts lifted, and comes down from there)
        const ang = a.d > 0 ? 0.16 : PI - 0.16, mir = a.d < 0, pad = hOff(AT.pad, ang, mir, a.T), D = [Math.cos(ang), Math.sin(ang)];
        const W = add(Hd, -pad[0], -pad[1] - 0.9 * a.T * bob), L = rise(c, X, q[2], q[3] < 0.65), P = L[L.length - 1];
        const taps = [0, 1, 2, 3].map((n) => 2.0 + (n + 1) / 1.5);
        return { jig: taps.map((h) => [1 - X, h, 0.35]),
          fx: () => taps.map((h) => { const b = t - h; if (b < 0 || b > 0.3) return '';
            const xr = W[0] + reachOf(POSE.flat, ang, mir, a.T, [1, 0]) + 0.4 * a.T, xl = W[0] - reachOf(POSE.flat, ang, mir, a.T, [-1, 0]) - 0.4 * a.T, y = Hd[1] - 0.2 * a.T;
            return (a.d > 0 ? rays(c, [xr, y], -0.35, 2, 0.6, a.T * (0.1 + 0.6 * b), a.T * 0.4) : rays(c, [xl, y], PI + 0.35, 2, 0.6, a.T * (0.1 + 0.6 * b), a.T * 0.4)); }).join('') +
            (tt > 2.6 ? hearts(c, add(Hd, 0, -1.2 * a.T), t, 4.7, 0.6, 2, 0.8) : ''),
          // (the way there does not move while the hand pats: only the last stretch goes up and down with it)
          arms: [{ k: X, g: grow(t, 0, 2.0), hand: POSE.flat, ang, mir, wig: 0, cuts: L.cuts, soft: L.cuts.length ? 0.35 : 0.75,
            pts: [...L, ...swoop(c, P, UP, add(W, -D[0] * 1.8 * a.T, -D[1] * 1.8 * a.T), D, 0.55, 0.4, 0, 0, { own: X, wav: 0.5 + 0.4 * q[4], wn: 2 }), W] }] };
      } },
    };
    // the gestures that reach into the other photo have further to go: a little slower, so the arms stay calm
    for (const n of ['boop', 'pat', 'dress']) { const g = GEST[n], f = g.f, K = 1.15; g.dur *= K; g.pose *= K;
      g.f = (c, t, q, m) => { const r = f(c, t / K, q, m); if (r.jig) r.jig = r.jig.map(([k, h, a]) => [k, h * K, a]); return r; }; }
    // Curls for every gesture. An arm that has no loop yet gets one or two, of a random size, on a random side, somewhere
    // along it where there is room: clear of the photos, the hands, the other arm and the card's edge. They are chosen
    // once per scene, on the arms as they are at the gesture's pose, and kept at that share of the arm's length after
    // that, so they ride along as the arm moves.
    const curlPlans = new WeakMap(), dense = (pts, T) => { const P = even(spline(pts), 0.25 * T), cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + dist(P[i - 1], P[i])); return { P, cum, tot: cum[cum.length - 1] }; };
    const at = (cum, s) => { let i = 0; while (i < cum.length - 1 && cum[i] < s) i++; return i; };
    function planCurls(c, name, f, pose, q) {
      let m = curlPlans.get(q); if (!m) curlPlans.set(q, (m = new Map()));
      const key = [name, c.o[0].b.f, c.o[1].b.f, c.tall, c.up, c.o[0].X[0].toFixed(1)].join('|');
      if (m.has(key)) return m.get(key);
      const ref = f(c, pose, q, 1), T = c.T, plan = ref.arms.map(() => []), g0 = 0.8 * T;
      const hands = ref.arms.map((B) => { const W = B.pts[B.pts.length - 1]; return add(W, Math.cos(B.ang || 0) * 1.5 * T, Math.sin(B.ang || 0) * 1.5 * T); });
      if (ref.keep) hands.push(...ref.keep);
      if (name === 'flower') hands.push(...ref.arms.map((B) => add(B.pts[B.pts.length - 1], 0, -3.4 * T)), ...ref.arms.map((B) => add(B.pts[B.pts.length - 1], 0, -6 * T)));
      const made = [];  // (the loops chosen so far, of both arms)
      ref.arms.forEach((A, ai) => {
        if (!A.pts || (A.cuts && A.cuts.length)) return;
        const { P, cum, tot } = dense(A.pts, T), others = ref.arms.filter((B) => B !== A).flatMap((B) => even(spline(B.pts), 0.5 * T));
        const want = q[20 + ai] < 0.4 ? 2 : 1, picks = [];
        for (let tr = 0; tr < 40 && picks.length < want; tr++) {
          // (the first tries are for a big one; later ones settle for smaller)
          const rr = (tr < 12 ? 1.1 : 0.85) + (tr < 12 ? 0.5 : 0.35) * ((q[24 + ai] + tr * 0.37) % 1), r = rr * T, pp = (4 / 3) * r, span = tot - 1.5 * T - 2.7 * T - pp;
          if (span <= 0) continue;
          const sA = 1.5 * T + ((q[22 + ai] + tr * 0.618) % 1) * span, i = at(cum, sA), j = at(cum, sA + pp), i0 = at(cum, sA - 1.2 * T), j1 = at(cum, sA + pp + 1.2 * T);
          if (picks.some((k) => Math.abs(k.s - sA) < 2 * r + pp + 2 * T)) continue;
          const dir = (a, b) => Math.atan2(P[b][1] - P[a][1], P[b][0] - P[a][0]), bend = (x) => Math.abs(Math.atan2(Math.sin(x), Math.cos(x)));
          if (bend(dir(i0, i) - dir(i, j)) > 0.85 || bend(dir(i, j) - dir(j, j1)) > 0.85) continue;  // (only on a fairly straight stretch)
          const s0 = q[26 + ai] < 0.5 ? 1 : -1;
          for (const sd of [s0, -s0]) {
            const cu = curl(P[i], dir(i, j), sd, 1, T, rr);
            const ok = cu.pts.every((x, n) => x[0] > g0 && x[0] < lay.vw - g0 && x[1] > g0 && x[1] < lay.vh - g0
              && c.box.every((b) => x[0] < b[0] - 0.7 * T || x[0] > b[2] + 0.7 * T || x[1] < b[1] - 0.7 * T || x[1] > b[3] + 0.7 * T)
              && hands.every((h) => dist(h, x) > 2.7 * T) && others.every((o) => dist(o, x) > 1.7 * T) && made.every((o) => dist(o, x) > 1.8 * T)
              && (n < 4 || n > 16 || P.every((o, k) => (cum[k] > sA - 1.0 * T && cum[k] < sA + pp + 1.0 * T) || dist(o, x) > 1.6 * T)));
            if (ok) { picks.push({ s: sA, fr: sA / tot, sd, rr }); made.push(...cu.pts); break; }
          }
        }
        plan[ai] = picks.sort((a, b) => a.fr - b.fr);
      });
      m.set(key, plan);
      if (window.__curls) ref.arms.forEach((A, ai) => window.__curls(name, (A.cuts && A.cuts.length) || plan[ai].length));  // (test hook)
      return plan;
    }
    for (const name of Object.keys(GEST)) { const g = GEST[name], f = g.f;
      g.f = (c, t, q, m) => {
        const res = f(c, t, q, m), plan = planCurls(c, name, f, g.pose, q);
        res.arms.forEach((A, ai) => {
          if (!plan[ai] || !plan[ai].length || !A.pts || (A.cuts && A.cuts.length)) return;
          const { P, cum, tot } = dense(A.pts, c.T), out = [], cuts = [];
          // (the loop sits at an exact spot along the arm, not at the nearest point of it, and is stretched to end exactly
          // back on the arm: so it glides as the arm moves, instead of hopping from point to point)
          const on = (sl) => { let i = 1; while (i < cum.length - 1 && cum[i] < sl) i++; const f = Math.min(1, Math.max(0, (sl - cum[i - 1]) / (cum[i] - cum[i - 1] || 1))); return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * f, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * f]; };
          let prev = 0, sPrev = 0;
          for (const k of plan[ai]) {
            const pp = (4 / 3) * k.rr * c.T, s0 = k.fr * tot, s1 = s0 + pp;
            if (s1 > tot - 0.6 * c.T || s0 < sPrev + 0.3 * c.T) continue;
            const A0 = on(s0), B0 = on(s1), ch = dist(A0, B0), th = Math.atan2(B0[1] - A0[1], B0[0] - A0[0]), u = [Math.cos(th), Math.sin(th)];
            const cu = curl(A0, th, k.sd, 1, c.T, k.rr), fx = ch / pp - 1;  // (fx: squeeze along the arm so the loop's end meets it)
            const sq = (x) => { const al = (x[0] - A0[0]) * u[0] + (x[1] - A0[1]) * u[1]; return [x[0] + u[0] * al * fx, x[1] + u[1] * al * fx]; };
            let i = prev; while (i < P.length && cum[i] < s0 - 0.12 * c.T) i++;
            let j = i; while (j < P.length && cum[j] < s1 + 0.12 * c.T) j++;
            out.push(...P.slice(prev, i), ...cu.pts.map(sq)); cuts.push(sq(cu.fars[0])); prev = j; sPrev = s1;
          }
          if (!cuts.length) return;
          out.push(...P.slice(prev)); out[out.length - 1] = A.pts[A.pts.length - 1];
          A.pts = out; A.cuts = cuts; A.soft = 0.35;
        });
        return res;
      }; }
    const NAMES = Object.keys(GEST);

    // Draw one frame. An arm is a ribbon along its path, as wide as the real arm where it leaves the photo and a little
    // narrower towards the wrist; it goes in pieces (so an arm that crosses itself goes over, not through), the last
    // piece outlined together with its hand. The path starts well behind the photo's edge, so the hand comes out from
    // behind the photo and goes back behind it.
    function render(c, res, m, fo, now) {
      const items = [], lw = c.lw;
      let ul = '';
      for (const a of res.arms) {
        const g = a.g * m; if (g <= 0.01) continue;
        const T = c.o[a.k].T, hs = a.hs ?? 1;
        let R = even(soften(even(spline(a.pts), 3), (a.soft ?? 0.75) * T, 1.1 * T, (a.keep ?? 0.8) * T), 3);
        const d0 = dist(R[0], R[1]) || 1, bx = (R[0][0] - R[1][0]) / d0, by = (R[0][1] - R[1][1]) / d0, np = Math.ceil((1.5 * T * hs) / 3), pre = [];
        for (let s = np; s > 0; s--) pre.push([R[0][0] + bx * 3 * s, R[0][1] + by * 3 * s]);
        R = [...pre, ...R];
        let full = 0; for (let i = 1; i < R.length; i++) full += dist(R[i - 1], R[i]);  // the whole arm's length
        const n = Math.max(2, Math.round(R.length * g));
        R = R.slice(0, n);
        if (a.wig && !still.matches && n - np > 6) {
          R = R.map((p, i) => {
            if (i <= np) return p;
            const A = R[i - 1], B = R[Math.min(n - 1, i + 1)], L = dist(A, B) || 1;
            const o = 1.8 * a.wig * T * Math.sin((PI * (i - np)) / (n - 1 - np)) * Math.sin(now * TAU * 0.45 + a.k * 1.7);
            return [p[0] - ((B[1] - A[1]) / L) * o, p[1] + ((B[0] - A[0]) / L) * o];
          });
        }
        const cum = [0]; for (let i = 1; i < n; i++) cum.push(cum[i - 1] + dist(R[i - 1], R[i]));
        // (the part drawn over the photos starts just past the frame line, and the part under them runs on a little into it)
        const S0 = np * 3 + 0.6 * T + 1.4 * lw + 2, len = cum[n - 1], shown = Math.max(0, len - S0);  // shown: how much of the arm is out of its photo
        let mi = 1; while (mi < n - 1 && cum[mi] < S0) mi++;
        // the hand turns with the arm on the way, and settles into its pose as it arrives
        const p = R[n - 1], qq = R[Math.max(0, n - 5)], dirAng = Math.atan2(p[1] - qq[1], p[0] - qq[0]);
        let ang = dirAng;
        if (a.level) ang = a.ang;
        else if (a.ang !== undefined) ang += Math.atan2(Math.sin(a.ang - ang), Math.cos(a.ang - ang)) * eio((g - 0.8) / 0.2);
        // the hand comes out a little smaller and is full size two arm widths on (sooner on a short arm); the arm widens into its wrist
        const hsc = hs * (0.6 + 0.4 * eio(shown / Math.max(1, Math.min(2 * T, full - S0 - 3)))), wr = (a.view === 'side' ? 0.52 : 0.9) * T * hsc;
        const wd = cum.map((s) => { const u = c01((s - S0) / (3.4 * T)), w = T * (1 - 0.26 * u * u * (3 - 2 * u)), e = c01(1 - (len - s) / (1.3 * T)); return w + (wr - w) * e * e * (3 - 2 * e); });
        const ribbon = (lo, hi, ex) => {  // the outline of points lo..hi, ex wider on each side
          const A = [], B = [];
          for (let i = lo; i <= hi; i++) {
            const p0 = R[Math.max(0, i - 1)], p1 = R[Math.min(n - 1, i + 1)], h = wd[i] / 2 + ex;
            // (the last bit turns to the hand's own angle, so the arm ends square on the hand's heel: no corner sticking out)
            let ta = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]); if (a.hand) { const e = c01(1 - (len - cum[i]) / (0.9 * T)); ta += Math.atan2(Math.sin(ang - ta), Math.cos(ang - ta)) * e * e * (3 - 2 * e); }
            const nx = -Math.sin(ta) * h, ny = Math.cos(ta) * h;
            A.push([R[i][0] + nx, R[i][1] + ny]); B.push([R[i][0] - nx, R[i][1] - ny]);
          }
          return pl([...A, ...B.reverse()]) + 'Z';
        };
        const who = c.o[a.k].b.who, hue = armHue[a.k], other = armHue[1 - a.k];
        const tb = (lo, hi) => `<path d="${ribbon(lo, hi, lw)}" fill="#111"/>`, tw = (lo, hi) => `<path d="${ribbon(lo, hi, 0)}" fill="${hue}"/>`;
        const u0 = Math.max(0, mi - Math.ceil((0.6 * T + 2 * lw + 6) / 3)), u1 = Math.min(n - 1, mi + 2);
        ul += tb(u0, u1) + tw(u0, u1);
        const cuts = [mi];
        for (const cp of a.cuts || []) {
          let bi = -1, bd = 1e9;
          for (let i = cuts[cuts.length - 1] + 4; i < n - 3; i++) { const d = dist(R[i], cp); if (d < bd) { bd = d; bi = i; } }
          if (bi > 0 && bd < T) cuts.push(bi);
        }
        cuts.push(n - 1);
        a.at = { p, ang, mir: a.mir ?? Math.cos(ang) < 0, s: T * hsc };
        const h = a.hand ? hand(a.hand, p, ang, a.mir ?? Math.cos(ang) < 0, T, { gem: who === 'r', scale: hsc, wrap: a.wrap, view: a.view, fill: hue, wrapFill: other }) : null;
        let all = '';
        for (let k = 0; k < cuts.length - 1; k++) {
          const i0 = cuts[k], i1 = cuts[k + 1], last = k === cuts.length - 2;
          if (i1 <= i0) continue;
          const A = [k ? i0 - 1 : i0, i1], B = [Math.max(0, i0 - 2), i1];  // the white starts first: no hairline
          // the hand goes on top of its whole arm; only the last bit of the arm's white is drawn again over the hand's
          // outline, so the arm runs into the palm without a line across the wrist
          let j0 = i1; while (j0 > B[0] && len - cum[j0] < 1.2 * T * hsc) j0--;
          const s = last && h ? tb(...A) + tw(...B) + h.b + tw(j0, i1) + h.w + h.over : tb(...A) + tw(...B);
          items.push({ z: (a.z ?? a.k) + k * 1e-3, s: `<g mask="url(#off${a.k})">${s}</g>` });
          all += s;
        }
        if (shown < 4.5 * T * hs) ul += all;  // while the hand is still at the photo's edge, it is drawn under the photo too
      }
      items.sort((x, y) => x.z - y.z);
      let s = (res.under ? res.under(m) : '') + items.map((i) => i.s).join('');
      if (res.fx) s += `<g opacity="${fo.toFixed(2)}">${res.fx()}</g>`;
      ink.innerHTML = s; under.innerHTML = ul;
    }

    function place(k, s, sx, sy, op) {
      const p = P[k];
      const tf = `translate(${lay.cx[k]} ${cyNow()}) rotate(${f1((p.rot * 180) / PI)}) scale(${(s * sx).toFixed(3)} ${(s * sy).toFixed(3)})`;
      G[k].setAttribute('transform', tf); MK[k].setAttribute('transform', tf);
      G[k].setAttribute('opacity', op.toFixed(2));
    }

    // Party hats and glasses, drawn over a photo in the photo's own coordinates (so they move with it). The manifest
    // says where the eyes and the top of the head are and how the head is tilted. They pop on and the hat sways a little.
    const worn = [null, null];
    // where it sits on photo k (at, in the photo's own units from its middle), how it is turned and how big it is (m);
    // null if that photo cannot wear it. extra: room to leave above a hat (in hat sizes), for when it is held over the head
    function accGeom(k, kind, tilt = 0.2, extra = 0) {
      const b = P[k].b; if (!b.eyes) return null;
      const L = (p) => [(p[0] - 0.5) * lay.w, (p[1] - 0.5) * lay.h], e1 = L(b.eyes[0]), e2 = L(b.eyes[1]), e = dist(e1, e2);
      if (kind === 'hat') {
        if (!b.hat) return null;
        const rot = b.roll + tilt, up = [Math.sin(rot), -Math.cos(rot)], top = L(b.top);
        // (as big as the head, but never off the top of the card)
        const room = (cyNow() + lay.top + top[1] - 6) / Math.max(0.2, (2.8 + extra) * -up[1]), m = Math.min(1.1 * e, room);
        if (m < 0.75 * e) return null;
        return { kind, rot, m, at: [top[0] - up[0] * 0.42 * m, top[1] - up[1] * 0.42 * m] };  // (pulled down onto the head a little)
      }
      if (!b.gl) return null;
      return { kind, at: [(e1[0] + e2[0]) / 2, (e1[1] + e2[1]) / 2], rot: Math.atan2(e2[1] - e1[1], e2[0] - e1[0]), m: e };
    }
    function dress(k, kind, tilt = 0.2, extra = 0) {
      const el = ACC[k], w = kind ? accGeom(k, kind, tilt, extra) : null; worn[k] = w; el.innerHTML = '';
      if (!w) return;
      const m = w.m, lw = lay.lw;
      const F = (col = '#fff') => `fill="${col}" stroke="#111" stroke-linejoin="round" stroke-linecap="round" stroke-width="${n3(lw / m)}"`;
      const ln = (d, f = 1) => `<path d="${d}" fill="none" stroke="#111" stroke-linecap="round" stroke-linejoin="round" stroke-width="${n3((lw * f) / m)}"/>`;
      if (kind === 'hat') {
        const band = (f) => { const x = 0.95 * (1 - f), y = -2.3 * f; return `M${n3(-x)} ${n3(y)}Q0 ${n3(y + 0.4 * (1 - f))} ${n3(x)} ${n3(y)}`; };
        const dots = [[-0.42, -0.3], [0, -0.22], [0.42, -0.3], [-0.2, -1.02], [0.2, -1.02], [0, -1.7]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="0.075" fill="#111"/>`).join('');
        el.innerHTML = '<g>' + `<path d="M-0.95 0Q0 0.4 0.95 0L0.07 -2.24Q0 -2.4 -0.07 -2.24Z" ${F(HUE.violet)}/>` + ln(band(0.27)) + ln(band(0.58)) + dots +
          `<circle cx="0" cy="-2.5" r="0.3" ${F(HUE.gold)}/>` + ln('M-0.1 -2.58Q0 -2.68 0.1 -2.58M-0.08 -2.4Q0 -2.34 0.08 -2.4', 0.7) + '</g>';
      } else {
        const starAt = (cx) => 'M' + Array.from({ length: 10 }, (_, i) => { const a = -PI / 2 + (i * PI) / 5, r = i % 2 ? 0.27 : 0.48; return n3(cx + r * Math.cos(a)) + ' ' + n3(r * Math.sin(a)); }).join('L') + 'Z';
        const d = starAt(-0.5) + starAt(0.5) + 'M-0.07 -0.05Q0 -0.13 0.07 -0.05M-0.95 -0.14L-1.22 -0.2M0.95 -0.14L1.22 -0.2';
        // (a gold band with a dark line on both sides, like the arms; the lenses are open)
        el.innerHTML = '<g>' + `<path d="${d}" fill="none" stroke="#111" stroke-linejoin="round" stroke-linecap="round" stroke-width="${n3(0.085 + (2 * lw * 0.8) / m)}"/>` +
          `<path d="${d}" fill="none" stroke="${HUE.gold}" stroke-linejoin="round" stroke-linecap="round" stroke-width="0.085"/></g>`;
      }
    }
    // A gesture says what is worn or carried (res.acc: for photo k its kind, how far it has popped into being (u), where it
    // is from its place on the head (off, on the stage) and how it is tipped (rot)). Drawn in the photo's own layer:
    // under the hands, and moving with the photo.
    function applyAcc(res) {
      for (let k = 0; k < 2; k++) {
        const a = ((res && res.acc) || []).find((x) => x.k === k);
        if (!a || a.u <= 0.01) { if (ACC[k].firstChild) ACC[k].innerHTML = ''; worn[k] = null; continue; }
        const key = a.kind + P[k].b.f + lay.w + cyNow();
        if (!worn[k] || worn[k].key !== key) { dress(k, a.kind, a.tilt, a.extra); if (worn[k]) worn[k].key = key; }
        const w = worn[k]; if (!w) continue;
        let o = a.off || [0, 0], clear = 1;
        if (a.carry) {  // in a hand: it goes where that hand really is, also while the arm is still on its way
          const at = a.carry.arm.at; if (!at) { ACC[k].innerHTML = ''; worn[k] = null; continue; }
          const st = hOff(AT.stem, at.ang, at.mir, at.s), A = loc(k, w.at[0] / lay.w + 0.5, w.at[1] / lay.h + 0.5);
          o = [at.p[0] + st[0] - a.carry.grab[0] - A[0], at.p[1] + st[1] - a.carry.grab[1] - A[1]];
          // (not yet while it would hang down over the words under the stage: the hand brings it up from below the photo)
          clear = c01((lay.vh + lay.foot - (A[1] + o[1] + 0.6 * w.m)) / (0.4 * w.m));
          if (clear <= 0.01) { ACC[k].firstChild.setAttribute('transform', 'scale(0)'); continue; }
        }
        const cs = Math.cos(-P[k].rot), sn = Math.sin(-P[k].rot);
        ACC[k].firstChild.setAttribute('transform', `translate(${f1(w.at[0] + o[0] * cs - o[1] * sn)} ${f1(w.at[1] + o[0] * sn + o[1] * cs)}) rotate(${f1(((w.rot + (a.rot || 0)) * 180) / PI)}) scale(${(w.m * a.u * clear).toFixed(3)})`);
      }
    }

    const IN = 0.6, RET = 0.9, OUT = 0.45, UPS = new Set(['five', 'bump', 'heart', 'wave']);
    // (a photo in the frame its crop was not made for has its arm on the outer side: it can do everything under the
    // photos, but not reach up the gap to the other one's face)
    const INNER = new Set(['boop', 'pat', 'dress']);
    // (a hat or glasses for at least one of the two? with the photos low, as they are for that gesture)
    const canDress = () => { const h = high; high = true; const ok = [0, 1].some((k) => accGeom(k, 'hat', 0.2, 1) || accGeom(k, 'glasses')); high = h; return ok; };
    let run = 0, skip = null;
    const load = (b) => { const im = new Image(); im.src = img(b.f); return im.decode().catch(() => {}); };
    let first = null;  // (the first two, loaded ahead: once the wall is in and the page is idle)
    wall.then(() => (window.requestIdleCallback || setTimeout)(() => { if (!first && !run) { const p = nextPair(); first = { pair: p, ready: Promise.all(p.map(load)) }; } }));
    async function play(my) {
      let { pair, ready } = first || {}; first = null;
      if (!pair) { pair = nextPair(); ready = Promise.all(pair.map(load)); }
      while (my === run) {
        await ready;
        if (my !== run) return;
        newArms();
        pair.forEach((b, k) => { P[k].b = b; P[k].rot = (k ? 1 : -1) * (1 + Math.random() * 2.2) * (PI / 180); G[k].querySelector('image').setAttribute('href', img(b.f)); });
        const next = nextPair(); ready = Promise.all(next.map(load));
        const anyOut = pair.some((b) => b.out), name = draw('m', NAMES, (n) => !(anyOut && INNER.has(n)) && (n !== 'dress' || canDress()) && !(n === 'boop' && pair.some((b) => b.nf)));  // (nf: seen from behind, no nose to boop)
        // (these four can also meet above the photos; and for the hats the photos sit low, so there is room over the heads)
        high = name === 'dress' || (UPS.has(name) && !anyOut && !(name === 'bump' && lay === LAY.tall) && Math.random() < 0.45);
        if (window.__scene) window.__scene(name, high);  // (test hook)
        await scene(my, GEST[name]);
        pair = next;
      }
    }
    // As much as the phone can draw: everything to start with, and if the frames come slower than about 48 a second,
    // one thing less at a time: first the arms' pen wobble, then the frames' wobble being redrawn, then every other frame.
    // (Never more than 60 frames a second, on screens that could show more.)
    let level = 3, gap = 12, lastDraw = 0, boil = true, slow = [];
    const easeOff = () => {
      level--;
      if (level === 2) for (const g of [ink, under, ...ACC]) g.removeAttribute('filter');
      if (level === 1) boil = false;
      if (level === 0) gap = 30;
      if (window.__level) window.__level(level);  // (test hook)
    };
    const due = (now) => {  // (is it time to draw a frame?)
      const dt = now - lastDraw;
      if (dt < gap) return false;
      if (lastDraw && dt < 250 && level > 0) { slow.push(dt); if (slow.length >= 40) { const m = slow.sort((a, b) => a - b)[20]; slow = []; if (m > 21) easeOff(); } }
      lastDraw = now; return true;
    };
    function scene(my, gest) {
      const q = Array.from({ length: 32 }, Math.random), t0 = performance.now();
      let jump = 0;
      applyAcc(null);
      skip = () => { const ta = (performance.now() - t0) / 1000 + jump - IN; if (ta < gest.dur) jump += gest.dur - ta; };
      return new Promise((done) => {
        const tick = (now) => {
          if (my !== run) return done();
          if (!due(now)) return requestAnimationFrame(tick);
          const T = (now - t0) / 1000 + jump, ta = T - IN;
          const ret = c01((ta - gest.dur) / RET), out = c01((ta - gest.dur - RET) / OUT);
          const c = ctx(), t = still.matches ? gest.pose : Math.max(0, ta);
          const mret = 1 - eio(ret), res = ta > 0 || still.matches ? gest.f(c, t, q, mret) : null;
          const sIn = still.matches ? 1 : 0.55 + 0.45 * pop(T / IN);
          for (let k = 0; k < 2; k++) {
            let sq = 0;
            for (const [j, h, amp] of res?.jig || []) if (j === k && t >= h && t - h < 0.6) sq = amp * 0.05 * Math.exp(-(t - h) * 8) * Math.sin((t - h) * 30);
            place(k, sIn * (1 - 0.08 * out), 1 + sq, 1 - sq, Math.min(1, (T / IN) * 1.6) * (1 - out));
          }
          if (res) render(c, res, mret, 1 - ret, now / 1000); else ink.innerHTML = under.innerHTML = '';
          applyAcc(res);
          if (out >= 1) { ink.innerHTML = under.innerHTML = ''; applyAcc(null); skip = null; return done(); }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
    }

    // The ink is redrawn a few times a second with a different wobble, like a hand-drawn animation.
    let seed = 1;
    setInterval(() => { if (!backEl.hidden && !still.matches && boil) (seed = (seed % 4) + 1, turb.forEach((f) => f.setAttribute('seed', seed))); }, 120);

    // turning the card over (the page's button calls this)
    const flipOver = async () => {
      closeAll();
      const turn = (a, b, easing, fill) => card.animate([{ transform: `perspective(1400px) rotateY(${a}deg)` },
        { transform: `perspective(1400px) rotateY(${b}deg)` }], { duration: still.matches ? 1 : 220, easing, fill });
      const out = turn(0, 90, 'ease-in', 'forwards');
      await out.finished;
      const toBack = backEl.hidden;
      front.hidden = toBack; backEl.hidden = !toBack; flip.classList.toggle('on', toBack);
      run++; skip = null;
      if (toBack) play(run); else { ink.innerHTML = under.innerHTML = ''; G.forEach((g) => g.setAttribute('opacity', 0)); }
      const into = turn(-90, 0, 'ease-out'); out.cancel();
      await into.finished;
    };
    svg.addEventListener('click', () => skip?.());
    return flipOver;
  }
  return initBack();
};
