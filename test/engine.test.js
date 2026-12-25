// Every generated level must be winnable and have three yarn balls per cat.
const E = require('../public/engine.js'), assert = require('node:assert/strict');
for (const mode in E.MODES) for (let n = 1; n <= 15; n++) {
  const L = E.make(mode, n), s = E.start(L), need = {};
  for (const c of L.cats) need[c.c] = (need[c.c] || 0) + 3;
  for (const c of L.cols.flat()) need[c]--;
  assert.ok(Object.values(need).every(v => v === 0), `${mode} ${n}: yarn does not match cats`);
  for (const id of L.answer) { assert.equal(E.status(L, s), 'play'); E.play(L, s, s.g.indexOf(id)); }
  assert.equal(E.status(L, s), 'win', `${mode} ${n}: not winnable`);
}
console.log('60 levels, all winnable');
