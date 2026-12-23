/* ---------- controls ----------
   Keyboard and mouse, controllers, and touch all feed one set of moves. Buttons fire once per press. */
const KEY = {}, PRESS = {};
const press = k => { PRESS[k] = true; };
addEventListener('keydown', e => {
  if (e.target && e.target.tagName === 'INPUT') return;
  if (!KEY[e.code]) {
    if (e.code === 'Space') press('jump'); if (e.code === 'KeyE') press('cart'); if (e.code === 'KeyC' || e.code === 'ControlLeft') press('dive'); if (e.code === 'KeyF') toggleFS(); if (e.code === 'KeyQ') press('grab'); if (e.code === 'KeyR' || e.code === 'KeyT') press('throw');
    if (e.code === 'KeyM') setMuted(!muted);
  }
  KEY[e.code] = true; initAudio();
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && G.state !== 'menu') e.preventDefault();
});
addEventListener('keyup', e => { KEY[e.code] = false; });
addEventListener('blur', () => { for (const k in KEY) KEY[k] = false; });
const cv = $('#game');
cv.addEventListener('mousedown', e => {
  initAudio();
  if (G.state === 'play' || G.state === 'intro') {
    if (!document.pointerLockElement && cv.requestPointerLock && !TOUCH.on) { try { const r = cv.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (err) {} }
    if (G.state === 'play') { if (e.button === 0) press('grab'); if (e.button === 2) press('throw'); }
  }
});
cv.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousemove', e => {
  if (G.state !== 'play' && G.state !== 'intro') return;
  if (!document.pointerLockElement) { if (e.buttons & 4) camBy(e.movementX * 0.004, e.movementY * 0.003); return; }
  camBy(e.movementX * 0.0032, e.movementY * 0.0024);
});
function camBy(dx, dy) { CAM.yaw -= dx; CAM.pitch = clamp(CAM.pitch + dy, 0.4, 1.25); }
// touch: drag on the left to move, on the right to turn the camera, buttons for the rest
const TOUCH = { on: false, mx: 0, my: 0, id: null, sx: 0, sy: 0, cam: null, cx: 0, cy: 0 };
cv.addEventListener('touchstart', e => {
  TOUCH.on = true; $('#touch').hidden = G.state !== 'play' && G.state !== 'intro'; initAudio();
  for (const t of e.changedTouches) {
    if (t.clientX < innerWidth * 0.45 && TOUCH.id === null) { TOUCH.id = t.identifier; TOUCH.sx = t.clientX; TOUCH.sy = t.clientY; const sb = $('#stickBase'); sb.style.display = 'block'; sb.style.left = t.clientX + 'px'; sb.style.top = t.clientY + 'px'; sb.firstChild.style.transform = ''; }
    else if (TOUCH.cam === null) { TOUCH.cam = t.identifier; TOUCH.cx = t.clientX; TOUCH.cy = t.clientY; }
  }
  e.preventDefault();
}, { passive: false });
cv.addEventListener('touchmove', e => {
  for (const t of e.changedTouches) {
    if (t.identifier === TOUCH.id) { let dx = (t.clientX - TOUCH.sx) / 50, dy = (t.clientY - TOUCH.sy) / 50; const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m; } TOUCH.mx = dx; TOUCH.my = -dy; $('#stickBase').firstChild.style.transform = `translate(${dx * 34}px,${dy * 34}px)`; }
    if (t.identifier === TOUCH.cam) { camBy((t.clientX - TOUCH.cx) * 0.006, (t.clientY - TOUCH.cy) * 0.004); TOUCH.cx = t.clientX; TOUCH.cy = t.clientY; }
  }
  e.preventDefault();
}, { passive: false });
const touchEnd = e => { for (const t of e.changedTouches) { if (t.identifier === TOUCH.id) { TOUCH.id = null; TOUCH.mx = TOUCH.my = 0; $('#stickBase').style.display = 'none'; } if (t.identifier === TOUCH.cam) TOUCH.cam = null; } };
cv.addEventListener('touchend', touchEnd); cv.addEventListener('touchcancel', touchEnd);
[['#tGrab', 'grab'], ['#tThrow', 'throw'], ['#tCart', 'cart'], ['#tJump', 'jump'], ['#tDive', 'dive']].forEach(([id, k]) => {
  const el = $(id);
  el.addEventListener('touchstart', e => { press(k); el.classList.add('on'); initAudio(); e.preventDefault(); e.stopPropagation(); }, { passive: false });
  el.addEventListener('touchend', e => { el.classList.remove('on'); e.preventDefault(); }, { passive: false });
});
if (matchMedia('(pointer: coarse)').matches) TOUCH.on = true;
/* ---------- controllers ----------
   In the round: left stick moves, right stick turns the camera, A jumps, X (or RT) grabs / loads / drops,
   B (or RB) throws, Y pushes or lets go of a cart, LB dives, LT sprints. It rumbles on hits and banks.
   In the menus: D-pad or stick moves between buttons, A presses, B backs out, Start does the big button. */
const PAD = { prev: {}, used: false, navT: 0, lastAt: -9 };
const padList = () => navigator.getGamepads ? [...navigator.getGamepads()].filter(p => p && p.connected !== false) : [];
function rumble(ms, weak, strong) {
  if (!PAD.used) return;
  padList().forEach(p => { const v = p.vibrationActuator; if (v && v.playEffect) v.playEffect('dual-rumble', { duration: ms, weakMagnitude: weak, strongMagnitude: strong }).catch(() => {}); });
}
function padUI() { return [...document.querySelectorAll('#menu button, #result button')].filter(el => el.offsetParent && !el.hidden && !el.disabled && !el.closest('[hidden]')); }
function padFocus(el) { document.querySelectorAll('.padfocus').forEach(x => x.classList.remove('padfocus')); if (el) { el.classList.add('padfocus'); el.focus({ preventScroll: false }); } }
function padMove(dx, dy) {
  const list = padUI(); if (!list.length) return;
  const cur = list.find(el => el.classList.contains('padfocus'));
  if (!cur) { padFocus(list.find(el => el.classList.contains('primary')) || list[0]); return; }
  const r = cur.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  let best = null, bd = 1e9;
  for (const el of list) {
    if (el === cur) continue;
    const q = el.getBoundingClientRect(), x = q.left + q.width / 2 - cx, y = q.top + q.height / 2 - cy;
    const along = dx ? x * dx : y * dy; if (along <= 4) continue;
    const d = along + Math.abs(dx ? y : x) * 2.5; if (d < bd) { bd = d; best = el; }
  }
  if (best) { padFocus(best); SFX.tick(); }
}
function padPress() {
  const list = padUI(); let el = list.find(e => e.classList.contains('padfocus'));
  if (!el) el = list.find(e => e.classList.contains('primary'));
  if (el) { initAudio(); el.click(); setTimeout(() => { const l2 = padUI(); if (!l2.includes(el)) padFocus(l2.find(e => e.classList.contains('primary')) || l2[0]); }, 60); }
}
function padBack() {
  if (G.state === 'over' && !EMB) { $('#menuBtn').click(); return; }
  if (G.state === 'menu' && NET.room && !EMB) { $('#leaveBtn').click(); setTimeout(() => padFocus(padUI()[0]), 60); }
}
function readInput(dt) {
  const inp = { mx: 0, my: 0, sprint: !!(KEY.ShiftLeft || KEY.ShiftRight), jump: !!PRESS.jump, grab: !!PRESS.grab, throw: !!PRESS.throw, cart: !!PRESS.cart, dive: !!PRESS.dive };
  for (const k in PRESS) delete PRESS[k];
  if (KEY.KeyW || KEY.ArrowUp) inp.my += 1; if (KEY.KeyS || KEY.ArrowDown) inp.my -= 1; if (KEY.KeyD || KEY.ArrowRight) inp.mx += 1; if (KEY.KeyA || KEY.ArrowLeft) inp.mx -= 1;
  if (TOUCH.mx || TOUCH.my) { inp.mx = TOUCH.mx; inp.my = TOUCH.my; }
  const playing = G.state === 'play' || G.state === 'intro';
  let menuX = 0, menuY = 0;
  padList().forEach(p => {
    const prev = PAD.prev[p.index] || (PAD.prev[p.index] = {});
    const b = i => !!(p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > 0.4));
    const tap = i => b(i) && !prev[i];
    const st = (ix, iy) => { const x = p.axes[ix] || 0, y = p.axes[iy] || 0, m = Math.hypot(x, y); if (m < 0.16) return [0, 0, 0]; const f = Math.pow(Math.min(1, (m - 0.16) / 0.84), 1.8) / m; return [x * f, y * f, Math.min(1, m)]; };
    const L = st(0, 1), R = st(2, 3);
    if (L[2] || R[2] || p.buttons.some(x => x && x.pressed)) { if (!PAD.used) { PAD.used = true; PAD.woke = true; showPadHints(); } PAD.lastAt = performance.now(); }
    if (playing) {
      if (L[2]) { const lm = Math.min(1, Math.hypot(p.axes[0] || 0, p.axes[1] || 0)), a = Math.atan2(p.axes[0] || 0, -(p.axes[1] || 0)); inp.mx = Math.sin(a) * lm; inp.my = Math.cos(a) * lm; }
      if (R[2]) camBy(R[0] * 2.8 * dt, R[1] * 1.3 * dt);
      if (tap(0)) inp.jump = true; if (tap(2) || tap(7)) inp.grab = true; if (tap(1) || tap(5)) inp.throw = true; if (tap(3)) inp.cart = true; if (tap(4)) inp.dive = true;
      if (b(6) || b(10)) inp.sprint = true;
      if (b(14)) camBy(-1.6 * dt, 0); if (b(15)) camBy(1.6 * dt, 0);
    } else {
      if (tap(12)) menuY = -1; if (tap(13)) menuY = 1; if (tap(14)) menuX = -1; if (tap(15)) menuX = 1;
      if (L[2] > 0.6 && PAD.navT <= 0) { if (Math.abs(L[0]) > Math.abs(L[1])) menuX = Math.sign(L[0]); else menuY = Math.sign(L[1]); PAD.navT = 0.22; }
      if (tap(0)) padPress();
      if (tap(1)) padBack();
      if (tap(9)) { const pr = padUI().find(e => e.classList.contains('primary')); if (pr) { initAudio(); pr.click(); } }
    }
    for (let i = 0; i < p.buttons.length; i++) prev[i] = b(i);
  });
  PAD.navT -= dt;
  if ((menuX || menuY) && !PAD.woke) padMove(menuX, menuY);
  PAD.woke = false;
  return inp;
}
function showPadHints() {
  $('#padHint').hidden = false;
  if (!document.querySelector('.padfocus') && G.state !== 'play') padFocus(padUI().find(e => e.classList.contains('primary')) || padUI()[0]);
}
addEventListener('gamepadconnected', () => { toast('Controller connected. Press A to start.'); });
// fullscreen: the button on every screen, F anywhere, or Tab in a round
const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
function toggleFS() {
  if (EMB) return;   // inside the collection, its own menu handles fullscreen
  const d = document.documentElement, blocked = () => toast('Fullscreen is blocked here. Open the game in its own tab to go fullscreen.');
  try {
    if (!fsEl()) { const go = d.requestFullscreen || d.webkitRequestFullscreen; if (!go) { blocked(); return; } const r = go.call(d, { navigationUI: 'hide' }); if (r && r.catch) r.catch(blocked); }
    else (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  } catch (e) { blocked(); }
}
['fullscreenchange', 'webkitfullscreenchange'].forEach(ev => document.addEventListener(ev, () => { document.documentElement.classList.toggle('fs', !!fsEl()); setTimeout(resize, 50); }));
addEventListener('keydown', e => { if (e.code === 'Tab' && G.state !== 'menu' && !(e.target && e.target.tagName === 'INPUT')) { e.preventDefault(); toggleFS(); } });
$('#fsBtn').addEventListener('click', toggleFS);
$('#musicBtn').addEventListener('click', () => setMuted(!muted));
setMuted(muted, true);

/* ---------- the menu ---------- */
function logoHTML() {
  const C = ['#ff4f9a', '#ffd23f', '#4ea6ff', '#3fdc7c', '#b07cff', '#ff8a3c'], R = [-6, 4, -3, 5, -4, 3, -5, 4, -3, 5, -4];
  let i = 0; return ['BLACK', 'FRIDAY'].map(w => [...w].map(ch => `<span style="--c:${C[i % 6]};--r:${R[i % 11]}deg;--i:${i++}">${ch}</span>`).join('')).join('<span class="gap" aria-hidden="true"></span>');
}
$('#logo').innerHTML = logoHTML();
try { $('#nameIn').value = localStorage.getItem('blackfriday.name') || ''; } catch (e) {}
let lastLobby = '';
function renderMenu() {
  if (NET.room && isHost() && !NET.solo && G.state === 'menu') {
    const lob = humans().map(p => ['h', p, nameOf(p)]), k = JSON.stringify(lob);
    if (k !== lastLobby) { lastLobby = k; NET.hostG = { ph: 'lobby', rid: NET.rid, ro: lob }; NET.room.presence({ g: NET.hostG }).catch(() => {}); }
  }
  if (EMB) return;
  $('#offRoom').hidden = !!NET.room; $('#inRoom').hidden = !NET.room;
  if (!NET.room) return;
  $('#codeBox').hidden = NET.solo; $('#codeOut').textContent = NET.code.toUpperCase();
  const hs = isHost() ? humans() : (NET.hostG && NET.hostG.ro ? NET.hostG.ro.filter(r => r[0] === 'h').map(r => r[1]) : [NET.myPeer].filter(Boolean));
  const names = isHost() ? hs.map(nameOf) : (NET.hostG && NET.hostG.ro ? NET.hostG.ro.filter(r => r[0] === 'h').map(r => r[2]) : [myName()]);
  let h = '';
  for (let i = 0; i < MAX_PLAYERS; i++) {
    if (i < hs.length) h += `<div class="seat" style="--b:${PLAYER_DEFS[i].css};--sk:#${new THREE.Color(PLAYER_DEFS[i].body).getHexString()}"><span class="mini"></span><span class="nm">${esc(names[i])}</span>${hs[i] === NET.myPeer ? '<span class="tag you">YOU</span>' : ''}</div>`;
    else h += `<div class="seat bot"><span class="mini" style="--b:#cfc6e6;--sk:#9a8fb5"></span><span class="nm">${esc(BOT_NAMES[i])}</span><span class="tag">BOT</span></div>`;
  }
  $('#seats').innerHTML = h;
  $('#seatCount').textContent = `${hs.length} of ${MAX_PLAYERS}`;
  $('#startBtn').hidden = !isHost();
  $('#roomStatus').textContent = NET.solo ? 'You and nine bots. Most money in the trunk gets away.' : isHost() ? `Share the code ${NET.code.toUpperCase()}. Bots fill the empty spots.` : 'Waiting on the host to open the doors.';
}
$('#soloBtn').addEventListener('click', () => enterRoom('solo'));
$('#hostBtn').addEventListener('click', () => enterRoom('host'));
$('#joinBtn').addEventListener('click', () => enterRoom('guest', $('#codeIn').value));
$('#codeIn').addEventListener('keydown', e => { if (e.key === 'Enter') enterRoom('guest', $('#codeIn').value); });
$('#startBtn').addEventListener('click', () => hostStart());
$('#leaveBtn').addEventListener('click', () => leaveRoom());
$('#nameIn').addEventListener('input', () => { if (NET.room && !NET.solo) NET.room.presence({ name: myName() }).catch(() => {}); });

/* ---------- inside the collection: start as soon as everyone's in ---------- */
let embWait = 0;
function embTick(dt) {
  if (!EMB || !NET.room || !isHost() || G.state !== 'menu' || EMB.started || !NET.myPeer) return;
  embWait += dt;
  const have = new Set(NET.room.peers().filter(p => !(p.isMe && p.sameTab) && p.presence && p.presence.sid && p.presence.role === 'guest').map(p => p.presence.sid));
  const want = (EMB.seats || []).filter(s => s !== EMB.sid);
  if (want.some(s => !have.has(s)) && embWait < 20) return;
  const bySid = new Map(NET.room.peers().filter(p => p.presence && p.presence.sid).map(p => [p.presence.sid, p.peer]));
  NET.order = want.filter(s => bySid.has(s)).map(s => bySid.get(s));
  EMB.started = true; hostStart();
}

/* ================= main loop ================= */
let last = performance.now();
const STEP = 1 / 60;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const inp = readInput(dt);
  if (G.state === 'intro' || G.state === 'play' || G.state === 'over') {
    roundTick(dt);
    const sub = dt > 0.034 ? 2 : 1, h = dt / sub;
    for (let k = 0; k < sub; k++) {
      if (G.state !== 'over') {
        controlMe(h, inp); if (k === 0) { inp.jump = inp.grab = inp.throw = inp.cart = inp.dive = false; }
        const me = W.players[W.me]; if (me) runBody(me, h);
        if (W.host) { hostReadGuests(h); hostTick(h); } else { guestTick(h); W.players.forEach(p => { if (p.slot !== W.me) remoteBodyTick(p, h); }); }
      }
    }
    if (!W.host && G.state === 'over') guestTick(dt);
    hitsTick();
    npcTick(dt); shelvesTick(dt); closingsTick(dt); darkTick(dt); policeTick(W.T, dt, G.endPhase === 'arrest' || G.endPhase === 'jail'); firesTick(G.T); fxTick(dt);
    if (G.endPhase !== 'jail') { W.players.forEach(p => { if (G.state === 'over' && p.slot !== END.winner) { p.knock = 0; p.freeze = 99; } animChar(p, dt); }); placeItems(dt); placeCarts(dt); }
    else jailTick(0);
    RIDES.forEach(R => { R.open = Math.max(0, R.open - dt); R.lidP.rotation.z = lerp(R.lidP.rotation.z, R.open > 0 ? -1.1 : 0, 0.25); R.ring.material.opacity = 0.55 + Math.sin(G.T * 5) * 0.35; });
    if (G.state === 'over') overTick(dt);
    if (G.state === 'intro') introCamera();
    else if (G.state === 'play' || (G.state === 'over' && G.endPhase === 'time')) playCamera(dt);
    roofsTick(dt);
    if (G.state !== 'over') hudTick(dt);
    tagsTick(); bubblesTick(dt);
    sendMine(dt);
    beatTick(dt);
  } else {
    // the menu: a slow drift over the plaza at night
    G.T += dt; const a = G.T * 0.06;
    camera.position.set(Math.cos(a) * 46, 22, Math.sin(a) * 34); camera.lookAt(0, 0, 0);
    npcTickMenu(dt); darkTick(dt); firesTick(G.T); roofsTick(dt);
    embTick(dt);
  }
  musicTick(dt);
  if (!window.__skip) renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
function npcTickMenu() {}
// the countdown: swoop down from high over the lot to behind your shoulder
function introCamera() {
  const k = smooth(clamp((W.T + CD_T) / (CD_T - 0.4), 0, 1));
  const p = W.players[W.me]; const tx = p ? p.x : 0, tz = p ? p.z : 0;
  CAM.x = tx; CAM.z = tz;
  const pitch = lerp(1.35, CAM.pitch, k), dist = lerp(60, 13, k), yaw = CAM.yaw + (1 - k) * 1.2;
  camera.position.set(tx - Math.sin(yaw) * Math.cos(pitch) * dist, 1.2 + Math.sin(pitch) * dist, tz - Math.cos(yaw) * Math.cos(pitch) * dist);
  camera.lookAt(lerp(0, tx, k), 1, lerp(0, tz, k));
}
(async () => {
  try {
    if (EMB) NET.api = makeBridgeRooms();
    else if (window.claude && typeof window.claude.use === 'function') NET.api = await window.claude.use('room');
    else if (/^https?:$/.test(location.protocol)) NET.api = makeWsRooms();
  } catch (e) { NET.api = null; }
  if (EMB && NET.api) enterRoom(EMB.role, 'embd');
  else if (!NET.api) $('#netNote').textContent = 'Online rooms need the game’s own site or Claude. Solo works anywhere.';
})();
toMenu();
window.__bf = { MUSIC, refreshCart, G, W, NET, STATS, SCHED, HITS, CAM, END, hostStart, enterRoom, standings, OUT, carSpot, ITEMS, STORES, BOXES, DISTRICT, RIDES };
window.__bfNPCS = () => NPCS.map(n => ({ kind: n.kind, x: n.x, z: n.z, vis: n.ch.root.visible }));
window.__bfPolice = () => POLICE.cars.map(c => ({ x: c.car.position.x, z: c.car.position.z, visible: c.car.visible }));
window.__lv = () => ({ state: G.state, T: +W.T.toFixed(2), bk: W.bk.slice(), me: W.me, phase: G.endPhase });
requestAnimationFrame(frame);
})();
</script>
</body>
</html>
