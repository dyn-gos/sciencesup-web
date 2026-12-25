import * as G from './game.js';
import { createStore } from './store.js';
import { firebaseConfig } from './config.js';
import { t, getLang, setLang } from './i18n.js';
import { sound } from './sound.js';
import { qrcode } from './vendor/qrcode.js';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const FIELDS = { 1: 'Matemáticas', 2: 'Física', 3: 'Química', 4: 'Geología', 5: 'Biología' };
const LEVELS = { 1: 'Fácil', 2: 'Medio', 3: 'Difícil' };
const LENGTHS = { 20: 'Corta', 30: 'Media', 40: 'Larga' };
const SURVEY = 'https://docs.google.com/forms/d/e/1FAIpQLSdgBP06kB5640AgNvLoU3JQugltGGhyrKyqkNq7dn6XRGjsGA/viewform';
const TUTORIAL = 'https://view.genially.com/5e9b29026326780e1d0c850b';

let store, scientists = [], byId = new Map();
let code = null, room = null, unwatch = null, gone = false;     // partida abierta
let turn = null, timer = null, busy = false, drawer = null;     // turno en curso y menús
let cfg = { duration: 30, difficulty: 1, fields: [1, 2, 3, 4, 5], female: false, sizes: [2, 2] };
let joinForm = { name: localStorage.getItem('name') || '', team: '', slot: '' };
let installEvent = null, wake = null, online = true;

/* ---------- utilidades ---------- */
const num = n => n.toLocaleString(getLang());
const star = '<span class="star" aria-hidden="true">★</span>';
const actions = (...b) => { $('#actions').innerHTML = b.length ? `<div class="row g-2">${b.map(x => `<div class="col">${x}</div>`).join('')}</div>` : ''; document.documentElement.style.setProperty('--bar', $('#actions').offsetHeight + 'px'); };
const btn = (label, act, kind = 'primary', extra = '') => `<button type="button" class="btn btn-lg btn-${kind}" data-act="${act}" ${extra}>${label}</button>`;
const link = (label, href, kind = 'primary') => `<a class="btn btn-lg btn-${kind}" href="${href}">${label}</a>`;
const cleanName = s => s.replace(/[^\p{L}\p{N} .,_-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 24);
const mySlot = () => Object.entries(room?.players || {}).find(([, p]) => p.uid === store.uid)?.[0];
const isHost = () => room?.host === store.uid;
const slotName = k => room.players?.[k]?.name;
const everyone = () => Object.keys(room.slots).every(k => room.players?.[k]);
const seen = v => v === undefined ? Number(sessionStorage.getItem('seen:' + code)) : sessionStorage.setItem('seen:' + code, v);
const shareUrl = () => `${location.origin}${location.pathname}#/p/${code}`;

function dialog(title, text, buttons = [[t('Entendido'), true, 'primary']]) {
  const d = $('#dialog');
  if (d.open) d.close();
  d.innerHTML = `<h2 class="h4">${title}</h2><p>${text}</p><div class="d-flex flex-wrap gap-2 justify-content-end">${buttons.map(([l, , k], i) => `<button class="btn btn-${k}" value="${i}">${l}</button>`).join('')}</div>`;
  return new Promise(res => {
    d.onclick = e => { const b = e.target.closest('button'); if (b) { d.close(); res(buttons[b.value][1]); } };
    d.oncancel = () => res(false);
    d.showModal();
  });
}
const confirmDialog = (text, yes) => dialog(t('¿Estás seguro?'), text, [[t('No, volver'), false, 'secondary'], [yes, true, 'danger']]);
const fail = e => { console.error(e); return dialog(t('Algo ha ido mal'), t('Comprueba la conexión a internet y vuelve a intentarlo.')); };

/* ---------- cabecera ---------- */
function header() {
  const inGame = room && mySlot();
  const tool = (id, icon, label) => `<button class="tool" data-drawer="${id}" aria-expanded="${drawer === id}" aria-label="${label}" title="${label}">${icon}</button>`;
  $('#top').innerHTML = `<nav><a class="logo" href="#/" aria-label="${t('Inicio')}"><img src="img/button.svg" alt="Science's Up!"></a>
    ${inGame ? tool('scores', '★', t('Puntuaciones')) : ''}${inGame && isHost() ? tool('admin', '⚙', t('Administrar partida')) : ''}${tool('menu', '☰', t('Menú'))}</nav>
    ${drawer ? `<div id="drawer">${{ menu, scores: scorePanel, admin }[drawer]()}</div>` : ''}`;
}
const menu = () => `<div class="links">
  ${[['#/', 'Inicio'], ['#/tutorial', 'Tutorial'], ['#/rules', 'Reglas'], ['#/bio', 'Biografías'], ['#/about', 'Acerca de'], ['#/privacy', 'Privacidad']].map(([h, l]) => `<a class="btn btn-light" href="${h}">${t(l)}</a>`).join('')}
  <a class="btn btn-light" href="print/anverso.pdf" target="_blank">Print &amp; Play: ${t('Anverso')}</a>
  <a class="btn btn-light" href="print/reverso.pdf" target="_blank">Print &amp; Play: ${t('Reverso')}</a>
  <button class="btn btn-light" data-act="mute">${sound.muted ? '🔇 ' + t('Activar sonido') : '🔊 ' + t('Quitar sonido')}</button>
  <button class="btn btn-light" data-act="lang" data-v="es">Español</button><button class="btn btn-light" data-act="lang" data-v="en">English</button></div>`;
const scorePanel = () => `<h2 class="h5">${t('Puntuaciones')}</h2>` + Object.entries(room.state.scores).map(([k, s]) => `<div>${t('Equipo')} ${k.slice(1)}: <strong>${num(G.total(s))}</strong> ${t('puntos')}</div>`).join('');
function people(manage) {
  return `<ul class="people">${G.allSlots(room.cfg.sizes).map(k => {
    const p = room.players?.[k], s = G.parseSlot(k);
    return `<li><span class="dot ${p ? '' : 'off'}"></span><span>${t('Equipo')} ${s.team} · ${s.player}: ${p ? `<strong>${esc(p.name)}</strong>${p.uid === store.uid ? ` (${t('tú')})` : ''}` : `<em>${t('Pendiente')}</em>`}</span>
      ${manage && p && p.uid !== store.uid ? `<button class="btn btn-sm btn-secondary" data-act="release" data-v="${k}">${t('Liberar')}</button>` : ''}</li>`;
  }).join('')}</ul>`;
}
const started = () => room.state.turn > 0 || room.state.phase !== 'ready' || everyone();
const admin = () => `<p class="mb-1">${t('Código de partida')}: <strong>${code}</strong></p>${people(true)}
  <p class="alert alert-info mt-2 py-2">${t('Libera a un jugador si cierra la partida o cambia de móvil: podrá volver a entrar con el mismo código.')}</p>
  ${started() && room.state.phase !== 'end' ? `<p class="mb-1">${t('Pasa el turno si quien debe jugar no responde. Los aciertos de ese turno no se cuentan.')}</p><button class="btn btn-warning" data-act="skip">${t('Pasar turno')}</button>` : ''}
  <button class="btn btn-danger" data-act="close">${t('Terminar partida')}</button>`;
function notice() {
  $('#notice').innerHTML = (!online ? `<div class="off">${t('Sin conexión. La partida continuará cuando vuelvas a tener internet.')}</div>` : '')
    + (store?.demo ? `<div>${t('Modo de prueba: la partida solo se comparte entre pestañas de este navegador.')}</div>` : '');
}

/* ---------- pantallas fuera de la partida ---------- */
const view = html => { $('#app').innerHTML = html; };
function home() {
  const last = localStorage.getItem('last');
  const ios = /iphone|ipad/i.test(navigator.userAgent) && !navigator.standalone;
  view(`<div class="panel text-center"><img src="img/Logo.png" class="img-fluid" alt="Science's Up!" width="430">
    <p class="h4 text-secondary">${t('Un juego para conocer a las personas que han hecho Ciencia')}</p><p class="mt-4 mb-0">DyNGoS · <a href="#/privacy">${t('Privacidad')}</a></p></div>
    <div id="resume"></div>
    ${installEvent ? `<div class="text-center mt-3"><button class="btn btn-outline-secondary" data-act="install">📲 ${t('Instalar en el móvil')}</button></div>` : ''}
    ${ios ? `<p class="text-center text-secondary mt-3">📲 ${t('En iPhone o iPad: pulsa el botón Compartir de Safari y elige «Añadir a pantalla de inicio».')}</p>` : ''}`);
  actions(link(t('Unirme a una partida'), '#/join'), link(t('Crear una partida'), '#/create'));
  if (last) store.get(last).then(r => {
    if (!r || !Object.values(r.players || {}).some(p => p.uid === store.uid)) return localStorage.removeItem('last');
    if ($('#resume')) $('#resume').innerHTML = `<div class="alert alert-success mt-3 d-flex flex-wrap gap-2 align-items-center justify-content-between">${t('Tienes una partida a medias.')} <a class="btn btn-success" href="#/p/${last}">${t('Volver a la partida')}</a></div>`;
  }).catch(() => {});
}
const pick = (type, name, value, img, label, on) => `<div class="pick"><input type="${type}" name="${name}" id="${name}${value}" value="${value}" ${on ? 'checked' : ''}><label for="${name}${value}"><img src="img/${img}.svg" alt="">${label}</label></div>`;
function create() {
  const sel = (id, v) => `<select class="form-select" id="${id}" data-cfg>${[2, 3, 4].map(n => `<option ${n === v ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
  view(`<div class="panel"><h1>${t('Configurar partida')}</h1><hr><form id="cfg"><div class="row g-3">
    <div class="col-md-6"><div class="card h-100"><div class="card-header">${t('General')}</div><div class="card-body">
      <div class="text-center">${t('Duración de las rondas')}</div>
      <fieldset class="picks">${Object.entries(LENGTHS).map(([v, l]) => pick('radio', 'duration', v, 'dur' + v, `${t(l)}<br><small>${v} ${t('cartas')}</small>`, cfg.duration == v)).join('')}</fieldset>
      <label class="d-block text-center" for="teams">${t('Número de equipos')}</label>${sel('teams', cfg.sizes.length)}
      <div class="text-center mt-3">${t('Número de jugadores')}</div>
      ${cfg.sizes.map((n, i) => `<div class="row align-items-center mb-1"><label class="col" for="size${i}">${t('Equipo')} ${i + 1}</label><div class="col">${sel('size' + i, n)}</div></div>`).join('')}
    </div></div></div>
    <div class="col-md-6"><div class="card h-100"><div class="card-header">${t('Ciencia')}</div><div class="card-body">
      <div class="text-center">${t('Nivel de dificultad')}</div>
      <fieldset class="picks">${Object.entries(LEVELS).map(([v, l]) => pick('radio', 'difficulty', v, 'level' + v, t(l), cfg.difficulty == v)).join('')}</fieldset>
      <div class="text-center">${t('Campos científicos')}</div>
      <fieldset class="picks fields">${Object.entries(FIELDS).map(([v, l]) => pick('checkbox', 'fields', v, 'field' + v, t(v === '1' ? 'Matemat.' : l), cfg.fields.includes(+v))).join('')}</fieldset>
      <div class="form-check form-switch"><input class="form-check-input" type="checkbox" id="female" ${cfg.female ? 'checked' : ''}><label class="form-check-label" for="female">${t('Jugar solo con científicas')}</label></div>
      <div id="few"></div>
    </div></div></div></div></form></div>`);
  few();
  actions(link(t('Volver'), '#/', 'danger'), btn(t('Continuar'), 'toConfirm', 'success'));
}
function readCfg() {
  const f = new FormData($('#cfg')), teams = +$('#teams').value;
  cfg = { duration: +f.get('duration'), difficulty: +f.get('difficulty'), fields: f.getAll('fields').map(Number), female: $('#female').checked,
    sizes: Array.from({ length: teams }, (_, i) => +($('#size' + i)?.value || 2)) };
}
function few() {
  const n = G.candidates(scientists, cfg).length;
  $('#few').innerHTML = cfg.fields.length && n < cfg.duration ? `<p class="alert alert-warning mt-3 mb-0">${t('Con esta configuración solo hay {n} cartas. Puedes jugar igualmente o ampliar la dificultad o los campos.', { n })}</p>` : '';
}
function confirm() {
  const row = (a, b) => `<div class="row py-1"><div class="col-5 text-end fw-bold">${a}</div><div class="col-7">${b}</div></div>`;
  view(`<div class="panel"><h1>${t('Confirmar configuración')}</h1><hr>
    ${row(t('Duración'), `${t(LENGTHS[cfg.duration])} (${Math.min(cfg.duration, G.candidates(scientists, cfg).length)} ${t('cartas')})`)}
    ${row(t('Equipos'), cfg.sizes.length)}${row(t('Jugadores'), cfg.sizes.map((n, i) => `${t('Equipo')} ${i + 1}: ${n}`).join('<br>') + `<br>${t('Total')}: ${cfg.sizes.reduce((a, b) => a + b)}`)}
    ${row(t('Dificultad'), t(LEVELS[cfg.difficulty]))}${row(t('Campos científicos'), cfg.fields.map(f => t(FIELDS[f])).join('<br>'))}${row(t('Solo científicas'), t(cfg.female ? 'Sí' : 'No'))}
    <hr><label class="fw-bold" for="name">${t('Tu apodo')}</label><input class="form-control form-control-lg" id="name" maxlength="24" autocomplete="nickname" value="${esc(joinForm.name)}">
    <p class="text-secondary mt-1 mb-3">${t('Usa un apodo, no tu nombre completo: lo verán todos los que tengan el código.')} <a href="#/privacy">${t('Privacidad')}</a></p><p class="text-secondary mb-0">${t('Juegas en el equipo 1 y empiezas tú.')}</p></div>`);
  actions(link(t('Volver'), '#/create', 'danger'), btn(t('Crear partida'), 'createRoom', 'success'));
}
function join(error) {
  view(`${error ? `<div class="alert alert-danger" role="alert">${error}</div>` : ''}<div class="panel"><h1>${t('Entrar a una partida')}</h1><hr>
    <label for="code">${t('Introduce el código de partida')} <span class="text-secondary">${t('(6 cifras)')}</span></label>
    <input class="form-control form-control-lg text-center code" id="code" inputmode="numeric" maxlength="6" autocomplete="off"></div>`);
  actions(link(t('Volver'), '#/', 'danger'), btn(t('Entrar'), 'enter', 'success'));
}
function rules() {
  const step = (img, text) => `<div class="rules-step"><img src="img/${img}.svg" alt=""><p class="mb-0">${t(text)}</p></div>`;
  view(`<div class="panel"><h1>${t("¿Cómo se juega a Science's Up?")}</h1>
    ${step('make_teams', '1. Cread varios equipos. Cada equipo debe tener al menos dos jugadores.')}
    ${step('turns', '2. Por turnos, un integrante de cada equipo describe al científico que se muestra en una carta en su dispositivo. El resto de su equipo tiene que acertar el científico.')}
    ${step('flipped_card', '3. Si el jugador no conoce al científico, puede darle la vuelta a la carta (pulsando sobre ella) para obtener algunas pistas.')}
    ${step('change_turn', '4. Durante treinta segundos, el jugador intenta que su equipo acierte el mayor número posible de científicos. Al final de ese tiempo, el turno pasa a un jugador del equipo contrario.')}
    ${step('scores', '5. Cada equipo suma un punto por cada científico que haya acertado. Si el jugador consulta las pistas, la puntuación conseguida es la mitad (medio punto).')}
    <div class="rules-step"><p>${t('Todos los equipos juegan con los mismos personajes, que se repiten a lo largo de tres rondas. Cada ronda tiene unas reglas ligeramente diferentes:')}</p>
    <img src="img/rules_${getLang()}.svg" style="max-height:none" alt="${t('Ronda 1: describir. Ronda 2: una sola palabra. Ronda 3: mímica.')}"></div></div>`);
  actions(link(t('¡Entendido! Empezar a jugar…'), '#/'));
}
function tutorial() {
  view(`<div class="panel"><h1>${t("¿Cómo funciona Science's Up?")}</h1><hr><div class="ratio ratio-4x3"><iframe src="${TUTORIAL}" title="Tutorial" allowfullscreen loading="lazy"></iframe></div>
    <p class="mt-3 mb-0"><a href="${TUTORIAL}" target="_blank" rel="noopener">Genially ↗</a></p></div>`);
  actions(link(t('¡Entendido! Empezar a jugar…'), '#/'));
}
const bio = { fields: [1, 2, 3, 4, 5], g: ['M', 'F'], q: '' };
const plain = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
function biographies() {
  const chip = (kind, v, l, on) => `<input type="checkbox" class="btn-check" id="b${v}" data-bio="${kind}" value="${v}" ${on ? 'checked' : ''}><label class="btn btn-sm btn-outline-secondary" for="b${v}">${t(l)}</label>`;
  view(`<div class="panel"><h1>${t("¿Quieres saber más sobre los científicos de Science's Up?")}</h1><hr><p>${t('Puedes filtrar la búsqueda de biografías por campo y género.')}</p>
    <div class="d-flex flex-wrap gap-1 mb-2">${Object.entries(FIELDS).map(([v, l]) => chip('fields', v, l, bio.fields.includes(+v))).join('')}</div>
    <div class="d-flex flex-wrap gap-1 mb-3">${chip('g', 'M', 'Hombres', bio.g.includes('M'))}${chip('g', 'F', 'Mujeres', bio.g.includes('F'))}</div>
    <input type="search" class="form-control mb-3" id="bioq" placeholder="${t('Buscar por apellido o nombre')}" aria-label="${t('Buscar por apellido o nombre')}" value="${esc(bio.q)}"><div id="biolist"></div></div>`);
  actions(link(t('Volver al inicio'), '#/'));
  bioList();
}
function bioList() {
  const q = plain(bio.q);
  const list = scientists.filter(s => bio.fields.includes(s.c) && bio.g.includes(s.g) && (!q || plain(`${s.n} ${s.f}`).includes(q))).sort((a, b) => plain(a.f).localeCompare(plain(b.f)));
  const groups = Object.groupBy ? Object.groupBy(list, s => plain(s.f)[0].toUpperCase()) : list.reduce((o, s) => { (o[plain(s.f)[0].toUpperCase()] ||= []).push(s); return o; }, {});
  $('#biolist').innerHTML = `<p class="text-secondary">${list.length} ${t('biografías')}</p>` + Object.entries(groups).map(([l, a]) =>
    `<details class="letter" ${q ? 'open' : ''}><summary>${l}</summary><div>${a.map(s => `<a class="d-block py-1" target="_blank" rel="noopener" href="${esc(s.u)}">${esc(s.f)}${s.n ? ', ' + esc(s.n) : ''}</a>`).join('')}</div></details>`).join('');
}
function about() {
  const who = [['Pedro', 'Dr. Pedro Álvarez Lloret', 'Universidad de Oviedo'], ['Cristina', 'Dra. Cristina Aznarte Mellado', 'I.E.S. Aricel, Albolote'], ['Rafa', 'Dr. Rafael Navajas Pérez', 'Universidad de Granada'],
    ['Diego', 'Dr. Diego Nieto Lugilde', 'Universidad de Córdoba'], ['Marta', 'Dra. Marta Nieto Lugilde', 'Duke University'], ['Carlos', 'Dr. Carlos Torrecilla Salinas', 'Universidad de Sevilla/Vrije Universiteit Brussel']];
  const all = 'Pedro Álvarez Lloret<br>Cristina Aznarte Mellado<br>Rafael Navajas Pérez<br>Diego Nieto Lugilde<br>Marta Nieto Lugilde<br>Carlos Torrecilla Salinas';
  const row = (a, b) => `<div class="row mt-3"><div class="col-5 text-end fw-bold">${t(a)}</div><div class="col-7">${b}</div></div>`;
  view(`<div class="panel"><h1>${t("¿Quién está detrás de Science's Up?")}</h1><hr><h2 class="h4">Dynamic Network for Gamification of Science <span class="text-secondary">(DyNGoS)</span></h2>
    <p>${t('DyNGoS somos un grupo de investigadores y docentes de distintos campos de la ciencia interesados en el desarrollo y uso de la ludificación y la gamificación para promover, motivar y enseñar ciencia.')}</p>
    <div class="avatars">${who.map(([i, n, u]) => `<figure><img src="img/avatar/${i}.svg" alt=""><figcaption><strong>${n}</strong><br>${u}</figcaption></figure>`).join('')}</div>
    <h2 class="h4 mt-4">${t("¿Quién ha hecho Science's Up?")}</h2>
    ${row('Idea original:', 'Rafael Navajas Pérez')}${row('Recopilación y base de datos:', all)}${row('Programación WebApp:', 'Carlos Torrecilla Salinas<br>Diego Nieto Lugilde')}${row('Testeo y mejoras:', all)}${row('Diseño y maquetación de logo:', 'Marta Nieto Lugilde<br>Francisco Álvarez Lloret')}</div>`);
  actions(link(t('Volver al inicio'), '#/'));
}

function privacy() {
  const p = k => `<p>${t(k)}</p>`;
  view(`<div class="panel"><h1>${t('Privacidad')}</h1><hr>
    ${p('Science\'s Up! no pide registro ni correo, no tiene publicidad ni usa herramientas de seguimiento.')}
    <h2 class="h5">${t('Qué se guarda en una partida')}</h2>${p('El apodo que escribes, un identificador anónimo de tu dispositivo y la marcha del juego (equipos, cartas y puntos). Lo pueden ver quienes tengan el código de la partida.')}
    <h2 class="h5">${t('Dónde y cuánto tiempo')}</h2>${p('Las partidas se guardan en Firebase, un servicio de Google, en una base de datos situada en Bélgica. Se borran cuando el anfitrión termina la partida o, si no lo hace, al crearse otra partida pasadas 12 horas.')}
    <h2 class="h5">${t('En tu dispositivo')}</h2>${p('El navegador recuerda el idioma, el sonido, tu apodo, la última partida y el identificador anónimo. Puedes borrarlo todo desde los ajustes del navegador.')}
    <h2 class="h5">${t('Otros servicios')}</h2>${p('Como en cualquier web, GitHub (donde se aloja la página) y Google (Firebase) reciben la dirección IP de quien se conecta y la tratan según sus propias políticas. El tutorial se carga desde Genially y el cuestionario final, que es voluntario, está en Google Forms.')}
    <h2 class="h5">${t('Uso en clase')}</h2>${p('Recomendamos que el alumnado use apodos que no permitan identificarlo.')}</div>`);
  actions(link(t('Volver al inicio'), '#/'));
}

/* ---------- partida ---------- */
function openRoom(c) {
  if (code === c && unwatch) return game();
  closeRoom();
  code = c;
  view(`<p class="text-center mt-5">${t('Cargando…')}</p>`); actions();
  let first = true;
  unwatch = store.watch(c, r => {
    if (code !== c) return;
    if (!r) {
      if (first) { closeRoom(); history.replaceState(null, '', '#/join'); join(t('El código introducido no existe, por favor introduce un código correcto.')); return; }
      gone = true; stopTurn();
      if (room?.state.phase !== 'end') endedByHost();          // el marcador final se conserva aunque se borre la partida
      return;
    }
    const wasIn = room && mySlot();
    room = r; first = false;
    if (mySlot() && !wasIn) { localStorage.setItem('last', c); if (!sessionStorage.getItem('seen:' + c)) seen(r.state.round); restoreTurn(); keepAwake(); }
    if (wasIn && !mySlot()) stopTurn();
    // Mientras juego no se redibuja la tarjeta con cada aviso, salvo que el turno haya cambiado.
    if (turn && turn.turn !== r.state.turn) stopTurn();
    if (turn) header(); else game();
  });
}
function closeRoom() {
  unwatch?.(); unwatch = null; stopTurn(false); room = null; code = null; gone = false;
  if (drawer !== 'menu') drawer = null;
  wake?.release().catch(() => {}); wake = null;
}
function endedByHost() {
  localStorage.removeItem('last');
  view(`<div class="panel"><h1>${t('Parece que el administrador ha eliminado la partida')}</h1></div>`);
  actions(link(t('Volver al inicio'), '#/')); room = null; drawer = null; header();
}
function game() {
  if (!room) return;
  header();
  const me = mySlot(), s = room.state;
  if (!me) return joinRoom();
  if (s.phase === 'end') { localStorage.removeItem('last'); return scoreboard(true); }
  if (s.round > seen()) return scoreboard(false);
  if (!started()) return lobby();
  const mine = G.parseSlot(me), act = G.parseSlot(s.active);
  if (s.active === me) return turn ? play() : intro('¡Tu turno!', DO[s.round], true);
  const same = mine.team === act.team;
  if (s.phase === 'playing') return waiting(same, act);
  intro(same ? '¡Turno de tu equipo!' : '¡Turno de otro equipo!', same ? 'Es el turno de tu equipo y te toca acertar los personajes. ¿Estás preparado?' : 'Es el turno de otro equipo, pero debes estar atento porque los personajes que salgan te podrán salir a ti más tarde.', false);
}
function joinRoom() {
  const free = G.allSlots(room.cfg.sizes).filter(k => !room.players?.[k]);
  if (!free.length) { closeRoom(); return join(t('La partida ha alcanzado el número máximo de jugadores permitidos.')); }
  const f = joinForm, teamFree = n => free.some(k => G.parseSlot(k).team === n);
  if (f.slot && !free.includes(f.slot)) f.slot = '';
  const keep = document.activeElement?.id === 'name' && $('#name').selectionStart;
  view(`<div class="panel"><h1>${t('Introduce tus datos de jugador')}</h1><hr>
    <label class="fw-bold" for="name">${t('Tu apodo')}</label><input class="form-control form-control-lg" id="name" maxlength="24" autocomplete="nickname" value="${esc(f.name)}"><p class="text-secondary mt-1 mb-3">${t('Usa un apodo, no tu nombre completo: lo verán todos los que tengan el código.')} <a href="#/privacy">${t('Privacidad')}</a></p>
    <label class="fw-bold" for="team">${t('Elige equipo')}</label><select class="form-select form-select-lg mb-3" id="team"><option value="">—</option>
    ${room.cfg.sizes.map((_, i) => `<option value="${i + 1}" ${f.team == i + 1 ? 'selected' : ''} ${teamFree(i + 1) ? '' : 'disabled'}>${t('Equipo')} ${i + 1}${teamFree(i + 1) ? '' : ` (${t('completo')})`}</option>`).join('')}</select>
    ${f.team ? `<div class="alert alert-info">${t('Selecciona tu orden de juego en el equipo')}</div><fieldset class="picks order">${Array.from({ length: room.cfg.sizes[f.team - 1] }, (_, i) => { const k = G.slotKey(f.team, i + 1); return `<div class="pick"><input type="radio" name="slot" id="s${k}" value="${k}" ${f.slot === k ? 'checked' : ''} ${free.includes(k) ? '' : 'disabled'}><label for="s${k}">${i + 1}</label></div>`; }).join('')}</fieldset>` : ''}</div>`);
  if (keep !== false && keep !== undefined) { $('#name').focus(); $('#name').setSelectionRange(keep, keep); }
  actions(link(t('Volver'), '#/', 'danger'), btn(t('Entrar en la partida'), 'joinRoom', 'success'));
}
function lobby() {
  const qr = qrcode(0, 'M'); qr.addData(shareUrl()); qr.make();
  view(`<div class="panel text-center"><h1>${isHost() ? t('¡Partida creada!') : t('Entrar a una partida')}</h1><hr>
    <p class="mb-1">${t('Código de partida')}</p><p class="code">${code}</p><div id="qr">${qr.createSvgTag({ scalable: true, margin: 2 })}</div>
    <p class="alert alert-primary mt-3"><strong>${t('¡Invita al resto de jugadores!')}</strong> ${t('Comparte con ellos el código o el enlace de la partida. También pueden escanear el código QR.')}</p>
    <div class="d-flex flex-wrap gap-2 justify-content-center mb-3"><a class="btn btn-success" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(`${t("Únete a la partida de Science's Up:")} ${shareUrl()}`)}"><img src="img/whatsapp_icon.svg" width="22" alt=""> WhatsApp</a>
    ${navigator.share ? `<button class="btn btn-secondary" data-act="share">${t('Compartir')}</button>` : ''}<button class="btn btn-secondary" data-act="copy">${t('Copiar enlace')}</button></div>
    <div class="text-start bg-white rounded p-3">${people(isHost())}</div>
    <p class="alert alert-warning mt-3 mb-0">${t('Aún faltan jugadores por entrar en la partida. La partida empezará cuando hayan entrado todos.')}</p></div>`);
  actions(isHost() ? btn(t('Cancelar partida'), 'close', 'danger') : btn(t('Salir'), 'leave', 'danger'));
}
const TITLES = { 1: 'Ronda 1. Describir', 2: 'Ronda 2. Sintetizar', 3: 'Ronda 3. Replicar' };
const DO = {
  1: 'En la próxima pantalla empezarán a salir las cartas de los científicos. <strong>Tienes que describir esos científicos</strong> a tus compañeros. <strong>No puedes pasar</strong> de carta. Si no conoces al personaje y necesitas alguna pista, pulsa sobre la tarjeta. ¿Preparado?',
  2: 'En la próxima pantalla empezarán a salir las cartas de los científicos. <strong>Tienes que describir con una sola palabra esos científicos</strong> a tus compañeros. Si no lo sabes, <strong>puedes pasar de carta</strong>. Si no conoces al personaje y necesitas alguna pista, pulsa sobre la tarjeta. ¿Preparado?',
  3: 'En la próxima pantalla empezarán a salir las cartas de los personajes. <strong>Tienes que hacer mímica de esos personajes</strong> a tus compañeros. Puedes tararear o hacer sonidos, pero <strong>no puedes hablar</strong>. <strong>Puedes pasar de carta</strong>. Si no conoces al personaje y necesitas alguna pista, pulsa sobre la tarjeta. ¿Preparado?'
};
function intro(title, text, mine) {
  const s = room.state;
  view(`<div class="panel text-center"><img class="round-icon" src="img/round${s.round}.svg" alt=""><h1>${t(TITLES[s.round])}</h1><hr><h2>${t(title)}</h2><p>${t(text)}</p>
    ${mine ? '' : `<p class="h5 mb-0">${t('Juega')} <strong>${esc(slotName(s.active) || t('Pendiente'))}</strong> (${t('equipo')} ${G.parseSlot(s.active).team})</p>`}</div>`);
  mine ? actions(btn(t('¡Sí! Empezar a jugar'), 'startTurn', 'success')) : actions();
}
function waiting(same, act) {
  view(`<div class="text-center mt-4"><h1>${t('Ronda')} ${room.state.round}</h1><img class="big my-4" src="img/${same ? 'team' : 'watch'}.svg" alt="">
    <p class="h4"><strong>${esc(slotName(room.state.active) || t('Pendiente'))}</strong> (${t('equipo')} ${act.team}) ${t('está jugando.')}</p><p class="h4">${t(same ? '¡Intenta acertar!' : '¡Presta atención!')}</p></div>`);
  actions();
}
const year = y => /^-\d/.test(y) ? `${y.slice(1)} ${t('a. C.')}` : y;
function play() {
  const s = byId.get(turn.current), over = turn.over;
  const head = `<div class="text-center"><h1 class="h2 mt-2">${t('Ronda')} ${turn.round}</h1></div>`;
  const score = `<p class="h4 text-center mt-3" aria-live="polite">${t('Has conseguido:')} <span id="score">${num(turn.score)}</span> ${star}</p>`;
  if (over) {
    view(`${head}<div class="text-center"><div style="font-size:7rem;line-height:1.4">${over === 'time' ? '⏱️' : '🎉'}</div><p class="h2">${t(over === 'time' ? '¡Se acabó el tiempo!' : 'No hay más cartas')}</p></div>${score}`);
    return actions(btn(t('Siguiente turno'), 'endTurn', 'success'));
  }
  const who = `<div class="name">${esc(`${s.n} ${s.f}`.trim())}</div>`;
  const prize = s.z ? `<span class="badge text-bg-warning">${s.z === 'Abel' ? `${t('Premio')} Abel` : `${t('Nobel en')} ${t(s.z)}`} · ${esc(s.y)}</span>` : '<span></span>';
  view(`${head}<button type="button" class="flip" data-act="clue"><span class="faces">
    <span class="face front"><span class="what"></span><span class="who">${who}</span><span class="foot">${t('¿Necesitas ayuda? Pulsa en la tarjeta')}</span></span>
    <span class="face back" aria-hidden="true"><span class="what">${esc(s.a)}</span><span class="who">${who}<span class="h5 mt-2">${year(s.b)}–${s.d === '*' ? '' : year(s.d)} · ${t(FIELDS[s.c])}</span></span>
    <span class="foot">${prize}<img src="img/flags/flag-${esc(s.p)}.png" width="32" height="24" alt=""></span></span></span></button>
    <div id="timer"><div></div></div>${score}`);
  bar();
  actions(btn(t('¡Pasar!'), 'pass', 'danger', turn.canPass ? '' : 'disabled'), btn(t('¡Acertada!'), 'guessed', 'success'));
}
function bar() {
  const el = $('#timer div'); if (!el || !turn) return;
  const p = Math.max(0, (turn.endsAt - store.now()) / (G.TURN_SECONDS * 1000)) * 100;
  el.style.width = p + '%'; el.className = p < 25 ? 'low' : p < 50 ? 'mid' : '';
}
// El turno se guarda en el móvil: si se recarga la página sin querer, continúa donde estaba.
const saveTurn = () => sessionStorage.setItem('turn:' + code, JSON.stringify(turn));
function restoreTurn() {
  const saved = JSON.parse(sessionStorage.getItem('turn:' + code)), s = room.state;
  if (s.phase !== 'playing' || s.active !== mySlot()) return;
  turn = saved?.turn === s.turn ? new G.Turn(saved) : G.Turn.start(room, store.now());
  play(); runTurn();
}
function runTurn() {
  clearInterval(timer);
  if (turn.over) return;
  sound.music();
  timer = setInterval(() => { bar(); if (turn.tick(store.now())) turnOver(); }, 250);
}
function turnOver() { clearInterval(timer); sound.stop(); sound.end(); saveTurn(); play(); }
function stopTurn(clear = true) { clearInterval(timer); sound.stop(); turn = null; if (clear && code) sessionStorage.removeItem('turn:' + code); }
function scoreboard(final) {
  const s = room.state, mine = G.parseSlot(mySlot()).team, win = G.winners(s.scores), won = win.includes(mine);
  view(`<div class="panel"><h1>${t('Puntuación')}</h1><hr><table class="scores"><thead><tr><th></th>${[1, 2, 3].map(r => `<th>${t('Ronda')} ${r}</th>`).join('')}<th>${t('Total')}</th></tr></thead><tbody>
    ${Object.entries(s.scores).map(([k, v]) => `<tr class="${+k.slice(1) === mine ? 'me' : ''}"><th>${t('Equipo')} ${k.slice(1)}</th>${[v.r1, v.r2, v.r3].map(x => `<td>${num(x)} ${star}</td>`).join('')}<td><strong>${num(G.total(v))}</strong> ${star}</td></tr>`).join('')}</tbody></table>
    ${final ? `<div class="text-center mt-4"><p class="h4">${t(won ? (win.length > 1 ? '¡Empate!' : '¡Enhorabuena!') : '¡Bien jugado!')}</p><img class="big" src="img/${won ? 'win' : 'played'}.svg" alt="">
    ${won && win.length > 1 ? '' : `<p class="h5">${t(won ? 'Habéis sido los más rápidos' : 'Otro equipo ha sido más rápido, pero la próxima vez lo haréis mejor ;)')}</p>`}
    <p class="mt-4">${t("Nos gustaría saber tu opinión sobre Science's Up!")}<br><a class="btn btn-primary mt-2" target="_blank" rel="noopener" href="${SURVEY}">${t('¡Claro! Ir al cuestionario')}</a></p></div>` : ''}</div>`);
  actions(final ? (isHost() && !gone ? btn(t('Terminar partida'), 'finish', 'success') : link(t('Volver al inicio'), '#/', 'success')) : btn(t('Comenzar siguiente ronda'), 'nextRound', 'success'));
}
async function keepAwake() { try { if (room && mySlot() && document.visibilityState === 'visible') wake = await navigator.wakeLock?.request('screen'); } catch { /* no disponible */ } }

/* ---------- acciones ---------- */
const go = h => { location.hash = h; };
const readName = async () => {
  joinForm.name = cleanName($('#name').value);
  if (!joinForm.name) { await dialog(t('Nombre no especificado'), t('Por favor, introduce un nombre para unirte a la partida')); return false; }
  localStorage.setItem('name', joinForm.name); return true;
};
const acts = {
  lang: v => { setLang(v); render(); },
  mute: () => { sound.toggle(); header(); },
  install: async () => { installEvent.prompt(); await installEvent.userChoice; installEvent = null; render(); },
  toConfirm: () => { readCfg(); return cfg.fields.length ? go('#/confirm') : dialog(t('No hay ningún campo científico seleccionado'), t('Por favor, selecciona al menos un campo científico')); },
  createRoom: async () => {
    if (!await readName()) return;
    const slots = Object.fromEntries(G.allSlots(cfg.sizes).map(k => [k, true]));
    go('#/p/' + await store.create({ cfg, slots, cards: G.pickCards(scientists, cfg), state: G.newState(cfg.sizes), players: { '1_1': { uid: store.uid, name: joinForm.name } } }));
  },
  enter: () => { const c = $('#code').value; /^\d{6}$/.test(c) ? go('#/p/' + c) : join(t('El código introducido no existe, por favor introduce un código correcto.')); },
  joinRoom: async () => {
    if (!await readName()) return;
    if (!joinForm.team) return dialog(t('Equipo no seleccionado'), t('Por favor, selecciona un equipo para unirte a la partida'));
    if (!joinForm.slot) return dialog(t('Número de jugador no seleccionado'), t('Por favor, selecciona un jugador para unirte a la partida'));
    if (!await store.join(code, joinForm.slot, joinForm.name)) await dialog(t('Alguien ha seleccionado ya a ese jugador'), t('Por favor, selecciona otro jugador para unirte a la partida'));
  },
  share: () => navigator.share({ title: "Science's Up!", text: t("Únete a la partida de Science's Up:"), url: shareUrl() }).catch(() => {}),
  copy: async (_, b) => { await navigator.clipboard.writeText(shareUrl()); b.textContent = t('Enlace copiado'); },
  release: v => store.release(code, v),
  leave: async () => { if (await confirmDialog(t('Saldrás de la partida y otra persona podrá ocupar tu puesto.'), t('Sí, salir'))) { const c = code, k = mySlot(); localStorage.removeItem('last'); go('#/'); await store.release(c, k); } },
  close: async () => { if (await confirmDialog(t('La partida se borrará para todos los jugadores.'), t('Sí, terminar'))) return acts.finish(); },
  finish: async () => { const c = code; localStorage.removeItem('last'); closeRoom(); go('#/'); await store.remove(c); },
  skip: async () => {
    const n = room.state.turn;
    if (await confirmDialog(t('Pasa el turno si quien debe jugar no responde. Los aciertos de ese turno no se cuentan.'), t('Sí, pasar turno'))) { drawer = null; await store.update(code, s => G.finishTurn(s, room.cfg.sizes, room.cards, n)); }
  },
  nextRound: () => { seen(room.state.round); game(); },
  startTurn: async () => {
    const n = room.state.turn;
    turn = G.Turn.start(room, store.now()); saveTurn(); play(); runTurn();
    if (!await store.update(code, s => G.startTurn(s, n)) && turn?.turn === n) { stopTurn(); game(); }
  },
  clue: (_, b) => { turn.showClue(); saveTurn(); b.classList.toggle('clue'); b.querySelector('.back').setAttribute('aria-hidden', !b.classList.contains('clue')); },
  guessed: () => { if (turn.tick(store.now())) return turnOver(); turn.guessed(); sound.ok(); if (turn.over) return turnOver(); saveTurn(); play(); },
  pass: () => { turn.pass(); sound.pass(); saveTurn(); play(); },
  // El turno local solo se descarta cuando el servidor confirma: si falla la red, no se pierden los puntos.
  endTurn: async () => { const u = turn; await store.update(code, s => G.finishTurn(s, room.cfg.sizes, room.cards, u.turn, u.points)); }
};
const instant = new Set(['clue', 'guessed', 'pass']);
document.addEventListener('click', async e => {
  sound.unlock();
  const d = e.target.closest('[data-drawer]');
  if (d) { drawer = drawer === d.dataset.drawer ? null : d.dataset.drawer; return header(); }
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  const f = acts[b.dataset.act];
  if (instant.has(b.dataset.act)) return f(b.dataset.v, b);
  if (busy) return;
  busy = true; b.disabled = true;
  try { await f(b.dataset.v, b); } catch (err) { await fail(err); } finally { busy = false; if (b.isConnected) b.disabled = false; }
});
document.addEventListener('submit', e => e.preventDefault());
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'code') { e.preventDefault(); $('#actions .btn-success').click(); } });
document.addEventListener('input', e => {
  const { id, value } = e.target;
  if (id === 'code') e.target.value = value.replace(/\D/g, '');
  if (id === 'name') joinForm.name = value;
  if (id === 'bioq') { bio.q = value; bioList(); }
});
document.addEventListener('change', e => {
  const x = e.target;
  if (x.closest('#cfg')) { readCfg(); x.id === 'teams' ? create() : few(); }
  else if (x.id === 'team') { joinForm.team = x.value; joinForm.slot = ''; joinRoom(); }
  else if (x.name === 'slot') joinForm.slot = x.value;
  else if (x.dataset.bio) { const on = [...document.querySelectorAll(`[data-bio=${x.dataset.bio}]:checked`)].map(i => i.value); bio[x.dataset.bio] = x.dataset.bio === 'g' ? on : on.map(Number); bioList(); }
});
document.addEventListener('visibilitychange', keepAwake);
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; if (location.hash.length < 3) render(); });

/* ---------- navegación ---------- */
function render() {
  const [, page, arg] = (location.hash || '#/').split('/');
  if (page === 'p' && /^\d{6}$/.test(arg)) { notice(); header(); return openRoom(arg); }
  closeRoom(); notice(); header();
  ({ create, confirm: () => cfg.fields.length ? confirm() : create(), join: () => join(), rules, tutorial, bio: biographies, about, privacy }[page] || home)();
}
addEventListener('hashchange', () => { drawer = null; scrollTo(0, 0); render(); });

try {
  view(`<p class="text-center mt-5">${t('Cargando…')}</p>`);
  [store, scientists] = await Promise.all([createStore(firebaseConfig), fetch('data/scientists.json').then(r => r.json())]);
  byId = new Map(scientists.map(s => [s.id, s]));
  // Al arrancar Firebase tarda un instante en conectar; solo se avisa si el corte dura.
  let wait; store.onConnection(ok => { clearTimeout(wait); if (ok) { online = true; notice(); } else wait = setTimeout(() => { online = false; notice(); }, 4000); });
  render();
} catch (e) {
  console.error(e);
  view(`<div class="panel text-center"><h1>${t('Algo ha ido mal')}</h1><p>${t('Comprueba la conexión a internet y vuelve a intentarlo.')}</p></div>`);
}
navigator.serviceWorker?.register('sw.js').catch(e => console.warn('SW', e));
