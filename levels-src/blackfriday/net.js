/* ================= the room =================
   Inside Claude the artifact's room feature; on our own server a WebSocket at /ws; inside the
   Hood Niggaz menu, the menu's room passed through. One host runs the world: the loot, the free carts,
   the bots, the events and the clock (presence 'w'), plus who's seated (presence 'g'). Every player
   runs their own body, and the cart or item in their hands, and shares it as presence 's', with the
   things they did (grab, throw, bank, hit…) as a short numbered list the host works through. */
function makeWsRooms() {
  return { join(name) { return new Promise((resolve, reject) => {
    let ws; try { ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws'); } catch (e) { reject({ code: 'upstream_error' }); return; }
    const peers = new Map(), listeners = new Set(); let myId = null, mine = {}, dirty = false, cached = null, done = false, ended = false;
    const snapshot = () => cached || (cached = [...peers.values()].map(p => ({ peer: p.id, by: p.id, kind: 'user', guest: true, isMe: p.id === myId, sameTab: p.id === myId, presence: p.presence, updatedAt: p.at })));
    const fire = (joined, left, updated) => { cached = null; const ch = { peers: snapshot(), joined, left, updated }; listeners.forEach(l => { try { l.h(ch); } catch (e) { console.error(e); } }); };
    const fail = () => { if (ended) return; ended = true; listeners.forEach(l => { if (l.e) try { l.e({ code: 'upstream_error' }); } catch (e) {} }); };
    const room = { name, peers: () => snapshot(), onPeers(h, e) { const l = { h, e }; listeners.add(l); return () => listeners.delete(l); },
      presence(patch) { for (const k in patch) { if (patch[k] === null) delete mine[k]; else mine[k] = patch[k]; } dirty = true; cached = null; return Promise.resolve(); },
      connected: () => ws.readyState === 1, leave() { ended = true; clearInterval(timer); try { ws.close(); } catch (e) {} return Promise.resolve(); } };
    const timer = setInterval(() => { if (dirty && ws.readyState === 1) { dirty = false; ws.send(JSON.stringify({ t: 'p', presence: mine })); } }, 40);
    ws.onopen = () => ws.send(JSON.stringify({ t: 'join', room: name }));
    ws.onmessage = e => {
      let m; try { m = JSON.parse(e.data); } catch (err) { return; }
      if (m.t === 'welcome') { myId = m.id; peers.set(myId, { id: myId, presence: mine, at: Date.now() }); (m.peers || []).forEach(p => peers.set(p.id, { id: p.id, presence: p.presence || {}, at: Date.now() })); done = true; resolve(room); setTimeout(() => fire(snapshot(), [], []), 0); }
      else if (m.t === 'p') { const isNew = !peers.has(m.id); peers.set(m.id, { id: m.id, presence: m.presence || {}, at: Date.now() }); cached = null; const me = snapshot().find(x => x.peer === m.id); fire(isNew ? [me] : [], [], isNew ? [] : [me]); }
      else if (m.t === 'leave') { const gone = snapshot().find(x => x.peer === m.id); if (peers.delete(m.id)) fire([], gone ? [gone] : [], []); }
      else if (m.t === 'full') { if (!done) { done = true; reject({ code: 'limit_reached' }); } }
    };
    ws.onclose = ws.onerror = () => { clearInterval(timer); if (!done) { done = true; reject({ code: 'upstream_error' }); } else fail(); };
  }); } };
}
function makeLocalRoom() {
  const me = { peer: 'solo', by: 'solo', kind: 'user', guest: false, isMe: true, sameTab: true, presence: {}, updatedAt: Date.now() }, hs = new Set();
  let pend = false;
  return { peers: () => [me], onPeers(h) { hs.add(h); setTimeout(() => h({ peers: [me], joined: [me], left: [], updated: [] }), 0); return () => hs.delete(h); },
    presence(p) { for (const k in p) { if (p[k] === null) delete me.presence[k]; else me.presence[k] = p[k]; } if (!pend) { pend = true; setTimeout(() => { pend = false; hs.forEach(h => h({ peers: [me], joined: [], left: [], updated: [me] })); }, 40); } return Promise.resolve(); },
    connected: () => true, leave: () => Promise.resolve() };
}
function makeBridgeRooms() {
  let seq = 0, room = null; const pend = new Map();
  addEventListener('message', e => {
    if (e.source !== window.parent) return;
    const m = e.data; if (!m || m.hnb !== 1) return;
    if (m.t === 'joined' && pend.has(m.id)) {
      const p = pend.get(m.id); pend.delete(m.id); const hs = new Set(), errs = new Set();
      room = { cache: m.peers || [], hs, errs, ok: true, peers: () => room.cache,
        onPeers(h, onErr) { hs.add(h); if (onErr) errs.add(onErr); return () => { hs.delete(h); errs.delete(onErr); }; },
        presence(patch) { if (room.ok) embPost({ t: 'presence', patch }); return Promise.resolve(); },
        connected: () => room.ok, leave() { room.ok = false; embPost({ t: 'leave' }); return Promise.resolve(); } };
      p.ok(room);
    } else if (m.t === 'jerr' && pend.has(m.id)) { const p = pend.get(m.id); pend.delete(m.id); p.no({ code: m.code || 'upstream_error' }); }
    else if (m.t === 'peers' && room && room.ok) { room.cache = m.ch.peers || []; room.hs.forEach(h => { try { h(m.ch); } catch (err) { console.error(err); } }); }
    else if (m.t === 'lost' && room && room.ok) { room.ok = false; room.errs.forEach(f => { try { f(); } catch (err) {} }); }
    else if (m.t === 'mute') setMuted(!!m.m, true);
    else if (m.t === 'bye') { try { renderer.render = () => {}; renderer.dispose(); const x = renderer.getContext().getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } catch (err) {} try { if (AC) AC.close(); } catch (err) {} }
  });
  return { join(name) { return new Promise((ok, no) => { const id = ++seq; pend.set(id, { ok, no }); embPost({ t: 'join', id, name }); }); } };
}
const NET = { api: null, room: null, role: null, code: '', solo: false, myPeer: null, order: [], hostG: null, rid: 0, ro: [], me: -1, unsub: [], lastG: '', fin: null, joinedAt: 0 };
const BOT_NAMES = ['Lil Smoke', 'Big Tone', 'Pookie', 'Ray Ray', 'Boo Man', 'Peanut', 'Tiny', 'June Bug', 'Man Man', 'Lil Dre', 'Cheese', 'Pac', 'Dirty Red', 'Snoop', 'Bird', 'Scooter'];
const isHost = () => NET.role === 'host';
function myName() { if (EMB && EMB.names && EMB.names[EMB.sid]) return EMB.names[EMB.sid]; const v = ($('#nameIn').value || '').trim().slice(0, 14); return v || 'Lil Somebody'; }
function sidOf(peer) { if (peer === NET.myPeer) return EMB ? EMB.sid : peer; const p = NET.room && NET.room.peers().find(x => x.peer === peer); return p && p.presence ? p.presence.sid || peer : peer; }
function nameOf(peer) {
  if (peer === NET.myPeer) return myName();
  const p = NET.room && NET.room.peers().find(x => x.peer === peer), pr = (p && p.presence) || {};
  if (EMB && EMB.names && pr.sid && EMB.names[pr.sid]) return EMB.names[pr.sid];
  return String(pr.name || 'Somebody').slice(0, 14);
}
async function enterRoom(role, code) {
  if (NET.room) return;
  initAudio(); try { localStorage.setItem('blackfriday.name', myName()); } catch (e) {}
  if (role === 'solo') { Object.assign(NET, { room: makeLocalRoom(), role: 'host', solo: true, code: '', myPeer: 'solo', order: [], hostG: null }); NET.unsub.push(NET.room.onPeers(onPeers)); renderMenu(); return; }
  if (!NET.api) { toast("Online rooms aren't available here. Play solo instead."); return; }
  code = String(code || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  if (role === 'host' && !EMB) { const CH = 'abcdefghjkmnpqrstuvwxyz23456789'; code = ''; for (let i = 0; i < 4; i++) code += CH[Math.floor(Math.random() * CH.length)]; }
  if (code.length !== 4) { toast('Room codes are four letters.'); return; }
  $('#netNote').textContent = 'Connecting…';
  try {
    const r = await NET.api.join('blackfriday-' + code);
    Object.assign(NET, { room: r, role, solo: false, code, myPeer: null, order: [], hostG: null, joinedAt: performance.now() });
    NET.unsub.push(r.onPeers(onPeers, () => leaveRoom('Lost the connection to the room.')));
    r.presence({ app: 'bf', role, name: myName(), sid: EMB ? EMB.sid : null }).catch(() => {});
    $('#netNote').textContent = ''; renderMenu();
  } catch (e) { $('#netNote').textContent = ''; toast(e && e.code === 'limit_reached' ? 'That room is full.' : "Couldn't reach the room. Try again in a moment."); }
}
function leaveRoom(msg) {
  if (EMB && !msg) return;
  NET.unsub.forEach(u => { try { u(); } catch (e) {} }); NET.unsub = [];
  const r = NET.room; Object.assign(NET, { room: null, role: null, solo: false, myPeer: null, hostG: null });
  if (r) r.leave().catch(() => {});
  if (msg && !EMB) toast(msg);
  toMenu();
}
function onPeers(ch) {
  const me = ch.peers.find(p => p.isMe && p.sameTab); if (me) NET.myPeer = me.peer;
  const here = new Set(ch.peers.map(p => p.peer));
  NET.order = NET.order.filter(x => here.has(x));
  ch.peers.forEach(p => { const pr = p.presence || {}; if (!(p.isMe && p.sameTab) && pr.app === 'bf' && pr.role === 'guest' && !NET.order.includes(p.peer)) NET.order.push(p.peer); });
  if (!isHost()) {
    const h = ch.peers.find(p => !(p.isMe && p.sameTab) && p.presence && p.presence.app === 'bf' && p.presence.role === 'host' && p.presence.g);
    if (h) {
      NET.hostPeer = h.peer; if (h.presence.w) { NET.hostW = h.presence.w; NET.hostWAt = performance.now(); }
      const g = h.presence.g, key = JSON.stringify(g);
      if (key !== NET.lastG) {
        NET.lastG = key; NET.hostG = g;
        if (g.ph === 'play' && g.rid !== NET.rid) beginRound(g);
        if (g.fin && g.rid === NET.rid) NET.fin = g.fin;
        if (g.ph === 'lobby' && G.state === 'over' && !EMB) toMenu();
      }
    }
  }
  if (G.state === 'menu') renderMenu();
}
function humans() { return [NET.myPeer, ...NET.order].filter(Boolean).slice(0, MAX_PLAYERS); }
