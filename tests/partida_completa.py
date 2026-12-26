"""Juega partidas completas con varias pestañas en modo de prueba (o, con EMULADOR=1, contra un Firebase simulado).
Uso: python3 -m http.server 8123 &  python3 tests/partida_completa.py [carpeta_capturas]"""
import os, re, sys, random
from playwright.sync_api import sync_playwright
URL, OUT, EMU = 'http://localhost:8123/', (sys.argv[1] if len(sys.argv) > 1 else None), os.environ.get('EMULADOR')
random.seed(4); logs = []
def shot(p, n):
    if OUT: p.wait_for_timeout(350); p.screenshot(path=f'{OUT}/{n}.png')
def page(ctx, name):
    p = ctx.new_page()
    p.on('console', lambda m: m.type in ('error', 'warning') and logs.append(f'{name}: {m.text}'))
    p.on('pageerror', lambda e: logs.append(f'{name}: EXCEPCIÓN {e}'))
    raw = p.click
    def click(*a, **k): p.bring_to_front(); raw(*a, **k)   # en segundo plano Chrome tarda segundos en cada clic
    p.click = click
    return p
def context(b, lang, **k):
    ctx = b.new_context(**{'bypass_csp': bool(EMU), 'service_workers': 'block', 'viewport': {'width': 390, 'height': 780}, 'device_scale_factor': 2, 'has_touch': True, 'locale': lang, **k})
    js = lambda url, body: ctx.route(url, lambda r: r.fulfill(body=body, content_type='text/javascript'))
    if EMU:
        js('**/js/config.js', "export const firebaseConfig={apiKey:'x',databaseURL:'http://localhost:5555?ns=localhost'};")
        js(re.compile(r'/firebase-[\d.]+\.js$'), "import * as R from './firebase-13.5.1.js?real'; export * from './firebase-13.5.1.js?real'; export const getAuth=()=>({authStateReady:async()=>{},currentUser:{uid:window.UID}}); export const getDatabase=a=>{const d=R.getDatabase(a);R.connectDatabaseEmulator(d,'localhost',5555,{mockUserToken:{user_id:window.UID,sub:window.UID}});return d;};")
        ctx.add_init_script("try{window.UID=sessionStorage.UID||=crypto.randomUUID()}catch{}")
    else: js('**/js/config.js', 'export const firebaseConfig = null;')
    return ctx
def turn(cur, r, hits=None):
    """Juega el turno de `cur`: aciertos, pases, faltas, pistas y deshacer."""
    passes = 0
    for k in range(hits or random.randint(2, 7)):
        if not cur.locator('.flip').count(): break
        x = random.random(); can = cur.locator('[data-act=pass]').is_enabled()
        assert can == (r != '1' or passes < 1), 'pasar'
        if x < .15 and can: cur.click('[data-act=pass]'); passes += 1
        elif x < .22: cur.click('[data-act=foul]')
        else:
            if random.random() < .3: cur.click('.flip')
            before = cur.inner_text('#score'); cur.click('[data-act=guessed]')
            if random.random() < .15:
                cur.click('[data-act=undo]'); assert cur.inner_text('#score') == before, 'deshacer'
def join(p, code, slot, url=True):
    if url: p.goto(URL + '#/p/' + code)
    p.wait_for_selector('.teams'); p.fill('#name', f'Jugador {slot}'); p.click(f'[data-act=team][data-v="{slot[0]}"]'); p.click(f'label[for=s{slot}]')
def find_active(players):
    for _ in range(60):
        for p in players.values():
            if p.locator('[data-act=nextRound]').count(): p.click('[data-act=nextRound]')
        cur = next(((s, p) for s, p in players.items() if p.locator('[data-act=startTurn]').count()), None)
        if cur: return cur
        if all(p.locator('table.scores').count() and p.locator('details.letter').count() for p in players.values()): return None
        next(iter(players.values())).wait_for_timeout(50)
    raise AssertionError('nadie puede jugar')
def game(b, lang, sizes):
    ctx = context(b, lang)
    host = page(ctx, 'host'); host.clock.install(); host.goto(URL)
    host.wait_for_selector('.panel'); shot(host, f'{lang}-01-inicio')
    host.click('a[href="#/create"]')
    host.select_option('#teams', str(len(sizes)))
    for i, n in enumerate(sizes): host.select_option(f'#size{i}', str(n))
    host.fill('#team0', 'Las <Curie>'); host.click('label[for=seconds45]')
    host.click('label[for=duration20]'); shot(host, f'{lang}-02-crear')
    host.click('[data-act=toConfirm]'); host.fill('#name', '<b>Ana</b>'); shot(host, f'{lang}-03-confirmar')
    host.click('[data-act=createRoom]'); host.wait_for_selector('.code'); code = host.inner_text('.code')
    tv = page(ctx, 'tv'); tv.set_viewport_size({'width': 1280, 'height': 720}); tv.goto(URL + '#/join'); tv.fill('#code', code); tv.click('[data-act=enterTv]'); tv.wait_for_selector('.alert-danger'); assert 'tv' not in (tv.get_attribute('body', 'class') or ''); tv.close()     # solo en modo clase
    assert not host.locator('a[href*="#/tv/"]').count(); host.click('[data-drawer=admin]'); assert not host.locator('a[href*="#/tv/"]').count(); host.click('[data-drawer=admin]')
    players = {'1_1': host}
    slots = [f'{t+1}_{p+1}' for t, n in enumerate(sizes) for p in range(n)][1:]
    for i, s in enumerate(slots):
        p = page(ctx, s); p.clock.install()
        if i == 0:
            p.goto(URL + '#/join'); p.fill('#code', '000000'); p.click('[data-act=enter]'); p.wait_for_selector('.alert-danger'); shot(p, f'{lang}-04-codigo')
            p.fill('#code', code); p.click('[data-act=enter]')
        join(p, code, s, i > 0)
        if i == 0: shot(p, f'{lang}-04-unirse')
        p.click('[data-act=joinRoom]')
        if i == 0: p.wait_for_selector('.code'); shot(host, f'{lang}-05-espera')
        players[s] = p
    extra = page(ctx, 'extra'); extra.goto(URL + '#/p/' + code); extra.wait_for_selector('.alert-danger'); extra.close()
    turns = 0; reloaded = False; seen_scores = False
    while True:
        turns += 1; assert turns < 200
        if not seen_scores:
            n = next((p for p in players.values() if p.locator('[data-act=nextRound]').count()), None)
            if n: seen_scores = True; shot(n, f'{lang}-10-marcador')
        found = find_active(players)
        if not found: break
        slot, cur = found; others = [p for s, p in players.items() if s != slot]
        r = cur.locator('.round-bar img').get_attribute('src')[-5]
        if turns == 1: shot(cur, f'{lang}-06-tu-turno'); shot(others[0], f'{lang}-06b-otros')
        cur.click('[data-act=startTurn]'); cur.wait_for_selector('.flip')
        if turns == 1:
            shot(cur, f'{lang}-07-carta'); others[0].wait_for_selector('#left'); cur.click('[data-act=guessed]')
            others[0].wait_for_function("document.querySelector('.live p strong').textContent === '1'")     # los demás ven el acierto
            shot(others[0], f'{lang}-08-mirando')
            cur.click('.flip'); cur.wait_for_timeout(500); shot(cur, f'{lang}-07b-pista'); cur.click('.flip')
        turn(cur, r)
        if not reloaded and cur.locator('.flip').count():   # recargar a mitad de turno conserva carta y puntos
            reloaded = True; a = cur.inner_text('#score'), cur.inner_text('.face.front .name'); cur.reload(); cur.wait_for_selector('.flip')
            assert a == (cur.inner_text('#score'), cur.inner_text('.face.front .name')), 'la recarga pierde el turno'
        if cur.locator('.flip').count(): cur.clock.fast_forward(46000)
        cur.wait_for_selector('[data-act=endTurn]')
        if turns == 1: shot(cur, f'{lang}-09-tiempo')
        cur.click('[data-act=endTurn]')
        cur.wait_for_function("!document.querySelector('[data-act=endTurn]')")
        if turns == 1: shot(others[-1], f'{lang}-09b-resumen')
        if turns == 2:   # gestión del anfitrión: liberar, volver a entrar y saltar turno
            v = players[slots[-1]]
            assert v.locator('[data-drawer=admin]').count() == 0
            host.click('[data-drawer=admin]'); shot(host, f'{lang}-11-administrar'); host.click(f'[data-act=release][data-v="{slots[-1]}"]')
            join(v, code, slots[-1], False); v.click('[data-act=joinRoom]'); v.wait_for_selector('.teams', state='detached')
            host.click('#drawer [data-act=skip]'); host.click('dialog .btn-danger'); host.wait_for_timeout(200)
    for s, p in list(players.items())[:3]: shot(p, f'{lang}-12-final-{s}')
    tot = [sum(float(x.replace(',', '.').split()[0]) for x in host.locator(f'table.scores tbody tr td:nth-child({c})').all_inner_texts()) for c in (2, 3, 4)]
    assert all(10 <= x <= 20 for x in tot), tot
    first = set(host.locator('details.letter a').all_inner_texts()); assert len(first) == 20
    # revancha: mismos jugadores, cartas nuevas
    host.click('[data-act=rematch]'); slot, cur = find_active(players); cur.click('[data-act=startTurn]'); cur.wait_for_selector('.flip')
    assert cur.inner_text('.face.front .name') not in first
    host.click('[data-drawer=admin]'); host.click('#drawer [data-act=close]'); host.click('dialog .btn-danger'); host.wait_for_selector('a[href="#/create"]')
    players[slots[0]].wait_for_selector('a[href="#/"].btn')
    print(f'OK {lang} equipos={sizes} turnos={turns-1} puntos por ronda={tot}, con revancha')
    for h in ('rules', 'bio', 'about', 'privacy'):
        host.goto(URL + '#/' + h); host.wait_for_selector('h1'); shot(host, f'{lang}-20-{h}')
    host.goto(URL+'#/bio'); host.fill('#bioq', 'curie'); print('  biografías curie:', host.inner_text('#biolist').split('\n')[0])
    for h in ('', 'create', 'join', 'rules', 'bio', 'about', 'privacy'):
        host.goto(URL + '#/' + h); host.wait_for_timeout(100)
        assert host.evaluate('document.documentElement.scrollWidth <= innerWidth'), f'desborda en horizontal: {h}'
    ctx.close()
def missing_people(b):
    """Empezar con 2 de 4, entrar tarde y relevar al anfitrión cuando se queda sin conexión."""
    ctx = context(b, 'es'); host = page(ctx, 'host'); host.goto(URL + '#/create'); host.click('[data-act=toConfirm]'); host.fill('#name', 'Ana'); host.click('[data-act=createRoom]')
    host.wait_for_selector('.code'); code = host.inner_text('.code'); host.click('[data-act=begin]'); assert 'Falta gente' in host.inner_text('dialog'); host.click('dialog button')
    p = page(ctx, '2_2'); join(p, code, '2_2'); p.click('[data-act=joinRoom]'); p.wait_for_selector('.code')
    host.click('[data-act=begin]'); shot(host, 'es-30-empezar-ya'); host.click('dialog .btn-success'); order = []
    for _ in range(3):
        slot, cur = find_active({'1_1': host, '2_2': p}); order.append(slot); cur.click('[data-act=startTurn]'); cur.wait_for_selector('.flip')
        [cur.click('[data-act=guessed]') for _ in range(2)]
        host.click('[data-drawer=admin]') if not host.locator('#drawer').count() else None
        host.click('#drawer [data-act=skip]'); host.click('dialog .btn-danger'); host.wait_for_timeout(150)
    assert order[0] == order[2] != order[1], order
    late = page(ctx, '2_1'); join(late, code, '2_1'); late.click('[data-act=joinRoom]'); late.wait_for_selector('.turn')
    host.close(run_before_unload=False); p.bring_to_front()
    p.wait_for_selector('[data-act=claim]', timeout=40000); shot(p, 'es-31-relevo'); p.click('[data-act=claim]'); p.click('dialog .btn-primary'); p.wait_for_selector('[data-drawer=admin]')
    print('OK empezar sin todos, entrada tardía y relevo del anfitrión'); ctx.close()
def guided_tour(b, lang, w, h):
    """El recorrido llega al final, cada paso señala algo visible y no toca una partida guardada."""
    ctx = context(b, lang); p = page(ctx, 'recorrido'); p.set_viewport_size({'width': w, 'height': h})
    p.goto(URL); p.wait_for_selector('#first a'); top = p.evaluate("document.querySelector('.panel').getBoundingClientRect().top"); p.click('[data-act=noTour]'); assert p.evaluate("document.querySelector('.panel').getBoundingClientRect().top") == top; p.evaluate('localStorage.removeItem("tour")')
    p.goto(URL + '#/create'); p.click('label[for=solo1]'); p.click('[data-act=toConfirm]'); p.click('[data-act=createRoom]'); p.click('[data-act=nextRound]'); p.wait_for_selector('[data-act=startTurn]'); saved = p.evaluate('JSON.stringify(localStorage)')
    p.goto(URL + '#/tutorial'); n = 0
    while True:
        n += 1; p.wait_for_selector(f'#tour small:has-text(" {n} ")'); p.wait_for_timeout(350)
        r = p.evaluate("(() => { const [a, b] = ['.hole', '.tip'].map(s => document.querySelector('#tour ' + s).getBoundingClientRect()); return [a.width > 40 && a.height > 20 && a.top >= 0 && a.bottom <= innerHeight, b.top >= 0 && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth]; })()"); assert all(r), (n, r)
        if n in (1, 4, 8): shot(p, f'{lang}-70-recorrido-{n}')
        tap = p.locator('#tour.tap').count(); total = int(p.inner_text('#tour small').split()[-1])
        if tap: p.mouse.click(w / 2, 20); assert not p.locator('#drawer').count(); p.click('.flip' if p.locator('#tour p:has-text("carta para ver"), #tour p:has-text("Tap the card")').count() else '[data-act=guessed]')
        else: p.click('[data-tour=next]')
        if n == total: break
    p.wait_for_selector('a[href="#/create"]'); p.wait_for_selector('#resume a'); assert not p.locator('#tour, #first').count()
    after = p.evaluate("(() => { const o = { ...localStorage }; delete o.tour; return JSON.stringify(o); })()"); assert after == saved, 'el recorrido ha cambiado lo guardado'
    p.goto(URL + '#/tutorial'); p.wait_for_selector('#tour'); p.keyboard.press('Escape'); p.wait_for_selector('#tour', state='detached'); p.wait_for_selector('a[href="#/create"]')
    p.goto(URL + '#/rules'); p.click('a[href="#/tutorial"]'); p.wait_for_selector('#tour'); p.go_back(); p.wait_for_selector('#tour', state='detached'); p.wait_for_selector('.rules-step'); assert not p.evaluate("document.querySelector('#app').inert")
    print(f'OK recorrido guiado {lang} {w}x{h}, pasos={n}'); ctx.close()
def one_phone(b, lang='es'):
    ctx = context(b, lang); p = page(ctx, 'solo'); p.clock.install(); p.goto(URL + '#/create'); p.click('label[for=solo1]'); p.select_option('#teams', '3'); p.fill('#team1', 'Ñus'); p.click('label[for=duration20]'); shot(p, f'{lang}-40-solo-crear')
    p.click('[data-act=toConfirm]'); shot(p, f'{lang}-41-solo-confirmar'); p.click('[data-act=createRoom]'); n = 0; seq = []
    while True:
        p.wait_for_selector('[data-act=startTurn], [data-act=nextRound], [data-act=rematch]')
        if p.locator('[data-act=rematch]').count(): break
        if p.locator('[data-act=nextRound]').count():
            if p.locator('table.scores').count():          # cierre de ronda, cartel de la nueva y primer turno: el último turno se resume una sola vez
                assert p.locator('.prev').count() == 1; p.click('[data-act=nextRound]'); p.wait_for_selector('.new-round'); assert not p.locator('.prev, table.scores').count()
            p.click('[data-act=nextRound]'); p.wait_for_selector('[data-act=startTurn]'); assert not p.locator('.prev').count(); continue
        n += 1; assert n < 200; r = p.locator('.round-bar img').get_attribute('src')[-5]; seq.append(p.inner_text('.turn h1'))
        if n == 2: shot(p, f'{lang}-42-solo-turno')
        if n == 3: p.goto(URL + '#/'); p.click('#resume a'); p.wait_for_selector('[data-act=startTurn]')
        p.click('[data-act=startTurn]'); p.wait_for_selector('.flip'); turn(p, r)
        if p.locator('.flip').count(): p.clock.fast_forward(31000)
        p.click('[data-act=endTurn]')
    assert not p.locator('a[href*="#/tv/"]').count(); assert len(set(seq[:3])) == 3 and seq[0] == seq[3], seq[:4]
    shot(p, f'{lang}-43-solo-final'); p.click('[data-act=rematch]'); p.wait_for_selector('.new-round:has-text("¡Empezamos!")'); p.click('[data-act=nextRound]'); p.wait_for_selector('[data-act=startTurn]'); p.click('[data-drawer=admin]'); p.click('#drawer [data-act=close]'); p.click('dialog .btn-danger'); p.wait_for_selector('a[href="#/create"]')
    assert not p.locator('#resume a').count(); print(f'OK un solo móvil, turnos={n}'); ctx.close()
def classroom(b, n=30):
    """Modo clase: quien dirige no juega, entran `n` alumnos (varios a la vez) y se juega hasta el final."""
    ctx = context(b, 'es'); boss = page(ctx, 'profe'); boss.add_init_script('navigator.share = async d => { window.shared = d; }'); boss.goto(URL + '#/create'); boss.click('label[for=solo2]'); assert boss.locator('#size0').count() == 0
    boss.click('label[for=duration20]'); shot(boss, 'es-50-clase-crear'); boss.click('[data-act=toConfirm]'); shot(boss, 'es-51-clase-confirmar'); boss.click('[data-act=createRoom]')
    boss.wait_for_selector('.code'); code = boss.inner_text('.code'); assert boss.locator('a[href*="#/tv/"]').count() == 1; boss.click('[data-act=begin]'); assert 'Falta gente' in boss.inner_text('dialog'); boss.click('dialog button')
    tv = page(ctx, 'tv'); tv.set_viewport_size({'width': 1280, 'height': 720}); tv.goto(URL + '#/tv/' + code); tv.wait_for_selector('.tvlobby')
    pc = page(ctx, 'pc'); pc.set_viewport_size({'width': 1280, 'height': 720}); pc.goto(URL); me = boss.evaluate('[sessionStorage.uid, sessionStorage.UID]')     # pantalla de clase en el navegador de quien dirige
    pc.evaluate('([a, b]) => { a && (sessionStorage.uid = a); b && (sessionStorage.UID = b); }', me); pc.goto(URL + '?pc#/tv/' + code); pc.wait_for_selector('.tvlobby')
    kids = []
    for i in range(n):
        p = page(ctx, f'alumno{i}'); p.clock.install(); p.goto(URL + '#/p/' + code); p.wait_for_selector('.teams'); p.fill('#name', f'Alumno {i+1}'); kids.append(p)
        if i == 0: shot(p, 'es-52-clase-unirse')
    for i, p in enumerate(kids): p.evaluate(f"document.querySelector('[data-act=team][data-v=\"{i%4+1}\"]').click()"); assert not p.locator('.order').count()
    for p in kids:      # con Firebase, todos a la vez; el modo de prueba no tiene servidor que ordene las entradas
        p.evaluate("setTimeout(()=>document.querySelector('[data-act=joinRoom]').click(),0)")
        if not EMU: p.wait_for_selector('.code')
    for p in kids: p.wait_for_selector('.code')
    boss.wait_for_function(f"document.querySelectorAll('.people li').length === {n}"); boss.bring_to_front(); shot(boss, 'es-53-clase-espera'); shot(tv, 'es-54-clase-tv'); shot(kids[1], 'es-55-clase-alumno')
    assert not any(p.locator('[data-act=begin], [data-act=claim], [data-drawer=admin]').count() for p in kids)
    # revisar personajes: quitar tres, arrepentirse de uno y guardar
    boss.click('[data-act=review]'); items = boss.locator('.cards-review li'); assert items.count() == 20; names = boss.locator('.cards-review a').all_inner_texts()
    for i in (0, 1, 2): boss.locator('.cards-review [data-act=drop]').nth(i).click()
    boss.locator('.cards-review [data-act=drop]').nth(1).click(); assert '18' in boss.inner_text('[data-act=reviewSave]'); shot(boss, 'es-63-personajes')
    ctx.grant_permissions(['clipboard-read', 'clipboard-write']); clip = lambda: boss.evaluate('navigator.clipboard.readText()')
    boss.bring_to_front(); boss.click('[data-act=copyList]'); boss.wait_for_selector('[data-act=copyList]:has-text("copiada")'); text = clip(); assert '(18)' in text and names[0] not in text and names[1] in text and text.count('https://') == 18 and 'resistieron' not in text, text
    boss.click('[data-act=shareList]'); assert boss.evaluate('window.shared.text') == text
    boss.click('[data-act=reviewSave]'); boss.wait_for_selector('.code'); boss.click('[data-act=review]'); boss.wait_for_selector('.cards-review'); gone = {names[0], names[2]}
    # los quitados siguen en la lista, tachados: se recupera uno, se guarda, y se vuelve a quitar desde la pantalla de clase
    out = lambda p: set(p.locator('.cards-review .out a').all_inner_texts()); assert boss.locator('.cards-review li').count() == 20 and out(boss) == gone and not boss.locator('[data-act=reviewSave]').count()
    boss.locator('.cards-review [data-act=drop]').nth(0).click(); assert '19' in boss.inner_text('[data-act=reviewSave]'); boss.click('[data-act=reviewSave]'); boss.wait_for_selector('.code'); boss.click('[data-act=review]'); boss.wait_for_selector('.cards-review'); assert out(boss) == {names[2]}
    boss.click('[data-act=reviewEnd]'); pc.click('[data-drawer=admin]'); pc.click('#drawer [data-act=review]'); pc.click('dialog .btn-primary'); pc.wait_for_selector('.cards-review'); assert out(pc) == {names[2]}
    pc.locator('.cards-review [data-act=drop]').nth(0).click(); pc.click('[data-act=reviewSave]'); pc.wait_for_selector('.tvlobby'); boss.click('[data-act=review]'); boss.wait_for_selector('.cards-review'); assert out(boss) == gone; shot(boss, 'es-65-recuperar')
    left = boss.locator('.cards-review li:not(.out) [data-act=drop]'); [left.first.click() for i in range(14)]; assert boss.locator('[data-act=reviewSave]').is_disabled(); boss.click('[data-act=reviewEnd]')
    pc.click('[data-drawer=admin]'); pc.click('#drawer [data-act=review]'); pc.click('dialog .btn-primary'); pc.wait_for_selector('.cards-review'); shot(pc, 'es-64-pc-personajes'); pc.click('[data-act=reviewEnd]'); pc.wait_for_selector('.tvlobby')
    assert not any(p.locator('[data-act=review]').count() for p in [tv, *kids])
    shot(pc, 'es-60-pc-espera'); assert not tv.locator('[data-act=begin], [data-act=close], [data-drawer=admin]').count()
    pc.click('[data-act=begin]'); pc.click('dialog .btn-success'); who = set(); turns = 0; players = {i: p for i, p in enumerate(kids)}
    while found := find_active(players):
        i, cur = found; turns += 1; who.add(i); assert turns < 200; r = cur.locator('.round-bar img').get_attribute('src')[-5]
        assert boss.locator('.board').count() and not boss.locator('[data-act=startTurn]').count()
        cur.click('[data-act=startTurn]'); cur.wait_for_selector('.flip')
        if turns == 1:
            shot(cur, 'es-56-clase-carta'); assert 'gratis' in cur.inner_text('.face.front .foot'); cur.click('.flip'); cur.click('[data-act=guessed]'); assert cur.inner_text('#score') == '1', 'pista gratis'
            boss.bring_to_front(); boss.wait_for_function("document.querySelector('.live p strong')?.textContent === '1'"); shot(boss, 'es-57-clase-dirigir'); tv.wait_for_function("document.querySelector('.live p strong')?.textContent === '1'"); assert boss.locator('a[href*="#/tv/"]').count() == 1
        if turns == 2: boss.reload(); boss.wait_for_selector('.board'); boss.click('#actions [data-act=skip]'); boss.click('dialog .btn-danger'); cur.wait_for_function("!document.querySelector('.flip')"); continue
        if turns == 3:       # la pantalla de clase de quien dirige también pasa el turno y administra; la de los demás, no
            pc.wait_for_selector('.live'); shot(pc, 'es-61-pc-turno'); assert pc.evaluate("document.querySelector('.board').getBoundingClientRect().bottom <= document.querySelector('#actions').getBoundingClientRect().top"), 'los mandos tapan los puntos'; assert not tv.locator('#actions button, [data-drawer=admin]').count()
            pc.click('[data-drawer=admin]'); assert pc.locator('#drawer [data-act=release]').count() == n and not pc.locator('a[href*="#/tv/"]').count(); pc.click('[data-drawer=admin]')
            pc.click('#actions [data-act=skip]'); pc.click('dialog .btn-danger'); cur.wait_for_function("!document.querySelector('.flip')"); continue
        turn(cur, r, 2)
        if cur.locator('.flip').count(): cur.clock.fast_forward(31000)
        cur.click('[data-act=endTurn]'); cur.wait_for_function("!document.querySelector('[data-act=endTurn]')")
    pc.wait_for_selector('[data-act=rematch]'); shot(pc, 'es-62-pc-final'); assert not tv.locator('#actions button').count()
    boss.wait_for_selector('[data-act=rematch]'); shot(boss, 'es-58-clase-final'); shot(tv, 'es-59-clase-tv-final'); assert '¡Gana' in tv.inner_text('h1') or 'Empate' in tv.inner_text('h1'); assert boss.locator('details.letter a').count() == 18 and not gone & set(boss.locator('details.letter a').all_inner_texts()); assert not boss.locator('[data-act=review]').count()
    boss.bring_to_front(); boss.click('[data-act=copyList]'); boss.wait_for_selector('[data-act=copyList]:has-text("copiada")'); assert '(18)' in clip() and 'Los que más se resistieron: ' in clip(); assert pc.locator('[data-act=copyList]').count() and not any(p.locator('[data-act=copyList]').count() for p in [tv, *kids])
    boss.click('[data-act=rematch]'); boss.click('[data-act=review]'); boss.wait_for_selector('.cards-review'); again = set(boss.locator('.cards-review a').all_inner_texts()); assert len(again) == 20 and not gone & again and not out(boss); boss.click('[data-act=reviewEnd]')
    kids[0].wait_for_selector('.code'); pc.click('[data-act=begin]'); pc.click('dialog .btn-success'); boss.wait_for_selector('.board'); boss.click('[data-drawer=admin]'); boss.click('#drawer [data-act=close]'); boss.click('dialog .btn-danger'); boss.wait_for_selector('a[href="#/create"]')
    assert not boss.locator('#resume a').count(); print(f'OK modo clase con {n} alumnos, turnos={turns}, han jugado {len(who)}'); ctx.close()
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--mute-audio'])
    guided_tour(b, 'es', 320, 568); guided_tour(b, 'en', 390, 780); one_phone(b); missing_people(b); classroom(b, int(os.environ.get('ALUMNOS', 30))); game(b, 'es', [2, 2]); game(b, 'en', [2, 3, 2])
    if not EMU:   # sin conexión, la app instalada sigue abriendo
        ctx = context(b, 'es', service_workers='allow'); p = ctx.new_page(); p.goto(URL); p.evaluate('navigator.serviceWorker.ready.then(()=>1)'); p.reload(); p.wait_for_selector('.panel')
        ctx.set_offline(True); p.reload(); p.wait_for_selector('a[href="#/create"]'); print('OK abre sin conexión')
    b.close()
bad = [l for l in logs if 'Service Worker registration blocked' not in l]
print('\n'.join(sorted(set(bad))) or 'consola limpia')
