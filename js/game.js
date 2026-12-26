// Reglas del juego. Funciones puras: sin pantalla ni red, para poder probarlas solas.
export const TURN_SECONDS = 30;
export const ROUNDS = 3;
export const ROOM_LIFE_MS = 12 * 3600 * 1000;
export const CLASS_TEAM = 8;      // alumnos por equipo en el modo clase (con 4 equipos, 32)
export const MIN_CARDS = 5;       // cartas que han de quedar si quien dirige quita personajes
export const MIN_WOMEN = .25;     // parte mínima de científicas en cada partida, si el filtro las tiene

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

// `avoid`: cartas ya jugadas, que en la revancha solo se repiten si no hay otras.
export function pickCards(scientists, cfg, avoid = []) {
  const used = new Set(avoid), pool = candidates(scientists, cfg);
  const sorted = [...shuffle(pool.filter(s => !used.has(s.id))), ...shuffle(pool.filter(s => used.has(s.id)))];
  const picked = sorted.slice(0, cfg.duration), rest = sorted.slice(cfg.duration).filter(s => s.g === 'F');
  let missing = Math.ceil(picked.length * MIN_WOMEN) - picked.filter(s => s.g === 'F').length;
  for (let i = picked.length - 1; i >= 0 && missing > 0 && rest.length; i--) {
    if (picked[i].g !== 'F') { picked[i] = rest.shift(); missing--; }
  }
  return shuffle(picked).map(s => s.id);
}

export function newState(sizes, { team = 1, game = 1, turn = 0 } = {}) {
  const scores = {}, last = {};
  sizes.forEach((_, t) => { scores[`t${t + 1}`] = { r1: 0, r2: 0, r3: 0 }; last[`t${t + 1}`] = 0; });
  return { game, round: 1, turn, active: slotKey(team, 1), phase: 'ready', scores, last };
}
export const randomTeam = sizes => 1 + Math.floor(Math.random() * sizes.length);

export const isResolved = (state, id) => !!(state.resolved && state.resolved[`c${id}`]);
export const pending = (cards, state) => cards.filter(id => !isResolved(state, id));

// Primer puesto ocupado del equipo a partir del último que jugó. `present`: puestos ocupados (o null = todos).
function nextInTeam(state, sizes, team, present) {
  for (let i = 0; i < sizes[team - 1]; i++) {
    const k = slotKey(team, (state.last[`t${team}`] + i) % sizes[team - 1] + 1);
    if (!present || present.includes(k)) return k;
  }
}
export function nextActive(state, sizes, present = null) {
  const from = parseSlot(state.active).team;
  for (let i = 1; i <= sizes.length; i++) {
    const k = nextInTeam(state, sizes, (from + i - 1) % sizes.length + 1, present);
    if (k) return k;
  }
  return nextActive(state, sizes);          // no queda nadie: se sigue el orden normal
}

export const emptyTeams = (sizes, present) => sizes.map((_, i) => i + 1).filter(n => !present.some(k => parseSlot(k).team === n));
// El anfitrión empieza aunque falte gente: si quien abría no está, abre otra persona de su equipo.
export function begin(state, sizes, present) {
  if (state.started || state.phase !== 'ready' || emptyTeams(sizes, present).length) return undefined;
  return { ...state, started: true, active: present.includes(state.active) ? state.active : nextInTeam(state, sizes, parseSlot(state.active).team, present) };
}

export function startTurn(state, expectedTurn) {
  if (state.turn !== expectedTurn || state.phase !== 'ready') return undefined;
  return { ...state, phase: 'playing' };
}

// Cierra el turno `expectedTurn`. `points` es { idCientífico: 1 | 0.5 }; `hard`, las cartas que costaron.
// Devuelve undefined si el turno ya lo había cerrado otro (nunca se puntúa dos veces).
export function finishTurn(state, sizes, cards, expectedTurn, points = {}, { hard = [], present = null, skipped = false } = {}) {
  if (state.turn !== expectedTurn || state.phase === 'end') return undefined;
  const { team, player } = parseSlot(state.active);
  const s = structuredClone(state);
  const resolved = { ...(s.resolved || {}) }, won = {};
  let gained = 0;
  for (const [id, p] of Object.entries(points)) {
    if (!cards.includes(Number(id)) || resolved[`c${id}`]) continue;
    resolved[`c${id}`] = true;
    won[`c${id}`] = p === 0.5 ? 0.5 : 1;
    gained += won[`c${id}`];
  }
  for (const id of hard) if (cards.includes(id)) (s.hard ||= {})[`c${id}`] = Math.min(99, (s.hard[`c${id}`] || 0) + 1);
  if (skipped) delete s.prev; else s.prev = { slot: s.active, round: s.round, points: gained, cards: won };
  s.scores[`t${team}`][`r${s.round}`] += gained;
  s.last[`t${team}`] = player;
  s.active = nextActive(s, sizes, present);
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
// Personajes que más se resistieron (pasados, con falta, con pista o sin acertar a tiempo), de más a menos.
export const hardest = (state, n = 3) => Object.entries(state.hard || {}).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k]) => Number(k.slice(1)));

// Mazo de un turno: vive solo en el móvil de quien juega.
export class Turn {
  constructor(data) { Object.assign(this, data); }
  static start(room, now) {
    return new Turn({
      turn: room.state.turn, round: room.state.round, deck: shuffle(pending(room.cards, room.state)),
      points: {}, clue: {}, missed: {}, passes: 0, history: [], endsAt: now + (room.cfg?.seconds || TURN_SECONDS) * 1000, over: null
    });
  }
  get current() { return this.deck[0]; }
  get score() { return Object.values(this.points).reduce((a, b) => a + b, 0); }
  get hits() { return Object.keys(this.points).length; }
  // En la ronda 1 la pista es gratis: es cuando se conoce a los personajes.
  get freeClue() { return this.round === 1; }
  // En la ronda 1 solo se puede pasar una vez por turno, para no atascarse con un personaje.
  get canPass() { return this.round > 1 || this.passes < 1; }
  // Acabado el tiempo solo se puede corregir un acierto marcado por error.
  get canUndo() { return this.history.length > 0 && (this.over !== 'time' || this.history.at(-1).what === 'guessed'); }
  get hard() {
    const ids = new Set([...Object.keys(this.missed), ...Object.keys(this.clue)].map(Number));
    if (this.over === 'time' && this.deck.length) ids.add(this.current);
    return [...ids];
  }
  #save(what) {
    this.history.push({ what, deck: [...this.deck], points: { ...this.points }, missed: { ...this.missed }, passes: this.passes });
    if (this.history.length > 8) this.history.shift();
  }
  #toBack() { this.missed[this.current] = true; this.deck.push(this.deck.shift()); }
  showClue() { if (this.deck.length) this.clue[this.current] = true; }
  guessed() {
    if (this.over || !this.deck.length) return;
    this.#save('guessed');
    this.points[this.current] = this.clue[this.current] && !this.freeClue ? 0.5 : 1;
    this.deck.shift();
    if (!this.deck.length) this.over = 'cards';
  }
  pass() { if (!this.over && this.canPass) { this.#save('pass'); this.passes++; this.#toBack(); } }
  // Falta: se ha dicho el nombre o se ha hablado en la mímica. La carta vuelve al mazo sin puntuar.
  foul() { if (!this.over) { this.#save('foul'); this.#toBack(); } }
  undo(now) {
    if (!this.canUndo) return;
    const { what, ...before } = this.history.pop();
    Object.assign(this, before);
    if (this.over === 'cards') this.over = now >= this.endsAt ? 'time' : null;
  }
  tick(now) { if (!this.over && now >= this.endsAt) this.over = 'time'; return this.over; }
}
