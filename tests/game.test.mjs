// node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as G from '../js/game.js';
const all = JSON.parse(readFileSync(new URL('../data/scientists.json', import.meta.url)));
const cfg = { duration: 30, difficulty: 1, fields: [1, 2, 3, 4, 5], female: false };

test('datos: 835 científicos con id único y campos completos', () => {
  assert.equal(all.length, 835); assert.equal(new Set(all.map(s => s.id)).size, 835);
  for (const s of all) assert.ok(s.f && s.a && s.e && s.b && s.p && s.u.startsWith('http') && [1, 2, 3].includes(s.l), JSON.stringify(s));
});
test('selección de cartas según los filtros', () => {
  const ids = G.pickCards(all, cfg); assert.equal(new Set(ids).size, 30);
  const by = new Map(all.map(s => [s.id, s])); assert.ok(ids.every(i => by.get(i).l === 1));
  const w = G.pickCards(all, { ...cfg, female: true, difficulty: 3, fields: [4], duration: 40 });
  assert.equal(w.length, 19); assert.ok(w.every(i => by.get(i).g === 'F' && by.get(i).c === 4));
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
test('la pista es gratis en la ronda 1 y vale medio punto en las demás', () => {
  for (const [round, points] of [[1, 1], [2, .5], [3, .5]]) {
    const t = G.Turn.start({ cards: [1, 2], state: { ...G.newState([2, 2]), round } }, 0);
    t.showClue(); t.guessed(); assert.equal(t.score, points); t.guessed(); assert.equal(t.score, points + 1);
    const again = new G.Turn(JSON.parse(JSON.stringify(t))); assert.equal(again.freeClue, round === 1);
  }
});
test('clase de 30: juegan todos los presentes y ningún equipo se queda sin turno', () => {
  const sizes = Array(4).fill(G.CLASS_TEAM), here = G.shuffle(G.allSlots(sizes)).slice(0, 30), seen = new Set(); let s = G.begin(G.newState(sizes), sizes, here);
  assert.equal(G.allSlots(sizes).length, 32);
  for (let i = 0; i < 32; i++) { assert.ok(here.includes(s.active)); seen.add(s.active); s = G.finishTurn(s, sizes, [1], s.turn, {}, { present: here }); }
  assert.equal(seen.size, 30);
});
test('en la ronda 1 se pasa una sola vez', () => {
  const room = { cards: [1, 2, 3], state: G.newState([2, 2]) }; const t = G.Turn.start(room, 0);
  const first = t.current; t.pass(); assert.notEqual(t.current, first); const second = t.current; t.pass(); assert.equal(t.current, second);
  t.guessed(); t.guessed(); t.guessed(); assert.equal(t.score, 3); assert.equal(t.over, 'cards');
});
test('deshacer recupera carta, puntos y pase, también al acabarse las cartas', () => {
  const t = G.Turn.start({ cards: [1, 2], state: G.newState([2, 2]) }, 0), a = t.current;
  assert.equal(t.canUndo, false); t.guessed(); t.undo(1); assert.equal(t.current, a); assert.equal(t.score, 0);
  t.pass(); t.undo(1); assert.equal(t.current, a); assert.ok(t.canPass);
  t.guessed(); t.guessed(); assert.equal(t.over, 'cards'); t.undo(1); assert.equal(t.over, null); assert.equal(t.score, 1);
  t.foul(); t.tick(31000); assert.equal(t.over, 'time'); assert.equal(t.canUndo, false);
});
test('tras el tiempo se puede corregir el último acierto, sin volver a jugar', () => {
  const t = G.Turn.start({ cards: [1, 2], state: G.newState([2, 2]) }, 0); t.guessed(); t.tick(31000); t.undo(32000); assert.equal(t.over, 'time'); assert.equal(t.score, 0);
});
test('falta: no puntúa, la carta vuelve al mazo y cuenta como difícil', () => {
  const t = G.Turn.start({ cards: [1, 2], state: G.newState([2, 2]) }, 0), a = t.current; t.foul();
  assert.equal(t.score, 0); assert.equal(t.deck.at(-1), a); assert.deepEqual(t.hard, [a]);
  const s = G.finishTurn(G.newState([2, 2]), [2, 2], [1, 2], 0, {}, { hard: t.hard }); assert.deepEqual(G.hardest(s), [a]);
});
test('tiempo de turno configurable', () => {
  const t = G.Turn.start({ cards: [1], cfg: { seconds: 60 }, state: G.newState([2, 2]) }, 0); assert.equal(t.tick(59999), null); assert.equal(t.tick(60000), 'time');
});
test('al menos una cuarta parte de científicas', () => {
  const by = new Map(all.map(s => [s.id, s]));
  for (const difficulty of [1, 2, 3]) for (const duration of [20, 30, 40]) for (let k = 0; k < 40; k++) {
    const ids = G.pickCards(all, { ...cfg, difficulty, duration });
    assert.equal(new Set(ids).size, duration); assert.ok(ids.filter(i => by.get(i).g === 'F').length >= duration / 4);
  }
});
test('la revancha no repite cartas si hay otras', () => {
  const one = G.pickCards(all, cfg), two = G.pickCards(all, cfg, one); assert.equal(two.length, 30); assert.ok(!two.some(i => one.includes(i)));
  const few = { ...cfg, fields: [1] }, a = G.pickCards(all, few); assert.equal(G.pickCards(all, few, a).length, a.length);
});
test('empezar sin todos y saltar los puestos vacíos', () => {
  const sizes = [2, 3], here = ['1_2', '2_1', '2_3']; assert.equal(G.begin(G.newState(sizes), sizes, ['1_1']), undefined);
  let s = G.begin(G.newState(sizes), sizes, here); assert.ok(s.started); const seq = [s.active];
  for (let i = 0; i < 5; i++) { s = G.finishTurn(s, sizes, [1], s.turn, {}, { present: here }); seq.push(s.active); }
  assert.deepEqual(seq, ['1_2', '2_1', '1_2', '2_3', '1_2', '2_1']);
  assert.equal(G.finishTurn(s, sizes, [1], s.turn, {}, { present: ['1_2'] }).active, '1_2');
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
      for (let i = 0; i < 8 && !t.over; i++) { const r = Math.random(); if (r < .3) t.showClue(); if (r < .5) t.guessed(); else if (r < .6) t.foul(); else if (r < .7) t.undo(0); else t.pass(); }
      if (!t.over) t.tick(31000);
      s = G.finishTurn(s, sizes, cards, s.turn, t.points);
    }
    for (const r of ['r1', 'r2', 'r3']) { const x = Object.values(s.scores).reduce((a, q) => a + q[r], 0); assert.ok(x <= cards.length && x >= cards.length / 2); }
    assert.ok(G.winners(s.scores).length >= 1);
  }
});
