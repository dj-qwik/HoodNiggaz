#!/usr/bin/env python3
"""Turn the three standalone games into levels of the Hood Niggaz collection.

Each level page still works on its own, but when the menu loads it in a frame with
#hn=<json> it skips its own lobby, talks to the room through the menu (a postMessage
bridge), starts as soon as everyone is in, and reports the finishing order back.
"""
import re, sys, pathlib

HOME = pathlib.Path('/home/claude')
OUT = HOME / 'hoodniggaz' / 'public'

LEVELS = [
    # id, source page, app tag, level name, tagline
    ('bricks', HOME / 'hexfall/public/index.html', 'hexfall', "Droppin' Bricks", "Droppin' Bricks"),
    ('grind', HOME / 'hoodniggaz2/public/index.html', 'hoodniggas2', 'Eight Ball Grind', 'Eight Ball Grind'),
    ('puff', HOME / 'hoodniggaz3/public/index.html', 'hoodniggaz3', "Puff Puff Don't Pass", "Puff Puff Don't Pass"),
]

EMBED_JS = r"""
/* ================= collection embed =================
   Inside the Hood Niggaz menu this level is loaded in a frame with #hn=<settings>. Then it has
   no lobby of its own: the menu owns the room and passes it through (makeBridgeRooms), the host
   starts as soon as every seated player has loaded in, and the finishing order goes back up. */
const EMB = (() => {
  try {
    if (window.parent === window) return null;
    const m = /[#&]hn=([^&]+)/.exec(location.hash); if (!m) return null;
    const e = JSON.parse(decodeURIComponent(m[1]));
    return e && (e.role === 'host' || e.role === 'guest') ? e : null;
  } catch (err) { return null; }
})();
if (EMB) {
  document.documentElement.classList.add('embed');
  // a level that can't even start (no 3D in this browser, say) tells the menu, so the show goes on
  addEventListener('error', e => { if (!EMB.ok) { EMB.ok = true; embPost({ t: 'fail', msg: String(e.message || 'error') }); } });
}
function embPost(msg) { try { window.parent.postMessage(Object.assign({ hnl: 1, run: EMB && EMB.run }, msg), '*'); } catch (e) {} }
// the same shape as the room feature (join / peers / onPeers / presence / connected / leave),
// carried over postMessage to the menu, which holds the real room
function makeBridgeRooms() {
  let seq = 0, room = null; const pend = new Map();
  addEventListener('message', e => {
    if (e.source !== window.parent) return;
    const m = e.data; if (!m || m.hnb !== 1) return;
    if (m.t === 'joined' && pend.has(m.id)) {
      const p = pend.get(m.id); pend.delete(m.id);
      const hs = new Set(), errs = new Set();
      room = { cache: m.peers || [], hs, errs, ok: true,
        peers: () => room.cache,
        onPeers(h, onErr) { hs.add(h); if (onErr) errs.add(onErr); return () => { hs.delete(h); errs.delete(onErr); }; },
        presence(patch) { if (room.ok) embPost({ t: 'presence', patch }); return Promise.resolve(); },
        connected: () => room.ok,
        leave() { room.ok = false; embPost({ t: 'leave' }); return Promise.resolve(); } };
      p.ok(room);
    } else if (m.t === 'jerr' && pend.has(m.id)) { const p = pend.get(m.id); pend.delete(m.id); p.no({ code: m.code || 'upstream_error' }); }
    else if (m.t === 'peers' && room && room.ok) { room.cache = m.ch.peers || []; room.hs.forEach(h => { try { h(m.ch); } catch (err) { console.error(err); } }); }
    else if (m.t === 'lost' && room && room.ok) { room.ok = false; room.errs.forEach(f => { try { f(); } catch (err) {} }); }
    else if (m.t === 'mute') { if (!!m.m !== music.muted) setMuted(!!m.m, true); }
    else if (m.t === 'bye') {   // the menu is about to remove this level: hand the graphics back right away
      try { renderer.render = () => {}; renderer.dispose(); const x = renderer.getContext().getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } catch (err) {}
      try { music.els.forEach(el => { el.pause(); el.src = ''; }); } catch (err) {}
      try { if (AC) AC.close(); } catch (err) {}
    }
  });
  return { join(name) { return new Promise((ok, no) => { const id = ++seq; pend.set(id, { ok, no }); embPost({ t: 'join', id, name }); }); } };
}
function embSidOf(peer) {
  if (peer && peer === NET.myPeer) return EMB.sid;
  const p = NET.room ? NET.room.peers().find(x => x.peer === peer) : null;
  return p && p.presence ? p.presence.sid || null : null;
}
// names from the menu: people by their menu name, bots from the tournament's bot roster
function embNames() {
  let b = 0;
  players.forEach(p => {
    const r = NET.ro[p.i]; if (!Array.isArray(r)) return;
    if (r[1] === 'c') { const n = (EMB.bots || [])[b++]; if (n) p.name = n; p.embSid = null; }
    else { const sid = embSidOf(r[0]); p.embSid = sid; if (sid && EMB.names && EMB.names[sid]) p.name = EMB.names[sid]; }
  });
  EMB.ok = true; embPost({ t: 'started' });
}
// host: start once every seated player from the menu has joined, or after a short wait
function embTick(dt) {
  if (!NET.room || NET.role !== 'host' || state !== 'lobby' || EMB.started || !NET.myPeer) return;
  EMB.wait = (EMB.wait || 0) + dt;
  const bySid = new Map();
  NET.room.peers().forEach(p => { const pr = p.presence || {}; if (!(p.isMe && p.sameTab) && pr.sid && pr.role === 'guest') bySid.set(pr.sid, p.peer); });
  const want = (EMB.seats || []).filter(s => s !== EMB.sid);
  const have = want.filter(s => bySid.has(s));
  if (have.length < want.length && EMB.wait < 20) return;
  EMB.started = true;
  startRound([NET.myPeer, ...have.map(s => bySid.get(s))]);
}
window.__lv = () => ({ state, roundT, overT, n: players.length, alive: players.filter(p => p.alive !== false).length, room: !!NET.room, me: NET.myPeer, ro: NET.ro.length });
function embResult(order) {
  if (NET.role !== 'host' || EMB.sent) return; EMB.sent = true;
  const top = new Set(winners);
  embPost({ t: 'result', places: order.map((p, k) => ({ sid: p.embSid || null, name: p.name, place: top.has(p) ? 1 : k + 1 })) });
}
"""

EMBED_CSS = """
/* collection embed: the menu around this level does the lobby and the leaving */
html.embed #lobby, html.embed #lobbyBtn, html.embed #quitBtn, html.embed #backIn{display:none!important;}
"""

LETTERS = ['#ff4f9a', '#ffd23f', '#4ea6ff', '#5fe0a5', '#b07cff', '#ff8a3c']
ROT = [-6, 4, -3, 5, -4, 3, -5, 4, -3, 5]


def logo(label):
    out, i = [], 0
    for word_i, word in enumerate(['HOOD', 'NIGGAZ']):
        if word_i:
            out.append('<span class="gap" aria-hidden="true"></span>')
        for ch in word:
            out.append(f'<span style="--c:{LETTERS[i % 6]};--r:{ROT[i % 10]}deg;--i:{i}">{ch}</span>')
            i += 1
    return f'<h1 class="logo" aria-label="Hood Niggaz">' + ''.join(out) + '</h1>'


def sub(src, pat, rep, count=1, regex=False, what=''):
    if regex:
        new, n = re.subn(pat, rep, src, count=count)
    else:
        n = src.count(pat)
        new = src.replace(pat, rep, count if count else -1)
    if n == 0:
        sys.exit(f'anchor not found: {what or pat[:60]}')
    return new


def build(lid, path, app, name, tagline):
    s = path.read_text()
    title = f'Hood Niggaz · {name}'
    s = re.sub(r'<title>[^<]*</title>', f'<title>{title}</title>', s, count=1)
    s = re.sub(r'aria-label="Hood Nigga[sz]( \d)? arena"', f'aria-label="{name} arena"', s, count=1)
    s = sub(s, r'<h1 class="logo"[^\n]*</h1>', logo(name).replace('\\', '\\\\'), regex=True, what='logo')
    s = sub(s, r'<p class="tagline">[^<]*</p>', f'<p class="tagline">{tagline}</p>', regex=True, what='tagline')
    s = sub(s, '</style>', EMBED_CSS + '</style>', what='css')
    s = sub(s, "'use strict';\n", "'use strict';\n" + EMBED_JS, what='use strict')
    # sound: the menu plays its own song while a level loads; the mute choice comes from the menu
    s = sub(s, r"(try \{ music\.muted = localStorage\.getItem\('[a-z0-9]+\.musicMuted'\) === '1'; \} catch \(e\) \{\})",
            r"\1\nif (EMB) music.muted = !!EMB.mute;", regex=True, what='mute read')
    s = sub(s, 'function setMuted(m) {', 'function setMuted(m, fromMenu) {\n  if (EMB && !fromMenu) embPost({ t: \'mute\', m: !!m });', what='setMuted')
    s = sub(s, r"\n  playTheme\(\); ((?:stopDriveBy\(\); )?clearGore\(\);)", r"\n  if (!EMB) playTheme(); \1", regex=True, what='toLobby theme')
    # rooms come through the menu
    s = sub(s, "    if (window.claude && typeof window.claude.use === 'function') NET.api = await window.claude.use('room');",
            "    if (EMB) NET.api = makeBridgeRooms();\n    else if (window.claude && typeof window.claude.use === 'function') NET.api = await window.claude.use('room');", what='api')
    s = sub(s, "  NET.ready = true;\n", "  NET.ready = true;\n  if (EMB && NET.api) { initAudio(); netEnter('embd', EMB.role); }\n", what='ready')
    s = sub(s, f"r.presence({{ app: '{app}', role, ", f"r.presence({{ app: '{app}', role, sid: EMB ? EMB.sid : null, ", what='presence')
    s = sub(s, 'function netLeave(msg) {\n', 'function netLeave(msg) {\n  if (EMB && !msg && NET.room) return;   // in the collection, leaving goes through the menu\n', what='netLeave')
    s = sub(s, '  if (msg) toast(msg);', '  if (msg && !EMB) toast(msg);', what='leave toast')
    s = sub(s, 'function netTick(dt) {\n', 'function netTick(dt) {\n  if (EMB) embTick(dt);\n', what='netTick')
    s = sub(s, 'function beginRoundUI() {\n', 'function beginRoundUI() {\n  if (EMB) embNames();\n', what='beginRoundUI')
    s = sub(s, r"(\n  const order = [^\n]*\n)", r"\1  if (EMB) embResult(order);\n", regex=True, what='order')
    s = sub(s, r"if \(NET\.room && NET\.role === 'host' && overT >= ([^)]*?)\) \{ NET\.le\+\+;",
            r"if (EMB) { if (NET.role === 'host' && overT >= \1 && !EMB.done) { EMB.done = true; embPost({ t: 'done' }); } }\n      else if (NET.room && NET.role === 'host' && overT >= \1) { NET.le++;", regex=True, what='after round')
    (OUT / f'{lid}.html').write_text(s)
    print(lid, len(s))


OUT.mkdir(parents=True, exist_ok=True)
for L in LEVELS:
    build(*L)
