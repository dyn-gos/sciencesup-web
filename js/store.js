// Acceso a las partidas. Dos implementaciones con la misma interfaz:
//  - FirebaseStore: la real, sincroniza los móviles con Firebase Realtime Database.
//  - LocalStore: modo de prueba, sincroniza pestañas del mismo navegador.
import { ROOM_LIFE_MS } from './game.js';

const randomCode = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e6).padStart(6, '0');

export async function createStore(config) {
  const store = config ? new FirebaseStore(config) : new LocalStore();
  await store.init();
  return store;
}

class LocalStore {
  demo = true;
  async init() {
    this.uid = sessionStorage.getItem('uid') || crypto.randomUUID();
    sessionStorage.setItem('uid', this.uid);
    this.listeners = new Map();
    addEventListener('storage', e => { if (e.key?.startsWith('room:')) this.#emit(e.key.slice(5)); });
  }
  #get(code) { return JSON.parse(localStorage.getItem('room:' + code)); }
  #set(code, room) {
    if (room) localStorage.setItem('room:' + code, JSON.stringify(room)); else localStorage.removeItem('room:' + code);
    this.#emit(code);
  }
  #emit(code) { this.listeners.get(code)?.(this.#get(code)); }
  now() { return Date.now(); }
  onConnection(cb) { cb(true); }
  async create(room, code = randomCode()) {
    for (const k of Object.keys(localStorage)) {
      if (k.startsWith('room:') && JSON.parse(localStorage.getItem(k)).created < Date.now() - ROOM_LIFE_MS) localStorage.removeItem(k);
    }
    this.#set(code, { ...room, host: this.uid, created: Date.now() });
    return code;
  }
  async get(code) { return this.#get(code); }
  watch(code, cb) {
    this.listeners.set(code, cb);
    queueMicrotask(() => this.#emit(code));
    return () => this.listeners.delete(code);
  }
  async join(code, slot, name) {
    const room = this.#get(code);
    if (!room?.slots[slot] || room.players?.[slot]) return false;
    (room.players ||= {})[slot] = { uid: this.uid, name };
    this.#set(code, room);
    return true;
  }
  async release(code, slot) { const r = this.#get(code); if (r) { delete r.players[slot]; this.#set(code, r); } }
  async update(code, fn) {
    const r = this.#get(code), s = r && fn(r.state);
    if (s) this.#set(code, { ...r, state: s });
    return !!s;
  }
  async remove(code) { this.#set(code, null); }
  #patch(code, values) { const r = this.#get(code); if (r) this.#set(code, { ...r, ...values }); }
  async setLive(code, live) { this.#patch(code, { live }); }
  async rematch(code, cards, state) { this.#patch(code, { cards, state, live: null }); }
  async setCards(code, cards) { this.#patch(code, { cards }); }
  async claimHost(code) { this.#patch(code, { host: this.uid }); }
  presence(code, slot) {
    const mark = off => { const r = this.#get(code); if (r?.players?.[slot]?.uid === this.uid) this.#patch(code, { online: { ...r.online, [this.uid]: { slot, off } } }); };
    const gone = () => mark(Date.now());
    addEventListener('pagehide', gone); queueMicrotask(() => mark(0));
    return () => { removeEventListener('pagehide', gone); gone(); };
  }
}
// Partida en un solo móvil: siempre se guarda en el propio aparato, con o sin Firebase.
export async function createLocalStore() { const s = new LocalStore(); await s.init(); return s; }

class FirebaseStore {
  demo = false;
  constructor(config) { this.config = config; }
  async init() {
    const [app, auth, db] = await Promise.all([
      import('./vendor/firebase-app.js'), import('./vendor/firebase-auth.js'), import('./vendor/firebase-database.js')
    ]);
    this.f = db;
    const a = app.initializeApp(this.config);
    this.db = db.getDatabase(a);
    const au = auth.getAuth(a);
    await au.authStateReady();                 // recupera la identidad anónima de la última visita
    this.uid = (au.currentUser || (await auth.signInAnonymously(au)).user).uid;
    this.offset = 0;
    db.onValue(this.#ref('.info/serverTimeOffset'), s => { this.offset = s.val() || 0; });
  }
  #ref(path) { return this.f.ref(this.db, path); }
  now() { return Date.now() + this.offset; }
  onConnection(cb) { this.f.onValue(this.#ref('.info/connected'), s => cb(!!s.val())); }
  // Al crear una partida se borran las que llevan más de 12 horas: así no hace falta servidor.
  async #purge() {
    const { query, orderByValue, endAt, limitToFirst, get, update } = this.f;
    try {
      // Un minuto de margen para no chocar con el reloj del servidor.
      const old = await get(query(this.#ref('index'), orderByValue(), endAt(this.now() - ROOM_LIFE_MS - 60000), limitToFirst(50)));
      const del = {};
      old.forEach(s => { del['rooms/' + s.key] = null; del['index/' + s.key] = null; });
      if (Object.keys(del).length) await update(this.#ref('/'), del);
    } catch (e) { console.warn('Limpieza de partidas antiguas:', e.message); }
  }
  async create(room) {
    this.#purge();
    const ts = this.f.serverTimestamp();
    for (let i = 0; ; i++) {
      const code = randomCode();
      if (await this.get(code)) continue;
      try {
        await this.f.update(this.#ref('/'), {
          [`rooms/${code}`]: { ...room, host: this.uid, created: ts }, [`index/${code}`]: ts
        });
        return code;
      } catch (e) { if (i > 3) throw e; }
    }
  }
  async get(code) { return (await this.f.get(this.#ref('rooms/' + code))).val(); }
  watch(code, cb) { return this.f.onValue(this.#ref('rooms/' + code), s => cb(s.val()), e => { console.error(e); cb(null); }); }
  async join(code, slot, name) {
    // Las reglas solo dejan escribir en un puesto libre: si dos lo intentan, gana el primero.
    try { await this.f.set(this.#ref(`rooms/${code}/players/${slot}`), { uid: this.uid, name }); return true; }
    catch (e) { if (e.code === 'PERMISSION_DENIED' || /permission/i.test(e.message)) return false; throw e; }
  }
  async release(code, slot) { await this.f.remove(this.#ref(`rooms/${code}/players/${slot}`)); }
  async update(code, fn) {
    const r = await this.f.runTransaction(this.#ref(`rooms/${code}/state`), s => (s === null ? s : fn(s)), { applyLocally: false });
    return r.committed;
  }
  // Lo que ven los demás durante un turno: hora de fin y aciertos. Va aparte de `state` para no chocar con su transacción.
  async setLive(code, live) { await this.f.set(this.#ref(`rooms/${code}/live`), live); }
  async rematch(code, cards, state) { await this.f.update(this.#ref('rooms/' + code), { cards, state, live: null }); }
  // Solo en el modo clase y antes de empezar (lo comprueban las reglas).
  async setCards(code, cards) { await this.f.set(this.#ref(`rooms/${code}/cards`), cards); }
  async claimHost(code) { await this.f.set(this.#ref(`rooms/${code}/host`), this.uid); }
  // Marca quién está conectado. El servidor apunta la hora de desconexión aunque el móvil se quede sin batería.
  presence(code, slot) {
    const { onValue, onDisconnect, serverTimestamp, set, update } = this.f, me = this.#ref(`rooms/${code}/online/${this.uid}`);
    const quiet = p => p.catch(e => console.warn('Conexión:', e.message));          // si la partida o el puesto ya no existen, no importa
    const stop = onValue(this.#ref('.info/connected'), s => {
      if (!s.val()) return;
      quiet(onDisconnect(me).update({ slot, off: serverTimestamp() })); quiet(set(me, { slot, off: 0 }));
    });
    return () => { stop(); quiet(onDisconnect(me).cancel()); quiet(update(me, { slot, off: serverTimestamp() })); };
  }
  async remove(code) { await this.f.update(this.#ref('/'), { [`rooms/${code}`]: null, [`index/${code}`]: null }); }
}
