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


async def setup(b, name):
    pg = await b.new_page(viewport={'width': 960, 'height': 540})
    pg._logs = []
    pg.on('pageerror', lambda e: pg._logs.append('PAGEERROR ' + str(e)))
    await pg.route('**/three.min.js', lambda r: r.fulfill(body=THREE_JS, content_type='application/javascript'))
    await pg.route('**fonts.googleapis.com**', lambda r: r.abort())
    async def level(route):
        n = route.request.url.split('/')[-1].split('#')[0]
        s = open(PUB + n).read(); a, bb = SHORT[n]; s = s.replace(a, bb)
        await route.fulfill(body=s, content_type='text/html')
    for n in SHORT: await pg.route('**/' + n, level)
    await pg.add_init_script(INIT)
    await pg.goto(URL); await pg.wait_for_function('!!window.__hn')
    await pg.fill('#nameIn', name)
    return pg

async def lvframe(pg, file):
    for _ in range(200):
        fr = next((f for f in pg.frames if ('/' + file + '#hn=') in f.url and not f.is_detached()), None)
        if fr:
            try:
                if await fr.evaluate('(() => { try { window.__lv(); return typeof window.__step === "function"; } catch (e) { return false; } })()'): return fr
            except Exception: pass
        await pg.wait_for_timeout(100)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--disable-gpu-watchdog'])
        H = await setup(await b.new_context() if False else b, 'Dave')
        G = await setup(b, 'Rico')
        await H.click('#hostBtn'); await H.wait_for_timeout(800)
        code = await H.evaluate('__hn.NET.code'); print('code', code)
        await G.fill('#codeIn', code); await G.click('#joinBtn'); await G.wait_for_timeout(1500)
        print('host sees', await H.evaluate('JSON.stringify(__hn.humans())'))
        print('guest lineup', await G.evaluate('JSON.stringify(__hn.view() && __hn.view().lineup)'))
        await H.click('.mode[data-m="one"]'); await H.click('.lv[data-id="%s"]' % LV); await H.wait_for_timeout(600)
        print('guest sees mode', await G.evaluate('JSON.stringify([__hn.view().mode, __hn.view().lv])'))
        await H.screenshot(path=f'{OUT}/o1_host_lobby.png', timeout=180000); await G.screenshot(path=f'{OUT}/o1_guest_lobby.png', timeout=180000)
        await H.click('#startBtn')
        file = LV + '.html'
        fh = await lvframe(H, file); fg = await lvframe(G, file)
        for pg in (H, G): await pg.evaluate("document.querySelector('#play').style.visibility='hidden'")
        print('frames', bool(fh), bool(fg))
        t = 0; shot = False
        while (await H.evaluate('__hn.S.ph')) == 'play' and t < 200:
            await fh.evaluate('window.__step(10, 50)'); await fg.evaluate('window.__step(10, 50)'); t += 0.5
            await H.wait_for_timeout(250)
            if t % 5 == 0:
                lh = await fh.evaluate('(() => { try { return JSON.stringify(window.__lv()); } catch (e) { return String(e); } })()')
                lg = await fg.evaluate('(() => { try { return JSON.stringify(window.__lv()); } catch (e) { return String(e); } })()')
                print(' t', t, 'host', lh[:110], '| guest', lg[:110], flush=True)
            if not shot and t == 12:
                for pg, fr, nm in ((H, fh, 'host'), (G, fg, 'guest')):
                    await pg.evaluate("document.querySelector('#play').style.visibility=''")
                    await fr.evaluate('window.__skip = false; window.__step(1, 16); window.__skip = true')
                    await pg.screenshot(path=f'{OUT}/o2_{nm}_play.png', timeout=180000)
                    await pg.evaluate("document.querySelector('#play').style.visibility='hidden'")
                shot = True
        await H.wait_for_timeout(1200)
        print('host ph', await H.evaluate('__hn.S.ph'), 'guest ph', await G.evaluate('__hn.view().ph'))
        print('last', await H.evaluate('JSON.stringify(__hn.S.last)'))
        print('names', await H.evaluate('JSON.stringify(__hn.S.names)'))
        await G.screenshot(path=f'{OUT}/o3_guest_board.png', timeout=180000)
        print('errors', H._logs, G._logs)
        await b.close()

LV = sys.argv[1] if len(sys.argv) > 1 else 'puff'
asyncio.run(main())
