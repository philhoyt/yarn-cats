// Rules, level generator and solver. No drawing code in here.
(function (root) {
  const COLS = 4, NEED = 3, EMPTY = -1, WALL = -2;
  const MODES = {
    cozy:   { label: 'Cozy',      w: 6, h: 4, colors: 5,  tight: 3, crowd: .5, loops: 0, sleep: 0, boxes: 0, walls: 0, goal: [.55, .9] },
    tricky: { label: 'Tricky',    w: 7, h: 5, colors: 7,  tight: 4, crowd: .85, loops: 1, sleep: 2, boxes: 0, walls: 2, goal: [.2, .45] },
    hard:   { label: 'Hard',      w: 7, h: 6, colors: 8,  tight: 5, crowd: .95, loops: 1, sleep: 4, boxes: 3, walls: 3, goal: [.04, .15] },
    very:   { label: 'Very hard', w: 7, h: 7, colors: 10, tight: 6, crowd: 1.1, loops: 2, sleep: 5, boxes: 5, walls: 5, goal: [0, .02], knots: 6, keen: .04, v: 2 }
  };
  function rng(seed) {
    let a = 2166136261;
    for (const c of String(seed)) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const start = L => ({ g: L.grid.slice(), t: Array(7).fill(null), p: Array(COLS).fill(0), m: 0, left: L.cats.length });
  const clone = s => ({ g: s.g.slice(), t: s.t.map(x => x && { id: x.id, n: x.n }), p: s.p.slice(), m: s.m, left: s.left });

  // A cat has a clear path if it touches the top edge or an empty cell that leads there.
  function open(L, s) {
    const { w, h } = L, g = s.g, seen = new Uint8Array(w * h), out = [], q = [];
    const visit = i => {
      if (seen[i]) return;
      seen[i] = 1;
      if (g[i] === EMPTY) q.push(i); else if (g[i] >= 0) out.push(i);
    };
    for (let x = 0; x < w; x++) visit(x);
    while (q.length) {
      const i = q.pop(), x = i % w;
      if (x) visit(i - 1);
      if (x < w - 1) visit(i + 1);
      if (i >= w) visit(i - w);
      if (i < w * (h - 1)) visit(i + w);
    }
    return out;
  }
  const asleep = (L, s, id) => L.cats[id].wake > s.m;
  const playable = (L, s) => open(L, s).filter(i => !asleep(L, s, s.g[i]));

  // A knotted yarn ball stays put until the ball it is tied to has also reached the front of its column.
  const locked = (L, s, c) => { const k = L.tie && L.tie[c][s.p[c]]; return !!k && s.p[k[0]] < k[1]; };

  // Mutates s. ev (optional) collects what happened, for the animation.
  function play(L, s, cell, ev) {
    const id = s.g[cell], slot = s.t.indexOf(null);
    s.g[cell] = EMPTY; s.t[slot] = { id, n: 0 }; s.m++;
    if (ev) ev.push({ k: 'sit', id, slot });
    for (const lp of L.loops) {
      const last = s.g[lp[3]];
      for (let k = 3; k > 0; k--) s.g[lp[k]] = s.g[lp[k - 1]];
      s.g[lp[0]] = last;
    }
    for (let again = true; again;) {
      again = false;
      for (let c = 0; c < COLS; c++) {
        const ball = L.cols[c][s.p[c]];
        if (ball === undefined || locked(L, s, c)) continue;
        let best = -1;
        s.t.forEach((x, i) => { if (x && L.cats[x.id].c === ball && (best < 0 || x.n > s.t[best].n)) best = i; });
        if (best < 0) continue;
        const x = s.t[best];
        x.n++; s.p[c]++; again = true;
        if (ev) ev.push({ k: 'pull', col: c, id: x.id, slot: best });
        if (x.n === NEED) { s.t[best] = null; s.left--; if (ev) ev.push({ k: 'go', id: x.id, slot: best }); }
      }
    }
    return s;
  }
  function status(L, s) {
    if (!s.left) return 'win';
    if (!s.t.includes(null)) return 'full';
    if (s.g.some(v => v >= 0) && !playable(L, s).length) return 'stuck';
    return 'play';
  }

  // Beam search. Returns a list of cat ids that wins from s, or null.
  function solve(L, s0, width) {
    let beam = [{ s: clone(s0), path: null }];
    if (!s0.left) return [];
    for (let d = 0; d <= L.cats.length; d++) {
      const next = new Map();
      for (const b of beam) for (const i of playable(L, b.s)) {
        const id = b.s.g[i], s = play(L, clone(b.s), i), st = status(L, s), path = { id, up: b.path };
        if (st === 'win') { const o = []; for (let p = path; p; p = p.up) o.push(p.id); return o.reverse(); }
        if (st !== 'play') continue;
        const key = s.g.join() + s.t.map(x => x ? x.id + ':' + x.n : '').sort().join();
        if (next.has(key)) continue;
        let used = 0, owed = 0;
        for (const x of s.t) if (x) { used++; owed += NEED - x.n; }
        next.set(key, { s, path, v: used * 2 + owed - playable(L, s).length * .15 });
      }
      if (!next.size) return null;
      beam = [...next.values()].sort((a, b) => a.v - b.v).slice(0, width || 80);
    }
    return null;
  }

  // How often a casual player wins: takes a cat that matches right now if there is one.
  function casual(L, r, n) {
    let wins = 0;
    for (let k = 0; k < n; k++) {
      const s = start(L);
      let st = status(L, s);
      while (st === 'play') {
        const front = L.cols.map((c, i) => locked(L, s, i) ? -1 : c[s.p[i]]);
        let best = -1, bv = -1;
        for (const i of playable(L, s)) {
          const c = L.cats[s.g[i]].c, v = front.filter(f => f === c).length + r() * .9;
          if (v > bv) { bv = v; best = i; }
        }
        play(L, s, best); st = status(L, s);
      }
      if (st === 'win') wins++;
    }
    return wins / n;
  }

  // How often a careful player wins: looks one move ahead and keeps cushions free, but sometimes misjudges.
  function careful(L, r, n) {
    let wins = 0;
    for (let k = 0; k < n; k++) {
      let s = start(L), st = 'play';
      while (st === 'play') {
        let best = null, bv = Infinity, bst = '';
        for (const i of playable(L, s)) {
          const q = play(L, clone(s), i), qs = status(L, q); let v = r() * 1.5;
          if (qs === 'win') v -= 100; else if (qs !== 'play') v += 100;
          for (const x of q.t) if (x) v += 2 + NEED - x.n;
          if (v < bv) { bv = v; best = q; bst = qs; }
        }
        s = best; st = bst;
      }
      if (st === 'win') wins++;
    }
    return wins / n;
  }

  function attempt(M, r) {
    const { w, h } = M, N = w * h, int = n => Math.floor(r() * n), grid = Array(N).fill(EMPTY), loops = [], inLoop = new Set();
    for (let t = 0; loops.length < M.loops && t < 40; t++) {
      const x = int(w - 1), y = int(Math.min(h - 1, 4)), i = y * w + x, c = [i, i + 1, i + w + 1, i + w];
      if (c.some(v => inLoop.has(v))) continue;
      loops.push(c); c.forEach(v => inLoop.add(v));
    }
    for (let k = 0; k < M.walls;) { const i = w + int(N - w); if (grid[i] !== WALL && !inLoop.has(i)) grid[i] = WALL; k++; }
    const cells = []; grid.forEach((v, i) => { if (v !== WALL) cells.push(i); });
    const bag = cells.map((_, i) => i % M.colors);
    for (let i = bag.length - 1; i > 0; i--) { const j = int(i + 1); [bag[i], bag[j]] = [bag[j], bag[i]]; }
    const cats = cells.map((i, id) => { grid[i] = id; return { c: bag[id], wake: 0, box: false }; });
    const plain = cells.map((i, id) => id).filter(id => cells[id] >= w && !inLoop.has(cells[id]));
    const take = () => plain.length ? plain.splice(int(plain.length), 1)[0] : -1;
    for (let k = 0; k < M.sleep; k++) { const id = take(); if (id >= 0) cats[id].wake = 5 + int(Math.floor(cats.length * .55)); }
    for (let k = 0; k < M.boxes; k++) { const id = take(); if (id >= 0) cats[id].box = true; }

    // Pick a legal order first, then lay the yarn so that this order wins.
    const L = { w, h, grid, cats, loops, cols: [[], [], [], []] }, s = start(L), order = [];
    if (M.knots) { L.tie = [[], [], [], []]; L.knots = []; }
    while (order.length < cats.length) {
      const o = playable(L, s); if (!o.length) return null;
      const i = o[int(o.length)]; order.push(s.g[i]);
      play(L, s, i); s.t.fill(null);
    }
    // A knot starts on one ball and ends a few balls later in another column. Until then that cat has to wait on its cushion.
    const seat = [], total = cats.length * NEED, due = Array.from({ length: M.knots || 0 }, (_, q) => Math.floor(total * (q + .5 + r() * .6) / (M.knots + .7)));
    let k = 0, last = -1, laid = 0, hold = null;
    while (k < order.length || seat.length) {
      const hungry = hold ? seat.filter(v => v.n < NEED) : seat;
      if (k < order.length && seat.length < M.tight && (!hungry.length || r() < M.crowd)) { seat.push({ id: order[k++], n: 0 }); continue; }
      if (!hungry.length) return null;
      // Feeding the seated cats evenly keeps more cushions busy, which is what makes a level hard.
      const low = Math.min(...hungry.map(v => v.n)), even = hungry.filter(v => v.n === low);
      const x = r() < M.crowd - .2 ? even[int(even.length)] : hungry[int(hungry.length)], c = cats[x.id].c;
      const lens = L.cols.map((q, i) => hold && hold.col === i ? Infinity : q.length + r() * 3 + (i === last ? 1 : 0));
      last = lens.indexOf(Math.min(...lens));
      const at = L.cols[last].length; L.cols[last].push(c); x.n++; laid++;
      if (hold && --hold.wait <= 0) {
        L.tie[hold.col][hold.at] = [last, at]; L.tie[last][at] = [hold.col, hold.at]; L.knots.push([hold.col, hold.at, last, at]);
        const h = hold.cat; hold = null; if (h.n === NEED && h !== x) seat.splice(seat.indexOf(h), 1);
      } else if (!hold && due.length && laid >= due[0] && order.length - k > 2 && at > 0) { due.shift(); hold = { col: last, at, cat: x, wait: 3 + int(5) }; }
      if (x.n === NEED && !(hold && hold.cat === x)) seat.splice(seat.indexOf(x), 1);
    }
    if (hold) return null;
    const chk = start(L);
    for (const id of order) { if (status(L, chk) !== 'play') return null; play(L, chk, chk.g.indexOf(id)); }
    if (status(L, chk) !== 'win') return null;
    L.answer = order;
    return L;
  }
  const wins = L => {
    const s = start(L);
    for (const id of L.answer) { if (status(L, s) !== 'play') return false; play(L, s, s.g.indexOf(id)); }
    return status(L, s) === 'win';
  };
  // Start from the hardest of a few levels, then swap yarn balls until casual play wins as rarely as the mode wants.
  const KEEN_CHECKS = 40;
  function make(mode, seed) {
    const M = MODES[mode], r = rng(mode + '/' + seed), int = n => Math.floor(r() * n);
    const miss = e => e < M.goal[0] ? M.goal[0] - e : e > M.goal[1] ? e - M.goal[1] : 0;
    let best = null;
    const score = L => { L.ease = casual(L, r, 40); return L.score = miss(L.ease); };
    const shuffled = () => {
      const cols = best.cols.map(c => c.slice());
      for (let q = 1 + int(4); q--;) {
        const a = cols[int(COLS)], b = cols[int(COLS)], i = int(a.length), j = Math.min(b.length - 1, Math.max(0, i + int(13) - 6));
        [a[i], b[j]] = [b[j], a[i]];
      }
      const L = { ...best, cols };
      return wins(L) ? L : null;
    };
    for (let n = 0, t = 0; n < 6 && t < 400; t++) {
      const L = attempt(M, r); if (!L) continue;
      n++; if (score(L) < (best ? best.score : Infinity)) best = L;
    }
    for (let k = 0; k < 260 && best.score; k++) {
      const L = shuffled();
      if (L && score(L) <= best.score) best = L;
    }
    // Then keep swapping until a careful player rarely wins either. This costs more to measure, so it gets a budget.
    if (M.keen !== undefined) {
      best.sharp = careful(best, r, 16);
      for (let k = 0, checks = 0; k < 400 && checks < KEEN_CHECKS && best.sharp > M.keen; k++) {
        const L = shuffled(); if (!L || score(L) > best.score) continue;
        checks++; L.sharp = careful(L, r, 16);
        if (L.sharp <= best.sharp) best = L;
      }
    }
    best.mode = mode; best.seed = seed; best.v = M.v || 1;
    return best;
  }
  const api = { COLS, NEED, EMPTY, WALL, MODES, start, clone, open, playable, asleep, locked, play, status, solve, make, casual, careful, rng };
  if (typeof module !== 'undefined') module.exports = api; else root.Engine = api;
})(this);
// When loaded as a worker, make levels and find hints off the main thread.
if (typeof document === 'undefined' && typeof self !== 'undefined' && typeof postMessage === 'function') {
  self.onmessage = e => {
    const { id, mode, seed, L, s } = e.data, E = self.Engine;
    postMessage({ id, out: L ? E.solve(L, s, 80) || E.solve(L, s, 400) : E.make(mode, seed) });
  };
}
