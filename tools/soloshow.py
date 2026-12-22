"""Browser check for the Hood Niggaz collection: a solo tournament through every level, real three.js
in headless Chromium. Each level's clock is driven by hand (rendering skipped except for screenshots);
the menu page runs in real time. Rounds are shortened in the copies served to the test."""
import asyncio, json, sys, os, re
from playwright.async_api import async_playwright

URL = 'http://localhost:3101/'
OUT = '/home/claude/build/collection/shots'
os.makedirs(OUT, exist_ok=True)
THREE_JS = open('/home/claude/build/t3/node_modules/three/build/three.min.js').read()
PUB = '/home/claude/hoodniggaz/public/'
SHORT = {'bricks.html': ('TIME_LIMIT = 180;', 'TIME_LIMIT = 40;'), 'grind.html': ('TIME_LIMIT = 180;', 'TIME_LIMIT = 40;'), 'puff.html': ('TIME_LIMIT = 120,', 'TIME_LIMIT = 30,')}
MODE = sys.argv[1] if len(sys.argv) > 1 else 'tour'

INIT = r"""
(() => {
  if (window === window.top) { window.__errs = []; window.addEventListener('error', e => window.__errs.push(String(e.message))); return; }
  let T = 0, cb = null; window.__skip = true;
  performance.now = () => T;
  window.requestAnimationFrame = f => { cb = f; return 1; };
  window.__step = (n, dt) => { for (let i = 0; i < n; i++) { T += dt; const f = cb; cb = null; if (f) f(T); } return T; };
  let real, patched = false;
  Object.defineProperty(window, 'THREE', { configurable: true, get() {
    if (!patched && real && real.WebGLRenderer) { patched = true; const r = real.WebGLRenderer.prototype.render;
      real.WebGLRenderer.prototype.render = function (...a) { if (!window.__skip) return r.apply(this, a); }; }
    return real; }, set(v) { real = v; } });
  window.__errs = []; window.addEventListener('error', e => window.__errs.push(String(e.message)));
})();
"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--disable-gpu-watchdog', '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1120, 'height': 630})
        logs = []
        pg.on('console', lambda m: logs.append(m.type + ': ' + m.text) if m.type in ('error',) else None)
        pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e)))
        await pg.route('**/three.min.js', lambda r: r.fulfill(body=THREE_JS, content_type='application/javascript'))
        await pg.route('**fonts.googleapis.com**', lambda r: r.abort())
        async def level(route):
            name = route.request.url.split('/')[-1].split('#')[0]
            s = open(PUB + name).read(); a, bb = SHORT[name]; s = s.replace(a, bb)
            await route.fulfill(body=s, content_type='text/html')
        for n in SHORT: await pg.route('**/' + n, level)
        await pg.add_init_script(INIT)
        print('goto', flush=True); await pg.goto(URL); print('loaded', flush=True)
        await pg.wait_for_function('!!window.__hn', polling=100)
        await pg.fill('#nameIn', 'Dave')
        await pg.screenshot(path=f'{OUT}/1_title.png', timeout=180000)
        await pg.click('#soloBtn')
        if MODE == 'one':
            await pg.click('.mode[data-m="one"]'); await pg.click('.lv[data-id="puff"]')
        await pg.wait_for_timeout(400)
        await pg.screenshot(path=f'{OUT}/2_lobby_{MODE}.png', timeout=180000)
        await pg.click('#startBtn'); print('started', flush=True)
        S = lambda: pg.evaluate('(() => { const S = __hn.S; return { ph: S.ph, idx: S.idx, order: S.order, run: S.run, pts: S.pts, last: S.last }; })()')
        played = []
        while True:
            st = await S()
            if st['ph'] == 'play':
                lvl = st['order'][st['idx']]; played.append(lvl); lvl_file = {'bricks':'bricks.html','grind':'grind.html','puff':'puff.html'}[lvl]
                await pg.wait_for_timeout(300)
                await pg.screenshot(path=f'{OUT}/3_load_{lvl}.png', timeout=180000)
                fr = None
                for _ in range(100):
                    fr = next((f for f in pg.frames if ('/' + lvl_file + '#hn=') in f.url and not f.is_detached()), None)
                    if fr:
                        try:
                            if await fr.evaluate('(() => { try { window.__lv(); return typeof window.__step === "function"; } catch (e) { return false; } })()'): break
                        except Exception: pass
                    await pg.wait_for_timeout(100)
                await pg.evaluate("document.querySelector('#play').style.visibility='hidden'")
                print('frame', fr and fr.url[:60], flush=True); t = 0; shot = False; started_at = None
                while (await S())['ph'] == 'play':
                    await fr.evaluate('window.__step(20, 50)'); t += 1
                    if started_at is None and await pg.evaluate('__hn.FRAME.started'): started_at = t
                    if not shot and started_at is not None and t - started_at > 12:
                        await pg.evaluate("document.querySelector('#play').style.visibility=''")
                        await fr.evaluate('window.__skip = false; window.__step(2, 16); window.__skip = true')
                        await pg.screenshot(path=f'{OUT}/4_play_{lvl}.png', timeout=180000); shot = True
                        await pg.evaluate("document.querySelector('#play').style.visibility='hidden'")
                    if t > 400: print('level never finished', lvl); return
                    if t % 15 == 0: print('  t', t, round(__import__('time').time()%1000,1), await fr.evaluate('(() => { try { return JSON.stringify(window.__lv()); } catch (e) { return String(e); } })()'), flush=True)
                info = await fr.evaluate('({ errs: window.__errs, names: (typeof players !== "undefined") ? null : null })') if False else None
                print(f'{lvl}: game seconds ~{t}, started after ~{started_at} s')
            st = await S()
            if st['ph'] == 'board':
                await pg.wait_for_timeout(900)
                await pg.screenshot(path=f'{OUT}/5_board_{st["idx"]}.png', timeout=180000)
                print('board after', st['order'][st['idx']], 'last:', json.dumps(st['last']))
                await pg.click('#nextBtn')
                await pg.wait_for_timeout(300)
            elif st['ph'] == 'champ':
                await pg.wait_for_timeout(1200)
                await pg.screenshot(path=f'{OUT}/6_champ.png', timeout=180000)
                rows = sorted(st['pts'].values(), key=lambda e: -e['p'])
                print('champion table:', [(e['n'], e['p']) for e in rows])
                print('champ shown:', await pg.text_content('#champName'))
                await pg.click('#againBtn'); await pg.wait_for_timeout(300)
                break
            elif st['ph'] == 'lobby':
                break
        print('played', played, 'final ph', (await S())['ph'])
        print('top errors', await pg.evaluate('window.__errs'))
        print('logs', logs[:20])
        await b.close()

asyncio.run(main())
