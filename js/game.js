// Reglas del juego. Funciones puras: sin pantalla ni red, para poder probarlas solas.
export const TURN_SECONDS = 30;
export const ROUNDS = 3;
export const ROOM_LIFE_MS = 12 * 3600 * 1000;

export const slotKey = (team, player) => `${team}_${player}`;
export const parseSlot = key => { const [team, player] = key.split('_').map(Number); return { team, player }; };

export function allSlots(sizes) {
  return sizes.flatMap((n, t) => Array.from({ length: n }, (_, p) => slotKey(t + 1, p + 1)));
}

export function shuffle(list, rnd = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// La dificultad es acumulativa: "difícil" incluye también las fáciles y las medias.
export const candidates = (scientists, cfg) => scientists.filter(s =>
  s.l <= cfg.difficulty && cfg.fields.includes(s.c) && (!cfg.female || s.g === 'F'));

export const pickCards = (scientists, cfg) =>
  shuffle(candidates(scientists, cfg)).slice(0, cfg.duration).map(s => s.id);

export function newState(sizes) {
  const scores = {}, last = {};
  sizes.forEach((_, t) => { scores[`t${t + 1}`] = { r1: 0, r2: 0, r3: 0 }; last[`t${t + 1}`] = 0; });
  return { round: 1, turn: 0, active: '1_1', phase: 'ready', scores, last };
}

export const isResolved = (state, id) => !!(state.resolved && state.resolved[`c${id}`]);
export const pending = (cards, state) => cards.filter(id => !isResolved(state, id));

export function nextActive(state, sizes) {
  const team = parseSlot(state.active).team % sizes.length + 1;
  return slotKey(team, state.last[`t${team}`] % sizes[team - 1] + 1);
}

export function startTurn(state, expectedTurn) {
  if (state.turn !== expectedTurn || state.phase !== 'ready') return undefined;
  return { ...state, phase: 'playing' };
}

// Cierra el turno `expectedTurn`. `points` es { idCientífico: 1 | 0.5 }.
// Devuelve undefined si el turno ya lo había cerrado otro (nunca se puntúa dos veces).
export function finishTurn(state, sizes, cards, expectedTurn, points = {}) {
  if (state.turn !== expectedTurn || state.phase === 'end') return undefined;
  const { team, player } = parseSlot(state.active);
  const s = structuredClone(state);
  const resolved = { ...(s.resolved || {}) };
  let gained = 0;
  for (const [id, p] of Object.entries(points)) {
    if (!cards.includes(Number(id)) || resolved[`c${id}`]) continue;
    resolved[`c${id}`] = true;
    gained += p === 0.5 ? 0.5 : 1;
  }
  s.scores[`t${team}`][`r${s.round}`] += gained;
  s.last[`t${team}`] = player;
  s.active = nextActive(s, sizes);
  s.turn += 1;
  s.phase = 'ready';
  s.resolved = resolved;
  if (pending(cards, s).length === 0) {
    delete s.resolved;
    if (s.round === ROUNDS) s.phase = 'end';
    else s.round += 1;
  }
  return s;
}

export const total = score => score.r1 + score.r2 + score.r3;
export function winners(scores) {
  const max = Math.max(...Object.values(scores).map(total));
  return Object.keys(scores).filter(t => total(scores[t]) === max).map(t => Number(t.slice(1)));
}

// Mazo de un turno: vive solo en el móvil de quien juega.
export class Turn {
  constructor(data) { Object.assign(this, data); }
  static start(room, now) {
    return new Turn({
      turn: room.state.turn, round: room.state.round, deck: shuffle(pending(room.cards, room.state)),
      points: {}, clue: {}, endsAt: now + TURN_SECONDS * 1000, over: null
    });
  }
  get current() { return this.deck[0]; }
  get score() { return Object.values(this.points).reduce((a, b) => a + b, 0); }
  get canPass() { return this.round > 1; }
  showClue() { if (this.deck.length) this.clue[this.current] = true; }
  guessed() {
    if (this.over || !this.deck.length) return;
    this.points[this.current] = this.clue[this.current] ? 0.5 : 1;
    this.deck.shift();
    if (!this.deck.length) this.over = 'cards';
  }
  pass() { if (!this.over && this.canPass) this.deck.push(this.deck.shift()); }
  tick(now) { if (!this.over && now >= this.endsAt) this.over = 'time'; return this.over; }
}
