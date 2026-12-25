"""Juega partidas completas con varias pestañas en modo de prueba.
Uso: python3 -m http.server 8123 &  python3 tests/partida_completa.py [carpeta_capturas]"""
import sys, re, random
from playwright.sync_api import sync_playwright
URL, OUT = 'http://localhost:8123/', (sys.argv[1] if len(sys.argv) > 1 else None)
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
def game(b, lang, sizes, opts=None):
    ctx = b.new_context(service_workers='block', viewport={'width': 390, 'height': 780}, device_scale_factor=2, has_touch=True, locale=lang)
    # siempre en modo de prueba: nunca toca la base de datos real
    ctx.route('**/js/config.js', lambda r: r.fulfill(body='export const firebaseConfig = null;', content_type='text/javascript'))
    host = page(ctx, 'host'); host.clock.install(); host.goto(URL)
    host.wait_for_selector('.panel'); shot(host, f'{lang}-01-inicio')
    host.click('a[href="#/create"]')
    host.select_option('#teams', str(len(sizes)))
    for i, n in enumerate(sizes): host.select_option(f'#size{i}', str(n))
    host.click('label[for=duration20]'); shot(host, f'{lang}-02-crear')
    host.click('[data-act=toConfirm]'); host.fill('#name', '<b>Ana</b>'); shot(host, f'{lang}-03-confirmar')
    host.click('[data-act=createRoom]'); host.wait_for_selector('.code'); code = host.inner_text('.code')
    players = {'1_1': host}
    slots = [f'{t+1}_{p+1}' for t, n in enumerate(sizes) for p in range(n)][1:]
    for i, s in enumerate(slots):
        p = page(ctx, s); p.clock.install()
        if i == 0:
            p.goto(URL + '#/join'); p.fill('#code', '000000'); p.click('[data-act=enter]'); p.wait_for_selector('.alert-danger')
            p.fill('#code', code); p.click('[data-act=enter]')
        else: p.goto(URL + '#/p/' + code)
        p.wait_for_selector('#team'); p.fill('#name', f'Jugador {s}'); p.select_option('#team', s[0]); p.click(f'label[for=s{s}]')
        if i == 0: shot(p, f'{lang}-04-unirse')
        p.click('[data-act=joinRoom]')
        if i == 0: p.wait_for_selector('.code'); shot(host, f'{lang}-05-espera')
        players[s] = p
    extra = page(ctx, 'extra'); extra.goto(URL + '#/p/' + code); extra.wait_for_selector('.alert-danger'); extra.close()
    turns = 0; done = set(); reloaded = False
    while True:
        turns += 1; assert turns < 200
        cur = None
        for _ in range(50):
            for s, p in players.items():
                n = p.locator('[data-act=nextRound]')
                if n.count():
                    if 'scores' not in done: done.add('scores'); shot(p, f'{lang}-10-marcador')
                    p.click('[data-act=nextRound]')
            cur = next((p for p in players.values() if p.locator('[data-act=startTurn]').count()), None)
            if cur or all(p.locator('.big').count() and p.locator('table.scores').count() for p in players.values()): break
            host.wait_for_timeout(50)
        if not cur: break
        others = [p for p in players.values() if p != cur]
        for o in others: assert o.locator('[data-act=startTurn]').count() == 0
        r = re.search(r'round(\d)', cur.locator('.round-icon').get_attribute('src'))[1]
        if turns == 1: shot(cur, f'{lang}-06-tu-turno'); shot(others[0], f'{lang}-06b-otros')
        cur.click('[data-act=startTurn]'); cur.wait_for_selector('.flip')
        if turns == 1:
            shot(cur, f'{lang}-07-carta'); others[0].wait_for_selector('img.big'); shot(others[0], f'{lang}-08-mirando')
            cur.click('.flip'); cur.wait_for_timeout(500); shot(cur, f'{lang}-07b-pista')
        assert cur.locator('[data-act=pass]').is_disabled() == (r == '1')
        for k in range(random.randint(2, 7)):
            if not cur.locator('.flip').count(): break
            if r != '1' and random.random() < .3: cur.click('[data-act=pass]')
            else:
                if random.random() < .3: cur.click('.flip')
                cur.click('[data-act=guessed]')
        if not reloaded and cur.locator('.flip').count():   # recargar a mitad de turno conserva carta y puntos
            reloaded = True; a = cur.inner_text('#score'), cur.inner_text('.face.front .name'); cur.reload(); cur.wait_for_selector('.flip')
            assert a == (cur.inner_text('#score'), cur.inner_text('.face.front .name')), 'la recarga pierde el turno'
        if cur.locator('.flip').count(): cur.clock.fast_forward(31000)
        cur.wait_for_selector('[data-act=endTurn]')
        if turns == 1: shot(cur, f'{lang}-09-tiempo')
        cur.click('[data-act=endTurn]')
        cur.wait_for_function("!document.querySelector('[data-act=endTurn]')")
        if turns == 2:   # gestión del anfitrión: liberar, volver a entrar y saltar turno
            v = players[slots[-1]]
            assert v.locator('[data-drawer=admin]').count() == 0
            host.click('[data-drawer=admin]'); shot(host, f'{lang}-11-administrar'); host.click(f'[data-act=release][data-v="{slots[-1]}"]')
            v.wait_for_selector('#team'); v.select_option('#team', slots[-1][0]); v.click(f'label[for=s{slots[-1]}]'); v.click('[data-act=joinRoom]')
            v.wait_for_selector('#team', state='detached')
            host.click('[data-act=skip]'); host.click('dialog .btn-danger'); host.wait_for_timeout(200)
    for s, p in list(players.items())[:3]: shot(p, f'{lang}-12-final-{s}')
    tot = [sum(float(x.replace(',', '.').split()[0]) for x in host.locator(f'table.scores tbody tr td:nth-child({c})').all_inner_texts()) for c in (2, 3, 4)]
    assert all(10 <= x <= 20 for x in tot), tot
    host.click('[data-act=finish]'); host.wait_for_selector('a[href="#/create"]')
    assert players[slots[0]].locator('table.scores').count(), 'el marcador final debe conservarse'
    print(f'OK {lang} equipos={sizes} turnos={turns-1} puntos por ronda={tot}')
    for h in ('rules', 'tutorial', 'bio', 'about', 'privacy'):
        host.goto(URL + '#/' + h); host.wait_for_selector('h1'); shot(host, f'{lang}-20-{h}')
    host.goto(URL+'#/bio'); host.fill('#bioq', 'curie'); print('  biografías curie:', host.inner_text('#biolist').split('\n')[0])
    for h in ('', 'create', 'join', 'rules', 'bio', 'about', 'privacy'):
        host.goto(URL + '#/' + h); host.wait_for_timeout(100)
        assert host.evaluate('document.documentElement.scrollWidth <= innerWidth'), f'desborda en horizontal: {h}'
    ctx.close()
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--mute-audio'])
    game(b, 'es', [2, 2]); game(b, 'en', [2, 3, 2])
    # sin conexión, la app instalada sigue abriendo
    ctx = b.new_context(); ctx.route('**/js/config.js', lambda r: r.fulfill(body='export const firebaseConfig = null;', content_type='text/javascript')); p = ctx.new_page(); p.goto(URL); p.evaluate('navigator.serviceWorker.ready.then(()=>1)'); p.reload(); p.wait_for_selector('.panel')
    ctx.set_offline(True); p.reload(); p.wait_for_selector('a[href="#/create"]'); print('OK abre sin conexión')
    b.close()
bad = [l for l in logs if 'genially' not in l.lower() and 'Service Worker registration blocked' not in l]
print('\n'.join(sorted(set(bad))) or 'consola limpia')
