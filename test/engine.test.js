// Every generated level must be winnable and have three yarn balls per cat.
const E = require('../public/engine.js'), assert = require('node:assert/strict');
for (const mode in E.MODES) for (let n = 1; n <= 15; n++) {
  const L = E.make(mode, n), s = E.start(L), need = {};
  for (const c of L.cats) need[c.c] = (need[c.c] || 0) + 3;
  for (const c of L.cols.flat()) need[c]--;
  assert.ok(Object.values(need).every(v => v === 0), `${mode} ${n}: yarn does not match cats`);
  for (const id of L.answer) { assert.equal(E.status(L, s), 'play'); E.play(L, s, s.g.indexOf(id)); }
  assert.equal(E.status(L, s), 'win', `${mode} ${n}: not winnable`);
  // Very hard ties yarn balls together. Both ends of a knot must be in different columns.
  const knots = (L.knots || []).length, most = E.MODES[mode].knots || 0;
  assert.ok(knots <= most && (!most || knots > 0), `${mode} ${n}: wrong number of knots`);
  for (const [c1, , c2] of L.knots || []) assert.notEqual(c1, c2);
}
console.log('60 levels, all winnable');
