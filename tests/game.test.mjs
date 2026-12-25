// node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as G from '../js/game.js';
const all = JSON.parse(readFileSync(new URL('../data/scientists.json', import.meta.url)));
const cfg = { duration: 30, difficulty: 1, fields: [1, 2, 3, 4, 5], female: false };

test('datos: 835 científicos con id único y campos completos', () => {
  assert.equal(all.length, 835); assert.equal(new Set(all.map(s => s.id)).size, 835);
  for (const s of all) assert.ok(s.f && s.a && s.b && s.p && s.u.startsWith('http') && [1, 2, 3].includes(s.l), JSON.stringify(s));
});
test('selección de cartas según los filtros', () => {
  const ids = G.pickCards(all, cfg); assert.equal(new Set(ids).size, 30);
  const by = new Map(all.map(s => [s.id, s])); assert.ok(ids.every(i => by.get(i).l === 1));
  const w = G.pickCards(all, { ...cfg, female: true, difficulty: 3, fields: [4], duration: 40 });
  assert.equal(w.length, 18); assert.ok(w.every(i => by.get(i).g === 'F' && by.get(i).c === 4));
});
test('orden de turnos con equipos desiguales', () => {
  const sizes = [2, 3]; let s = G.newState(sizes); const seq = [s.active];
  for (let i = 0; i < 7; i++) { s = G.finishTurn(s, sizes, [1], s.turn); seq.push(s.active); }
  assert.deepEqual(seq, ['1_1', '2_1', '1_2', '2_2', '1_1', '2_3', '1_2', '2_1']);
});
test('un turno no se puede cerrar dos veces', () => {
  const s = G.finishTurn(G.newState([2, 2]), [2, 2], [1, 2], 0, { 1: 1 });
  assert.equal(s.scores.t1.r1, 1); assert.equal(G.finishTurn(s, [2, 2], [1, 2], 0, { 1: 1 }), undefined);
});
test('pista = medio punto; en la ronda 1 no se pasa', () => {
  const room = { cards: [1, 2], state: G.newState([2, 2]) }; const t = G.Turn.start(room, 0);
  const first = t.current; t.pass(); assert.equal(t.current, first);
  t.showClue(); t.guessed(); assert.equal(t.score, .5); t.guessed(); assert.equal(t.score, 1.5); assert.equal(t.over, 'cards');
});
test('pasar y recuperar una carta no borra la pista consultada', () => {
  const st = { ...G.newState([2, 2]), round: 2 }; const t = G.Turn.start({ cards: [1], state: st }, 0);
  t.showClue(); t.pass(); t.guessed(); assert.equal(t.score, .5);
});
test('300 partidas aleatorias completas', () => {
  for (let k = 0; k < 300; k++) {
    const sizes = Array.from({ length: 2 + k % 3 }, () => 2 + Math.floor(Math.random() * 3)), cards = G.pickCards(all, { ...cfg, duration: 20 + 10 * (k % 3) });
    let s = G.newState(sizes), n = 0;
    while (s.phase !== 'end') {
      assert.ok(++n < 5000);
      s = G.startTurn(s, s.turn); const t = G.Turn.start({ cards, state: s }, 0);
      for (let i = 0; i < 8 && !t.over; i++) { const r = Math.random(); if (r < .3) t.showClue(); if (r < .5) t.guessed(); else t.pass(); }
      if (!t.over) t.tick(31000);
      s = G.finishTurn(s, sizes, cards, s.turn, t.points);
    }
    for (const r of ['r1', 'r2', 'r3']) { const x = Object.values(s.scores).reduce((a, q) => a + q[r], 0); assert.ok(x <= cards.length && x >= cards.length / 2); }
    assert.ok(G.winners(s.scores).length >= 1);
  }
});
