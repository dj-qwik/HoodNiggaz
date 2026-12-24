/* ================= our ride ================= */
const MY_CAR = makeCar(0x0d0c12, 0xb04cff, true);
MY_CAR.panes.R.front.visible = false;   // our window's rolled down
MY_CAR.inside.visible = false;          // and you can see inside
const DRIVER = makeChar(PLAYER_DEFS[5]), ME_CHAR = makeChar(PLAYER_DEFS[0]);
[DRIVER, ME_CHAR].forEach(c => { MY_CAR.body.add(c.root); c.root.visible = true; c.root.scale.setScalar(0.66); c.feet.forEach(f => { f.visible = false; }); });
DRIVER.root.position.set(0.1, 0.2, -0.42); DRIVER.root.rotation.y = Math.PI / 2;
DRIVER.arms.forEach(a => { a.rotation.x = -1.3; });
ME_CHAR.root.position.set(0.25, 0.22, 0.72); ME_CHAR.root.rotation.y = Math.PI / 2; ME_CHAR.tilt.rotation.z = -0.35;
const WHEEL = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.03, 8, 20), GUN_M); WHEEL.position.set(0.62, 1.12, -0.42); WHEEL.rotation.y = Math.PI / 2; WHEEL.rotation.x = 0.4; MY_CAR.body.add(WHEEL);
// the gun in your hand, in front of the camera: an uzi, your forearm and a gold watch
const FP = new THREE.Group(); camera.add(FP);
const FP_GUN = new THREE.Group(); FP.add(FP_GUN);
{
  const rec = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.09, 0.3), GUN_M); FP_GUN.add(rec);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.14, 10), GUN_M); bar.rotation.x = Math.PI / 2; bar.position.z = -0.21; FP_GUN.add(bar);
  const mag = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.2, 0.045), GUN_M); mag.position.set(0, -0.13, 0.03); FP_GUN.add(mag); FP_GUN.userData.mag = mag;
  const sight = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.03, 0.02), GUN_M); sight.position.set(0, 0.06, -0.12); FP_GUN.add(sight);
}
const FP_HAND_M = new THREE.MeshPhysicalMaterial({ color: PLAYER_DEFS[0].body, roughness: 0.34, clearcoat: 0.9 });
const FP_HAND = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 10), FP_HAND_M); FP_HAND.position.set(0, -0.07, 0.04); FP_GUN.add(FP_HAND);
const FP_ARM = new THREE.Mesh(capsuleGeo(0.05, 0.42, 14), FP_HAND_M); FP_ARM.rotation.x = Math.PI / 2 - 0.15; FP_ARM.position.set(0.02, -0.1, 0.28); FP_GUN.add(FP_ARM);
const FP_WATCH = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.016, 8, 18), GOLD); FP_WATCH.position.set(0.015, -0.09, 0.12); FP_GUN.add(FP_WATCH);
const FP_FLASH = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), FLASH_M); FP_FLASH.position.z = -0.3; FP_FLASH.visible = false; FP_GUN.add(FP_FLASH);
FP.position.set(0.2, -0.19, -0.46); FP.scale.setScalar(0.62); FP.rotation.y = 0.12; FP.visible = false;
FP.traverse(o => { if (o.isMesh) { o.renderOrder = 10; } });

/* ---------- hydraulics ----------
   The body tips up on its rear axle and chrome rams push it up over the front wheels: a real lowrider
   hop, nose high and back down. lift = how high the front bumper goes, in metres. */
const RAM_M = new THREE.MeshPhysicalMaterial({ color: 0xe8ecf4, roughness: 0.1, metalness: 1, clearcoat: 1 });
const RAMS = [[1.85, 0.62], [1.85, -0.62], [-1.9, 0.62], [-1.9, -0.62]].map(([x, z]) => {
  const g = new THREE.Group(), sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 1, 12), RAM_M), rod = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1, 10), RAM_M);
  const spring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.022, 6, 16), new THREE.MeshStandardMaterial({ color: 0xb04cff, roughness: 0.4 }));
  g.add(sleeve); g.add(rod); g.add(spring); MY_CAR.car.add(g);
  return { x, z, g, sleeve, rod, spring };
});
const HYD_PIV = new THREE.Vector2(-1.9, 0.46);
function setHydraulics(lift, roll) {
  const ang = Math.atan2(Math.max(0, lift), 3.75), c = Math.cos(ang), sn = Math.sin(ang), b = MY_CAR.body;
  b.rotation.set(roll || 0, 0, ang);
  b.position.set(HYD_PIV.x - (HYD_PIV.x * c - HYD_PIV.y * sn), HYD_PIV.y - (HYD_PIV.x * sn + HYD_PIV.y * c), 0);
  b.updateMatrix();
  RAMS.forEach(R => {
    const hub = _a.set(R.x, 0.46, R.z), top = _b.set(R.x, 0.62, R.z).applyMatrix4(b.matrix);
    const L = Math.max(0.05, hub.distanceTo(top));
    R.g.position.copy(hub).lerp(top, 0.5); R.g.quaternion.setFromUnitVectors(Y_AXIS, _v.subVectors(top, hub).normalize());
    R.sleeve.scale.set(1, Math.min(L, 0.35), 1); R.sleeve.position.y = -L / 2 + Math.min(L, 0.35) / 2;
    R.rod.scale.set(1, L, 1); R.rod.position.y = 0;
    R.spring.rotation.x = Math.PI / 2; R.spring.position.y = -L / 2 + 0.36;
  });
}

/* ================= the round ================= */
const G = {
  state: 'menu', T: 0, seed: 1, carS: S0, speed: 0, carPos: new THREE.Vector3(), R: {}, objs: [], props: [], shots: [],
  score: 0, combo: 0, lastKill: -9, mult: 1, kills: 0, civs: 0, fired: 0, hits: 0, best: 0,
  aimYaw: Math.PI / 2, aimPitch: 0.05, bloom: 0, cd: 0, ammo: 30, reloadT: 0, recoil: 0, overT: 0,
  routeDir() { return _v.set(this.R.fx, 0, this.R.fz); },
  carDist(p) { return Math.hypot(p.x - this.carPos.x, p.z - this.carPos.z); },
  recentShotNear(p, r) { return this.shots.some(s => s.p.distanceToSquared(p) < r * r && this.T - s.t < 1); },
  pinged() { const f = $('#flashHit'); f.style.opacity = 1; setTimeout(() => { f.style.opacity = 0; }, 90); },
  addProp(o) { this.props.push(o); if (this.curEv) (this.curEv.objs = this.curEv.objs || []).push(o); },
  tink(p, a) { puff('spark', p, 4); SFX.tink(); popText(p, a && a.kind === 'grandma' ? 'UNFAZED' : 'TINK', 'zero'); },
  registerHit, explode
};
const MAG = 30, FIRE_GAP = 1 / 11, RELOAD_T = 1.05, COMBO_WIN = 2.8;
const multFor = c => Math.min(4, 1 + Math.floor(Math.max(0, c - 1) / 3) * 0.5);
const dblOn = () => G.T >= ROUND_T - 5 && G.T < ROUND_T;
function addPoints(n, at, cls, label) {
  G.score += n; $('#scoreN').textContent = G.score.toLocaleString(); const el = $('#scoreN'); el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
  popText(at, label || ((n > 0 ? '+' : '−') + Math.abs(n).toLocaleString()), cls);
}
function hitMark(kind) { const c = $('#cross'); c.className = ''; void c.offsetWidth; c.className = 'hit ' + (kind || ''); }
function registerHit(t, killed, ptsOverride) {
  G.hits++;
  const at = t.pos ? _a.set(t.pos.x, t.pos.y + 1.6, t.pos.z) : _a.copy(G.carPos);
  if (!killed) { hitMark(t.civ ? 'civ' : ''); return; }
  if (t.civ && !ptsOverride) {
    G.civs++; G.combo = 0; hitMark('civ'); rumble(220, 0.2, 0.7); SFX.civ(); addPoints(-100, at, 'neg', '−100 CIVILIAN'); return;
  }
  const base = ptsOverride || t.points || 100;
  G.combo = G.T - G.lastKill <= COMBO_WIN ? G.combo + 1 : 1; G.lastKill = G.T; G.kills++;
  G.best = Math.max(G.best, G.combo);
  const m = multFor(G.combo) * (dblOn() ? 2 : 1), pts = Math.round(base * m);
  hitMark('kill'); SFX.kill(G.combo);
  const cls = base >= 1000 ? 'big' : base >= 250 ? 'gold' : '';
  const name = base === 500 ? ' GOLD' : base === 1000 ? ' BOSS' : base === 750 ? ' GOLDEN PIPE' : base === 250 ? ' RIDE' : base === 200 ? ' BOOM' : '';
  addPoints(pts, at, cls, '+' + pts.toLocaleString() + name + (m > 1 ? ' ×' + m : ''));
  if (base === 500) SFX.gold();
}
// a blast: everything close goes; red barrels nearby go too
function explode(p, r, src) {
  G.objs.forEach(o => {
    if (o === src || !o.alive) return;
    const d = Math.hypot(o.pos.x - p.x, o.pos.z - p.z);
    if (d > r) return;
    _b.set(o.pos.x - p.x, 0, o.pos.z - p.z).normalize();
    if (o instanceof Barrel) setTimeout(() => o.hit(o.pos, _b, G), 120 + d * 30);
    else if (o instanceof GangCar) { o.hp = Math.min(o.hp, 1); setTimeout(() => o.alive && o.hit(o.pos, _b, G), 150); }
    else if (o instanceof Actor && !o.immune) { o.hp = 1; o.hit(_v.set(o.pos.x, o.pos.y + 1, o.pos.z), _b, G); o.vel.multiplyScalar(2.2); o.vel.y += 5; chunks(o.pos, 5, 1); }
  });
}

/* ---------- people in and out of the street, as the car gets close ---------- */
function evRng(ev) { return mulberry(G.seed * 131 + ev.id * 7919 + 17); }
function spawn(ev) {
  ev.live = true; ev.objs = ev.objs || []; G.curEv = ev;
  const rng = evRng(ev), push = o => { ev.objs.push(o); G.objs.push(o); };
  const actor = (kind, P, look) => {
    if (!P) return null;
    const a = new Actor(ev, kind, look || lookFor(kind, rng), P);
    if (P.win && P.how === 'win' && P.win.idx >= 0) { _m4.makeScale(0, 0, 0); CITY.winMesh.setMatrixAt(P.win.idx, _m4); CITY.winMesh.instanceMatrix.needsUpdate = true; ev.opened = (ev.opened || []).concat(P.win); }
    push(a); return a;
  };
  switch (ev.type) {
    case 'gang': actor('gang', placeFor(rng, ev.sE, 'gang', ev.ph)); break;
    case 'civ': actor('civ', placeFor(rng, ev.sE, 'civ', ev.ph)); break;
    case 'duo': actor('gang', placeFor(rng, ev.sE, 'gang', ev.ph)); actor('gang', placeFor(rng, ev.sE + 2.5, 'gang', ev.ph)); break;
    case 'golden': { const a = actor('golden', placeFor(rng, ev.sE, 'gang', Math.min(ev.ph, 1))); if (a) { a.life = 3.4; puff('gold', a.pos.clone().add(_v.set(0, 1, 0)), 16, 2, 1, 1.5); if (Math.random() < 0.6) say(a, GOLD_WORDS(), 2, true); } break; }
    case 'barrel': {
      const P = placeFor(rng, ev.sE, 'civ', 0); if (!P || P.how !== 'walk') break;
      const b = new Barrel(ev, P); push(b);
      for (let k = 0; k < 2 + (rng() < 0.4 ? 1 : 0); k++) { const Q = Object.assign({}, P, { pos: P.pos.clone().addScaledVector(P.along, (k - 1) * 1.6 + (rng() - 0.5)).addScaledVector(P.out, -0.6 + rng() * 1.2), from: null }); actor('gang', Q); }
      if (rng() < 0.35) { const Q = Object.assign({}, P, { pos: P.pos.clone().addScaledVector(P.along, 4 + rng() * 2), from: null }); actor('civ', Q); }
      break;
    }
    case 'gangcar': { const c = new GangCar(ev, G, ev.ph >= 2 || rng() < 0.4); push(c); c.riders.forEach(a => push(a)); break; }
    case 'leader': {
      const P = placeFor(rng, ev.sE, 'gang', 0); if (!P) break;
      const L = actor('leader', P); if (!L) break;
      say(L, BOSS_WORDS(), 2.6, true);
      [-1.7, 1.7].forEach(o => actor('gang', Object.assign({}, P, { pos: P.pos.clone().addScaledVector(P.along, o), from: P.from ? P.from.clone().addScaledVector(P.along, o) : null })));
      break;
    }
    case 'pipe': {
      const at = sideAt(ev.sE); if (!at || !at.row) break;
      const b = at.row.blds.find(q => at.u >= q.u0 && at.u <= q.u1) || at.row.blds[0]; if (!b) break;
      const roof = rng() < 0.6, [x, z] = segPoint(at.S, at.side, clamp(at.u, b.u0 + 1, b.u1 - 1), roof ? SIDE + 0.5 : SIDE - 0.7);
      push(new GoldPipe(ev, new THREE.Vector3(x, roof ? b.h + 0.95 : 3.75, z))); break;
    }
    case 'scene': buildScene(ev, G).forEach(a => push(a)); break;
  }
  G.curEv = null;
}
function despawn(ev) {
  ev.live = false; ev.done = true;
  (ev.objs || []).forEach(o => { if (o.remove) o.remove(); else if (o.root) scene.remove(o.root); });
  (ev.props || []).forEach(p => scene.remove(p));
  G.objs = G.objs.filter(o => o.ev !== ev); G.props = G.props.filter(o => !(ev.objs || []).includes(o));
  (ev.opened || []).forEach(w => { CITY.winMesh.setMatrixAt(w.idx, w.m); }); if (ev.opened) CITY.winMesh.instanceMatrix.needsUpdate = true;
  ev.objs = [];
}
function streetTick(dt) {
  const s = G.carS;
  for (const ev of EVENTS) {
    if (ev.done) continue;
    if (!ev.live) { if (s >= ev.sE - (ev.type === 'golden' ? 30 : LEAD)) spawn(ev); else if (ev.sE - LEAD > s + 5) break; continue; }
    let far = s > ev.sE + BEHIND;
    if (ev.type === 'gangcar') { const c = ev.objs.find(o => o instanceof GangCar); if (c) far = s > c.s + BEHIND; }
    if (far) despawn(ev);
  }
  for (const o of G.objs) {
    o.update(dt, G);
    if (o.life != null && o.alive) { o.life -= dt; if (o.life <= 0) { o.alive = false; o.root.visible = false; puff('gold', o.pos.clone().add(_v.set(0, 1, 0)), 14, 2, 1, 1.5); } }
  }
  // the boss's health bar
  G.objs.forEach(o => {
    if (o.kind !== 'leader') return;
    if (!o.bar) { o.bar = document.createElement('div'); o.bar.className = 'hbar'; o.bar.innerHTML = '<b>THE BOSS</b><i></i>'; $('#bars').appendChild(o.bar); }
    const s2 = o.alive && toScreen(_v.set(o.pos.x, o.pos.y + 2.7 * o.size, o.pos.z), _sp);
    o.bar.hidden = !s2; if (s2) { o.bar.style.left = _sp.x + 'px'; o.bar.style.top = _sp.y + 'px'; o.bar.querySelector('i').style.width = (o.hp / o.maxHp * 100) + '%'; }
  });
}

/* ---------- shooting ---------- */
const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _hit = new THREE.Vector3(), SPH = [];
function fire() {
  G.cd = FIRE_GAP; G.ammo--; G.fired++; G.recoil = 1;
  camera.getWorldPosition(_o); camera.getWorldDirection(_d);
  // spray opens up the longer you hold it; short bursts stay on target
  const sp = 0.004 + G.bloom; _d.x += (Math.random() - 0.5) * 2 * sp; _d.y += (Math.random() - 0.5) * 2 * sp; _d.z += (Math.random() - 0.5) * 2 * sp; _d.normalize();
  G.bloom = Math.min(0.045, G.bloom + 0.0045);
  rumble(45, 0.35, 0.12);
  SPH.length = 0;
  G.objs.forEach(o => o.spheres && o.spheres(SPH)); G.props.forEach(o => o.spheres(SPH));
  let best = 160, target = null;
  for (const [x, y, z, r, o] of SPH) {
    const ox = x - _o.x, oy = y - _o.y, oz = z - _o.z, t = ox * _d.x + oy * _d.y + oz * _d.z;
    if (t < 0.3 || t > best) continue;
    const dd = ox * ox + oy * oy + oz * oz - t * t; if (dd > r * r) continue;
    const th = t - Math.sqrt(r * r - dd); if (th < best) { best = th; target = o; }
  }
  const wall = rayBoxes(_o, _d, best);
  if (wall) { best = wall.t; target = null; }
  let ground = false;
  if (!target && _d.y < 0) { const tg = (_o.y - CURB_Y * 0.5) / -_d.y; if (tg < best) { best = tg; ground = true; } }
  _hit.copy(_o).addScaledVector(_d, best);
  FP_FLASH.getWorldPosition(_a); tracer(_a, _hit, false);
  FP_FLASH.visible = true; FP_FLASH.scale.setScalar(0.8 + Math.random() * 0.6); FP_FLASH.rotation.z = Math.random() * 3;
  SFX.gun();
  G.shots.push({ p: _hit.clone(), t: G.T }); if (G.shots.length > 30) G.shots.shift();
  if (target) target.hit(_hit, _d, G);
  else if (wall || ground) puff('dust', _hit, 1, 0.25, 0.2, 0.6), puff('spark', _hit, 2);
}
function updateGun(dt, inp) {
  G.cd -= dt; G.bloom = Math.max(0, G.bloom - dt * (inp.fire ? 0.01 : 0.09));
  if (G.reloadT > 0) { G.reloadT -= dt; if (G.reloadT <= 0) { G.ammo = MAG; renderAmmo(); } }
  if ((inp.reload && G.ammo < MAG && G.reloadT <= 0) || (inp.fire && G.ammo <= 0 && G.reloadT <= 0)) { G.reloadT = RELOAD_T; SFX.reload(); }
  if (G.state === 'play' && inp.fire && G.reloadT <= 0) {
    while (G.cd <= 0 && G.ammo > 0) { fire(); renderAmmo(); }
  }
  G.recoil = Math.max(0, G.recoil - dt * 9);
  FP_FLASH.visible = FP_FLASH.visible && G.cd > FIRE_GAP - 0.04;
  const r = G.reloadT > 0 ? Math.sin(clamp(1 - G.reloadT / RELOAD_T, 0, 1) * Math.PI) : 0;
  FP_GUN.position.set(0, -r * 0.18 - G.recoil * 0.01, G.recoil * 0.05);
  FP_GUN.rotation.set(G.recoil * 0.12 - r * 0.6, 0, r * 0.5);
  FP_GUN.userData.mag.position.y = -0.13 - r * 0.15;
  $('#cross').style.setProperty('--sp', (G.bloom * 260).toFixed(1) + 'px');
}
let lastAmmo = -1;
function renderAmmo() {
  if (lastAmmo === G.ammo && !G.reloadT) return; lastAmmo = G.ammo;
  $('#ammoN').innerHTML = G.ammo + '<small> / ∞</small>';
  $('#clip').innerHTML = [...Array(MAG)].map((_, i) => `<i class="${i < G.ammo ? '' : 'off'}"></i>`).join('');
  $('#reloadTxt').hidden = !(G.reloadT > 0 || G.ammo === 0);
}

/* ---------- controls ---------- */
const KEY = {}, MOUSE = { fire: false, lock: false }, TOUCH = { fire: false, reload: false, on: false };
let padPrev = {};
addEventListener('keydown', e => {
  if (e.target && e.target.tagName === 'INPUT') return;
  KEY[e.code] = true; initAudio();
  if (e.code === 'KeyM') setMuted(!muted);
  if (e.code === 'KeyF') toggleFS();
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && G.state !== 'menu') e.preventDefault();
});
addEventListener('keyup', e => { KEY[e.code] = false; });
const cv = $('#game');
cv.addEventListener('mousedown', e => {
  initAudio();
  if (G.state === 'play' || G.state === 'intro') {
    if (!document.pointerLockElement && cv.requestPointerLock) { try { const r = cv.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (err) {} }
    if (e.button === 0) MOUSE.fire = true; if (e.button === 2) KEY.__reload = true;
  }
});
addEventListener('mouseup', e => { if (e.button === 0) MOUSE.fire = false; if (e.button === 2) KEY.__reload = false; });
cv.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousemove', e => {
  if (G.state !== 'play' && G.state !== 'intro') return;
  if (!document.pointerLockElement && e.pointerType === 'touch') return;
  if (!document.pointerLockElement && !e.buttons && !MOUSE.free) return;   // without the lock, aim while a button is down
  aimBy(e.movementX * 0.0022, e.movementY * 0.0022);
});
document.addEventListener('pointerlockchange', () => { MOUSE.lock = !!document.pointerLockElement; });
function aimBy(dx, dy) { G.aimYaw = clamp(G.aimYaw + dx, 0.2, 2.95); G.aimPitch = clamp(G.aimPitch - dy, -0.45, 0.95); }
// touch: drag anywhere to aim, hold FIRE, tap RELOAD
let touchId = null, tx = 0, ty = 0;
cv.addEventListener('touchstart', e => { TOUCH.on = true; $('#touch').hidden = false; initAudio(); const t = e.changedTouches[0]; if (touchId === null) { touchId = t.identifier; tx = t.clientX; ty = t.clientY; } e.preventDefault(); }, { passive: false });
cv.addEventListener('touchmove', e => { for (const t of e.changedTouches) if (t.identifier === touchId) { aimBy((t.clientX - tx) * 0.0045, (t.clientY - ty) * 0.0045); tx = t.clientX; ty = t.clientY; } e.preventDefault(); }, { passive: false });
cv.addEventListener('touchend', e => { for (const t of e.changedTouches) if (t.identifier === touchId) touchId = null; });
[['#tFire', 'fire'], ['#tReload', 'reload']].forEach(([id, k]) => {
  const el = $(id);
  el.addEventListener('touchstart', e => { TOUCH[k] = true; el.classList.add('on'); initAudio(); e.preventDefault(); }, { passive: false });
  el.addEventListener('touchend', e => { TOUCH[k] = false; el.classList.remove('on'); e.preventDefault(); }, { passive: false });
});
if (matchMedia('(pointer: coarse)').matches) { TOUCH.on = true; $('#touch').hidden = false; }
/* ---------- controllers ----------
   In a ride: right stick (or left) aims with a little aim assist, RT/RB/A shoots, X/LB reloads, and the
   controller rumbles with every shot and blast. In the menus: D-pad or stick moves between buttons,
   A presses, B backs out, Start does the big button. Any controller plugged in works for you. */
const PAD = { prev: {}, used: false, navT: 0, lastAt: -9 };
const padList = () => navigator.getGamepads ? [...navigator.getGamepads()].filter(p => p && p.connected !== false) : [];
function rumble(ms, weak, strong) {
  if (!PAD.used) return;
  padList().forEach(p => { const v = p.vibrationActuator; if (v && v.playEffect) v.playEffect('dual-rumble', { duration: ms, weakMagnitude: weak, strongMagnitude: strong }).catch(() => {}); });
}
// the nearest bad guy close to the crosshair, as yaw/pitch offsets from where you're aiming
function assistTarget() {
  let best = null, bd = 0.09;
  for (const o of G.objs) {
    if (!o.alive || !o.pos || !o.hostile && !(o instanceof GangCar) && !(o instanceof Barrel) || (o.root && !o.root.visible)) continue;
    const dx = o.pos.x - camera.position.x, dz = o.pos.z - camera.position.z, d = Math.hypot(dx, dz);
    if (d > 60 || d < 1.5) continue;
    let dy = Math.atan2(dz, dx) - G.R.h - G.aimYaw; dy = ((dy + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    const dp = Math.atan2(o.pos.y + (o.size || 1) * 1.1 - camera.position.y, d) - G.aimPitch;
    const e = Math.hypot(dy, dp); if (e < bd) { bd = e; best = { dy, dp }; }
  }
  return best;
}
function padUI() {
  // menus and the results card: move between the buttons that are showing
  const list = [...document.querySelectorAll('#menu button, #result button')].filter(el => el.offsetParent && !el.hidden && !el.disabled && !el.closest('[hidden]'));
  return list;
}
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
  const inp = { fire: MOUSE.fire || !!KEY.Space || TOUCH.fire, reload: !!KEY.KeyR || !!KEY.__reload || TOUCH.reload };
  const k = 1.8 * dt;
  if (KEY.ArrowLeft) aimBy(-k, 0); if (KEY.ArrowRight) aimBy(k, 0); if (KEY.ArrowUp) aimBy(0, -k); if (KEY.ArrowDown) aimBy(0, k);
  const pads = padList();
  let stick = 0, menuX = 0, menuY = 0;
  const playing = G.state === 'play' || G.state === 'intro';
  pads.forEach(p => {
    const prev = PAD.prev[p.index] || (PAD.prev[p.index] = {});
    const b = i => !!(p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > 0.4));
    const tap = i => b(i) && !prev[i];
    // sticks: round dead zone, then a curve so small moves are fine and full tilt is quick
    const st = (ix, iy) => { const x = p.axes[ix] || 0, y = p.axes[iy] || 0, m = Math.hypot(x, y); if (m < 0.16) return [0, 0, 0]; const f = Math.pow(Math.min(1, (m - 0.16) / 0.84), 1.8) / m; return [x * f, y * f, Math.min(1, m)]; };
    const R = st(2, 3), L = st(0, 1), S = R[2] ? R : L;
    if (S[2] || p.buttons.some(x => x && x.pressed)) { if (!PAD.used) { PAD.used = true; PAD.woke = true; showPadHints(); } PAD.lastAt = performance.now(); }
    if (playing) {
      if (S[2]) {
        stick = Math.max(stick, S[2]);
        // aim assist: slows down over a target and drifts gently onto it
        const T = assistTarget(), slow = T ? 0.5 : 1;
        aimBy(S[0] * 3.0 * slow * dt * (S[2] > 0.95 ? 1.35 : 1), S[1] * 2.2 * slow * dt);
        if (T) aimBy(T.dy * Math.min(1, 4 * dt) * S[2], -T.dp * Math.min(1, 4 * dt) * S[2]);
      }
      if (b(7) || b(5) || b(0)) inp.fire = true;
      if (b(2) || b(4)) inp.reload = true;
      // D-pad nudges the aim a little at a time
      if (b(14)) aimBy(-1.2 * dt, 0); if (b(15)) aimBy(1.2 * dt, 0); if (b(12)) aimBy(0, -1.2 * dt); if (b(13)) aimBy(0, 1.2 * dt);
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
addEventListener('gamepadconnected', () => { toast('Controller connected. Press A to ride.'); });
function toggleFS() {
  try {
    if (!document.fullscreenElement) { const r = document.documentElement.requestFullscreen(); if (r && r.catch) r.catch(() => toast('Fullscreen is blocked here.')); }
    else document.exitFullscreen();
  } catch (e) { toast('Fullscreen is blocked here.'); }
}
$('#fsBtn').addEventListener('click', toggleFS);
$('#musicBtn').addEventListener('click', () => setMuted(!muted));
setMuted(muted, true);

/* ---------- the camera ---------- */
const _cp = new THREE.Vector3(), _ct = new THREE.Vector3();
function placeCar(dt) {
  routeAt(G.carS, G.R); const R = G.R;
  MY_CAR.car.position.set(R.x + R.rx * LANE, 0, R.z + R.rz * LANE); MY_CAR.car.rotation.y = -R.h;
  // hydraulics bounce on the beat, and a lean through the corners
  BEAT.thump = Math.max(0, BEAT.thump - dt * 5);
  const turn = (ROUTE.ph[Math.min(ROUTE.n - 1, R.i + 6)] - ROUTE.ph[R.i]);
  const tw = ((turn + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  setHydraulics(BEAT.thump * 0.16, -tw * 0.25 * clamp(G.speed / 10, 0, 1));
  MY_CAR.wheels.forEach(w => { w.spin.rotation.z -= G.speed * dt / 0.46; });
  if (Math.abs(tw) > 0.35 && G.speed > 6 && !G.screeched) { G.screeched = 1; SFX.screech(); } if (Math.abs(tw) < 0.1) G.screeched = 0;
  G.carPos.copy(MY_CAR.car.position).add(_v.set(0, 1, 0));
  WHEEL.rotation.z = tw * 2;
  MY_CAR.car.updateMatrixWorld();
  sun.position.set(G.carPos.x + 30, 60, G.carPos.z + 20); sun.target.position.copy(G.carPos);
}
function fpCamera() {
  _cp.set(0.3, 1.42, 1.25).applyMatrix4(MY_CAR.body.matrixWorld);   // leaning right out of the window
  const wy = G.R.h + G.aimYaw, cp = Math.cos(G.aimPitch);
  _ct.set(_cp.x + Math.cos(wy) * cp, _cp.y + Math.sin(G.aimPitch), _cp.z + Math.sin(wy) * cp);
  camera.position.copy(_cp); camera.lookAt(_ct);
  if (SHAKE.t > 0) { camera.rotation.x += (Math.random() - 0.5) * SHAKE.t * 0.05; camera.rotation.y += (Math.random() - 0.5) * SHAKE.t * 0.05; }
}
function orbitCamera(k, around) {   // the outside shot: k=0 front-right, k=1 at the passenger window
  const c = MY_CAR.car; c.updateMatrixWorld();
  const a = lerp(0.35, 1.5, smooth(k)), r = lerp(around ? 9 : 8, 1.4, smooth(k)), y = lerp(2.6, 1.42, smooth(k));
  _cp.set(Math.cos(a) * r + (around ? 0 : 0.2), y, Math.sin(a) * r + 0.2).applyMatrix4(c.matrixWorld);
  _ct.set(lerp(0.2, 0.3 + Math.cos(G.aimYaw) * 4, smooth(k)), lerp(1.0, 1.42, smooth(k)), lerp(0.4, 1.25 + Math.sin(G.aimYaw) * 4, smooth(k))).applyMatrix4(c.matrixWorld);
  camera.position.copy(_cp); camera.lookAt(_ct);
}

/* ================= the room =================
   Inside Claude the artifact's room feature; on our own server a WebSocket at /ws; inside the
   Hood Niggaz menu, the menu's room passed through. One host runs it: it picks the seed and who's
   seated (bots in every empty seat). Everyone rides the same streets on their own screen and shares
   only their score, so the leaderboard is live and nobody waits on anybody. */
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
  initAudio(); try { localStorage.setItem('sundaydriveby.name', myName()); } catch (e) {}
  if (role === 'solo') { Object.assign(NET, { room: makeLocalRoom(), role: 'host', solo: true, code: '', myPeer: 'solo', order: [], hostG: null }); NET.unsub.push(NET.room.onPeers(onPeers)); renderMenu(); return; }
  if (!NET.api) { toast("Online rooms aren't available here. Ride solo instead."); return; }
  code = String(code || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  if (role === 'host' && !EMB) { const CH = 'abcdefghjkmnpqrstuvwxyz23456789'; code = ''; for (let i = 0; i < 4; i++) code += CH[Math.floor(Math.random() * CH.length)]; }
  if (code.length !== 4) { toast('Room codes are four letters.'); return; }
  $('#netNote').textContent = 'Connecting…';
  try {
    const r = await NET.api.join('sundaydriveby-' + code);
    Object.assign(NET, { room: r, role, solo: false, code, myPeer: null, order: [], hostG: null, joinedAt: performance.now() });
    NET.unsub.push(r.onPeers(onPeers, () => leaveRoom('Lost the connection to the room.')));
    r.presence({ app: 'sdb', role, name: myName(), sid: EMB ? EMB.sid : null }).catch(() => {});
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
  ch.peers.forEach(p => { const pr = p.presence || {}; if (!(p.isMe && p.sameTab) && pr.app === 'sdb' && pr.role === 'guest' && !NET.order.includes(p.peer)) NET.order.push(p.peer); });
  if (!isHost()) {
    const h = ch.peers.find(p => !(p.isMe && p.sameTab) && p.presence && p.presence.app === 'sdb' && p.presence.role === 'host' && p.presence.g);
    if (h) {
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
function hostStart() {
  if (!isHost() || !NET.myPeer) return;
  const hs = humans(), bots = shuffleWith(Math.random, BOT_NAMES);
  let b = 0;
  const ro = [];
  hs.forEach(p => ro.push(['h', p, nameOf(p), sidOf(p)]));
  while (ro.length < MAX_PLAYERS) { const nm = (EMB && EMB.bots && EMB.bots[b]) || bots[b]; ro.push(['c', '', nm, '', 0.6 + ((b * 37) % 10) / 20]); b++; }
  const g = { ph: 'play', rid: (NET.rid || 0) + 1 + Math.floor(Math.random() * 1000), seed: (Math.random() * 2 ** 31) | 0, ro };
  NET.hostG = g; NET.room.presence({ g }).catch(() => {});
  beginRound(g);
}

/* ================= bots ================= */
// bots don't drive anything: from the same seed, each one "gets" some of the round's targets
// (better bots get more) and their score climbs as the clock passes those moments
const BOTS = [];
function planBots(ro, seed) {
  BOTS.length = 0;
  const worth = { gang: [100, 0.5], duo: [100, 0.5, 2], golden: [500, 0.32], barrel: [200, 0.4], gangcar: [250, 0.32], leader: [1000, 0.42], pipe: [750, 0.12], scene: [0, 0], civ: [0, 0] };
  ro.forEach((r, i) => {
    if (r[0] !== 'c') return;
    const skill = r[4] || 0.8, rng = mulberry(seed + i * 977), kills = [];
    EVENTS.forEach(ev => {
      const w = worth[ev.type]; if (!w) return;
      const n = ev.type === 'barrel' ? 1 : (w[2] || 1);
      for (let k = 0; k < n; k++) if (w[0] && rng() < w[1] * skill * 0.85) kills.push([ev.t + 0.6 + rng() * 2.4, w[0]]);
      if (ev.type === 'barrel' && rng() < 0.4 * skill) kills.push([ev.t + 1.2, 100], [ev.t + 1.25, 100]);
      if (ev.type === 'leader' && rng() < 0.4 * skill) kills.push([ev.t + 1, 100]);
      if (ev.type === 'scene' && ev.scene === 'shoe' && rng() < 0.6 * skill) kills.push([ev.t + 1, 100]);
      if ((ev.type === 'civ' || ev.type === 'scene') && rng() < 0.07 * (1.5 - skill)) kills.push([ev.t + 1 + rng() * 2, -100]);
    });
    kills.forEach(k => { k[0] = Math.max(k[0], CD_T + 0.6 + (k[0] % 1)); });   // nobody scores before the car rolls
    kills.sort((a, b) => a[0] - b[0]);
    let sc = 0, combo = 0, last = -9; const tl = [];
    kills.forEach(([t, v]) => {
      if (t > ROUND_T) return;
      if (v < 0) { sc += v; combo = 0; tl.push([t, sc]); return; }
      combo = t - last <= COMBO_WIN ? combo + 1 : 1; last = t;
      sc += Math.round(v * multFor(combo) * (t >= ROUND_T - 5 ? 2 : 1)); tl.push([t, sc]);
    });
    BOTS[i] = tl;
  });
}
function botScore(i, T) { const tl = BOTS[i]; if (!tl) return 0; let s = 0; for (const [t, v] of tl) { if (t > T) break; s = v; } return s; }

/* ================= leaderboard ================= */
function standings() {
  return NET.ro.map((r, i) => {
    let sc = 0;
    if (r[0] === 'c') sc = botScore(i, Math.min(G.T, ROUND_T));
    else if (i === NET.me) sc = G.score;
    else { const p = NET.room && NET.room.peers().find(x => x.peer === r[1]), s = p && p.presence && p.presence.sc; sc = s && s[0] === NET.rid ? s[1] : 0; }
    if (NET.fin && NET.fin[i] != null) sc = NET.fin[i];
    return { i, name: r[2], sc, me: i === NET.me, bot: r[0] === 'c' };
  }).sort((a, b) => b.sc - a.sc || a.i - b.i);
}
let boardBuilt = false, lastBoard = 0;
function fitBoard() { $('#board').style.transform = `translateY(-50%) scale(${clamp((innerHeight - 190) / 340, 0.55, 1)})`; $('#board').style.transformOrigin = 'left center'; }
addEventListener('resize', fitBoard); fitBoard();
function renderBoard(force) {
  const now = performance.now(); if (!force && now - lastBoard < 200) return; lastBoard = now;
  const box = $('#board');
  if (!boardBuilt) {
    box.innerHTML = NET.ro.map((r, i) => `<div class="r${i === NET.me ? ' me' : ''}" data-i="${i}"><span class="p"></span><span class="mini" style="--b:${PLAYER_DEFS[i].css};--sk:#${new THREE.Color(PLAYER_DEFS[i].body).getHexString()}"></span><span class="nm">${esc(r[2])}</span><span class="sc">0</span></div>`).join('');
    boardBuilt = true;
  }
  const st = standings();
  st.forEach((e, k) => {
    const el = box.children[e.i]; if (!el) return;
    el.style.transform = `translateY(${k * 34}px)`; el.querySelector('.p').textContent = k + 1; el.querySelector('.sc').textContent = e.sc.toLocaleString();
    if (e.me) $('#rankV').innerHTML = (k + 1) + '<small>/' + NET.ro.length + '</small>';
  });
}

/* ================= flow ================= */
function beginRound(g) {
  initAudio();
  NET.rid = g.rid; NET.ro = g.ro; NET.fin = null; NET.me = g.ro.findIndex(r => r[0] === 'h' && r[1] === NET.myPeer);
  G.seed = g.seed;
  // clear the last round
  EVENTS.forEach(ev => { if (ev.live) despawn(ev); });
  G.objs.forEach(o => o.remove && o.remove()); G.objs = []; G.props = [];
  clearWinner(); clearLabels(); DROP.forEach(D => { D.live = false; }); CHUNK.forEach(C => { C.live = false; }); POOLS.forEach(P => { P.m.visible = false; });
  // the streets for this seed
  buildRoute(mulberry(g.seed), carS(ROUND_T + 8) + LEAD + 40);
  buildCity(mulberry(g.seed ^ 0x9e3779b9));
  genEvents(g.seed);
  // our ride gets a fresh candy paint job each round
  MY_CAR.paint.color.set(pick(mulberry(g.seed ^ 0x51ed), [0x0d0c12, 0xb0122a, 0x0f6b6b, 0x1d3fa8, 0x2a1650, 0x0d0c12, 0x6b0f5a, 0x14532d]));
  planBots(g.ro, g.seed);
  Object.assign(G, { state: 'intro', T: 0, carS: S0, speed: 0, score: 0, combo: 0, lastKill: -9, kills: 0, civs: 0, fired: 0, hits: 0, best: 0, aimYaw: Math.PI / 2, aimPitch: 0.06, bloom: 0, cd: 0, ammo: MAG, reloadT: 0, overT: 0, shots: [], sent: 0, lastCd: -1, dblSaid: false, phaseSaid: 0 });
  const def = PLAYER_DEFS[Math.max(0, NET.me)];
  FP_HAND_M.color.set(def.body);
  ME_CHAR.root.parent.remove(ME_CHAR.root); scene.remove(ME_CHAR.root);
  const mine = makeChar(def); mine.root.visible = true; mine.root.scale.setScalar(0.66); mine.feet.forEach(f => { f.visible = false; }); mine.root.position.set(0.25, 0.22, 0.72); mine.root.rotation.y = Math.PI / 2; mine.tilt.rotation.z = -0.35; MY_CAR.body.add(mine.root);
  Object.assign(ME_CHAR, mine);
  boardBuilt = false; lastAmmo = -1; renderAmmo(); $('#scoreN').textContent = '0'; $('#combo').style.opacity = 0;
  $('#menu').hidden = true; $('#hud').hidden = false; $('#hud').classList.remove('showres'); $('#result').hidden = true; G.resShown = false; $('#intro').hidden = false; $('#dbl').hidden = true; $('#confetti').innerHTML = '';
  bigText(''); renderBoard(true);
  BEAT.on = true; BEAT.loud = 0.3; SFX.rev(); playMusic(null);
  if (EMB) { EMB.ok = true; embPost({ t: 'started' }); }
}
function bigText(t, cls) { const b = $('#big'); b.innerHTML = ''; if (!t) return; const s = document.createElement('span'); s.textContent = t; s.className = cls || ''; b.appendChild(s); }
function roundTick(dt) {
  G.T += dt; const T = G.T;
  G.speed = speedAt(T); G.carS = carS(T);
  if (G.state === 'intro') {
    const c = Math.ceil(CD_T - T);
    if (c !== G.lastCd && c <= 3 && c >= 1) { G.lastCd = c; bigText(String(c)); SFX.tick(); }
    if (T >= CD_T) { G.state = 'play'; bigText('ROLL OUT!', 'pink'); SFX.go(); $('#intro').hidden = true; setTimeout(() => { if (G.state === 'play') bigText(''); }, 900); }
  }
  if (G.state === 'play') {
    const ph = phaseAt(T);
    if (ph > G.phaseSaid) { G.phaseSaid = ph; bigText(['', 'SPEEDING UP', 'ROOFTOPS!', 'PANDEMONIUM!'][ph], 'sm' + (ph === 3 ? ' pink' : '')); setTimeout(() => { if (G.state === 'play') bigText(''); }, 1400); }
    BEAT.loud = [0.3, 0.5, 0.75, 1][ph];
    if (dblOn() && !G.dblSaid) { G.dblSaid = true; $('#dbl').hidden = false; SFX.dbl(); }
    if (T >= ROUND_T) endRound();
  }
  const left = Math.max(0, Math.ceil(ROUND_T - Math.max(T, CD_T)));
  const tEl = $('#timer'); const txt = String(G.state === 'over' ? 0 : Math.min(ROUND_T - CD_T, left)); if (tEl.textContent !== txt) tEl.textContent = txt; tEl.classList.toggle('low', G.state === 'play' && left <= 10);
  // combo meter
  const live = G.combo > 0 && T - G.lastKill <= COMBO_WIN;
  if (!live && G.combo) G.combo = 0;
  $('#combo').style.opacity = live && G.combo > 1 ? 1 : 0;
  if (live) { $('#combo').firstChild.textContent = '×' + multFor(G.combo) + ' '; $('#comboK').textContent = G.combo + ' in a row'; $('#comboBar').style.width = ((1 - (T - G.lastKill) / COMBO_WIN) * 100) + '%'; }
  // share my score a few times a second
  if (NET.room && (G.sent -= dt) <= 0) { G.sent = 0.25; NET.room.presence({ sc: [NET.rid, G.score, G.state === 'over' ? 1 : 0] }).catch(() => {}); }
  renderBoard();
  if (G.state === 'over') overTick(dt);
}
function endRound() {
  G.state = 'over'; G.overT = 0; $('#dbl').hidden = true; bigText('TIME!', 'pink'); SFX.go();
  try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) {} MOUSE.fire = false;
  if (NET.room) NET.room.presence({ sc: [NET.rid, G.score, 1] }).catch(() => {});
}
// after time: the host waits a moment for everyone's last score, then everyone sees the same table
function overTick(dt) {
  G.overT += dt; BEAT.loud = 0.4;
  if (G.overT > 1.2 && !$('#big').textContent.includes('TIME') && 0) {}
  if (isHost() && !NET.fin) {
    const allIn = NET.ro.every((r, i) => r[0] === 'c' || i === NET.me || (() => { const p = NET.room.peers().find(x => x.peer === r[1]); const s = p && p.presence && p.presence.sc; return !p || (s && s[0] === NET.rid && s[2]); })());
    if (allIn || G.overT > 4) {
      const fin = standings().reduce((o, e) => { o[e.i] = e.sc; return o; }, []);
      NET.fin = fin; NET.hostG = Object.assign({}, NET.hostG, { fin, ph: 'done' }); NET.room.presence({ g: NET.hostG }).catch(() => {});
      if (EMB) {
        const st = standings(); let place = 0, prev = null;
        embPost({ t: 'result', places: st.map((e, k) => { if (e.sc !== prev) { place = k + 1; prev = e.sc; } const r = NET.ro[e.i]; return { sid: r[0] === 'h' ? r[3] : null, name: r[2], place }; }) });
      }
    }
  }
  if (!G.resShown && (NET.fin || G.overT > 6) && G.overT > 1.4) showResults();
  if (G.resShown) {
    const left = Math.max(0, Math.ceil(16 - G.overT));
    $('#backIn').textContent = EMB ? '' : isHost() ? '' : 'Waiting on the host to roll again…';
    if (EMB && isHost() && G.overT > 16 && !EMB.done) { EMB.done = true; embPost({ t: 'done' }); }
  }
}
function showResults() {
  G.resShown = true; bigText('');
  const st = standings(), top = st[0], mePlace = st.findIndex(e => e.me) + 1;
  const win = top && top.me;
  $('#resTitle').textContent = win ? 'You win!' : `${top ? top.name : 'Nobody'} wins!`;
  $('#resTitle').style.setProperty('--c', win ? 'var(--sun)' : 'var(--pink)');
  $('#resSub').textContent = NET.me >= 0 ? `You finished ${mePlace}${mePlace === 1 ? 'st' : mePlace === 2 ? 'nd' : mePlace === 3 ? 'rd' : 'th'} with ${G.score.toLocaleString()} points.` : 'You watched this one.';
  const acc = G.fired ? Math.round(G.hits / G.fired * 100) : 0;
  $('#stats').innerHTML = [['Kills', G.kills], ['Accuracy', acc + '%'], ['Best combo', G.best], ['Civilians', G.civs]].map(([k, v]) => `<div><b>${v}</b><span>${k}</span></div>`).join('');
  let place = 0, prev = null;
  $('#places').innerHTML = st.map((e, k) => { if (e.sc !== prev) { place = k + 1; prev = e.sc; }
    return `<li class="${e.me ? 'me' : ''}"><span class="n">${place}</span><span class="mini" style="--b:${PLAYER_DEFS[e.i].css};--sk:#${new THREE.Color(PLAYER_DEFS[e.i].body).getHexString()}"></span><span>${esc(e.name)}${e.me ? ' (you)' : e.bot ? ' <small style="color:var(--ink-soft)">bot</small>' : ''}</span><span class="s">${e.sc.toLocaleString()}</span></li>`; }).join('');
  $('#result').hidden = false; $('#hud').classList.add('showres');
  $('#againBtn').hidden = !isHost();
  BEAT.on = false; playMusic('sdb_bounce_results', true);
  if (top) startWinnerDance(top.i);
  if (win) { SFX.win(); confetti(); }
  if (PAD.used) setTimeout(() => padFocus(padUI().find(e => e.classList.contains('primary') && e.offsetParent) || padUI()[0]), 50);
}
/* ---------- the winner's victory dance ----------
   When the scores come up the lowrider pulls over and the winner (you, a friend or a bot) climbs on the
   roof and does the crew's dance: clap, shots in the air, twirl, pour one out, sway, hit the pipe, squat
   and pop. Every few seconds a purple gang member creeps up on the car to get some payback, and the
   hydraulics hop the car right on top of him. Splat. The camera circles, keeping clear of the score card. */
const _c2 = new THREE.Vector3();
function spawnTracer(p, o, d) { tracer(o, _b.copy(o).addScaledVector(d, 40), false); }
function puffSmoke(at, n, a, b, size) { puff('smoke', at, n, (size || 0.3) * 1.1, 0.25, 0.9); }
const CREEP_WORDS = deck(["Get off my block!", "I'mma pop you off that roof!", "Nobody dances on OUR street!", "Payback time, fool!", "Hold still, hold still…", "Y'all killed my cousin!", "Purple gang never forgets!", "Sneak attack! Shhh!"]);
const SPLAT_WORDS = deck(["Watch the paint!", "Speed bump.", "Hydraulics, baby!", "Shoulda stayed home!", "Ayo, who's next?", "Flat like my mixtape sales.", "That's a pancake.", "Somebody hose that off."]);
const WIN = { p: null, t: 0, idx: -1, extra: [], hop: 0, fwd: 0, gag: null };
function clearWinner() {
  if (WIN.p) { const c = WIN.p.ch; MY_CAR.body.remove(c.root); scene.remove(c.root); if (c.props) { scene.remove(c.props.stream); scene.remove(c.props.puddle); } }
  WIN.extra.forEach(o => scene.remove(o)); WIN.extra = [];
  WIN.p = null; WIN.gag = null; WIN.hop = 0; WIN.fwd = 0; setHydraulics(0, 0);
}
function winnerSpot(fwd, side) { const R = WIN.R; return new THREE.Vector3(WIN.c0.x + R.fx * fwd + R.rx * side, 0, WIN.c0.z + R.fz * fwd + R.rz * side); }
function startWinnerDance(idx) {
  clearWinner();
  WANT_PROPS = true; const ch = makeChar(PLAYER_DEFS[idx]); WANT_PROPS = false;
  ch.root.visible = true;
  WIN.p = { ch, pos: new THREE.Vector3(), lastShot: -1, yaw: 0, targetYaw: 0 }; WIN.t = 0; WIN.idx = idx;
  // where the car comes to rest
  WIN.R = routeAt(carS(80), {}); WIN.c0 = new THREE.Vector3(WIN.R.x + WIN.R.rx * LANE, 0, WIN.R.z + WIN.R.rz * LANE);
  // the round's body count, scattered round the spot
  const rng = mulberry(G.seed ^ 77);
  for (let k = 0; k < 5; k++) {
    const npc = makeNPC(lookFor(rng() < 0.75 ? 'gang' : 'civ', rng)), at = winnerSpot(-9 + rng() * 15, -3.4 - rng() * 3.0);   // in the far lane, clear of the parked cars and out of the camera's way
    npc.root.position.copy(at); npc.root.rotation.y = rng() * 6.3; npc.tilt.rotation.x = -Math.PI / 2; npc.tilt.position.y = 0.32;
    npc.arms.forEach(a => { a.rotation.z = (rng() - 0.5) * 2.5; }); if (npc.gun) npc.gun.visible = false;
    scene.add(npc.root); WIN.extra.push(npc.root); pool(at.x, 0, at.z, 1.0 + rng() * 0.6, 3);
  }
  WIN.gag = { phase: 'wait', t: -1.5 };
  if (idx === NET.me) ME_CHAR.root.visible = false;
}
function gagTick(dt) {
  const g = WIN.gag, R = WIN.R; g.t += dt;
  const carSettled = G.speed < 0.3;
  if (g.phase === 'wait') {
    if (!carSettled || g.t < 2.2) return;
    // a rival sneaks up on the car from the front, gun out
    const npc = makeNPC(lookFor('gang', Math.random)), from = winnerSpot(WIN.fwd + 13, 0.4);
    npc.root.position.copy(from); scene.add(npc.root); WIN.extra.push(npc.root);
    g.npc = npc; g.pos = npc.root.position; g.phase = 'walk'; g.t = 0; g.wp = 0;
    say({ pos: g.pos, headY: () => 2.1, bubble: null }, CREEP_WORDS(), 2.4, true);
  } else if (g.phase === 'walk') {
    const target = winnerSpot(WIN.fwd + 4.6, 0.4);
    _a.subVectors(target, g.pos); _a.y = 0; const d = _a.length();
    g.npc.root.rotation.y = Math.atan2(-R.fx, -R.fz);
    if (d > 0.15) {
      g.pos.addScaledVector(_a.normalize(), Math.min(d, dt * 1.6));   // tiptoeing
      g.wp += dt * 9; const s = Math.sin(g.wp); g.npc.legs[0].rotation.x = s * 0.5; g.npc.legs[1].rotation.x = -s * 0.5; g.npc.sq.position.y = -PIVOT - 0.12;
      g.npc.arms[1].rotation.x = -1.5; g.npc.arms[0].rotation.x = -0.6;
    } else { g.phase = 'hop'; g.t = 0; g.npc.arms[1].rotation.x = -1.7; g.npc.legs.forEach(l => { l.rotation.x = 0; }); SFX.rev(); }
  } else if (g.phase === 'hop') {
    // the hydraulics fire: the car leaps forward and comes down on him
    const k = clamp(g.t / 0.85, 0, 1);
    WIN.hop = Math.sin(k * Math.PI) * 1.7; const f0 = g.f0 == null ? (g.f0 = WIN.fwd) : g.f0; WIN.fwd = f0 + k * 3.2;
    if (g.t < 0.4) g.npc.root.rotation.z = Math.sin(g.t * 40) * 0.05;   // he looks up…
    if (k >= 1) {
      WIN.hop = 0; g.phase = 'splat'; g.t = 0; g.f0 = null;
      const at = g.pos.clone(); at.y = 0.4;
      g.npc.root.scale.set(1.9, 0.1, 1.9); g.npc.root.position.y = 0.02; if (g.npc.gun) g.npc.gun.visible = false;
      spurt(at, _v.set(R.rx, 0, R.rz), 40, 2.2); spurt(at, _v.set(-R.rx, 0, -R.rz), 40, 2.2); chunks(at, 14, 1.3);
      pool(at.x, 0, at.z, 2.2, 3); SHAKE.t = Math.max(SHAKE.t, 0.9); SFX.boom(); SFX.flesh(); SFX.thud();
      popText(at.clone().add(_v.set(0, 2, 0)), 'SPLAT!', 'big');
      setTimeout(() => { if (WIN.p) say({ pos: WIN.p.ch.root.position, headY: () => 2.2, bubble: null }, SPLAT_WORDS(), 2.4); }, 500);
    }
  } else if (g.phase === 'splat') {
    WIN.hop = Math.max(0, Math.sin(g.t * 14) * 0.25 * Math.max(0, 1 - g.t * 1.5));   // bounce on the suspension
    if (g.t > 1.2) { g.phase = 'wait'; g.t = 0; g.npc = null; }
  }
}
function winnerTick(dt) {
  if (!WIN.p) return false;
  WIN.t += dt; gagTick(dt);
  // the car (parked, hopping) and the dancer up on its roof
  const R = WIN.R, c = MY_CAR.car;
  c.position.x += R.fx * WIN.fwd; c.position.z += R.fz * WIN.fwd;
  setHydraulics(WIN.hop * 1.1, 0); c.updateMatrixWorld(true);
  _a.set(-0.5, 1.56, 0).applyMatrix4(MY_CAR.body.matrixWorld); WIN.p.pos.copy(_a);
  WIN.p.ch.root.position.x = _a.x; WIN.p.ch.root.position.z = _a.z;
  dance(WIN.p, WIN.t);
  // circle slowly out in the street, off the car's front corner, the car left of centre
  const P = _b.copy(c.position), base = R.h - Math.PI / 2 + 0.75, a = base + Math.sin(WIN.t * 0.22) * 0.55;
  camera.position.set(P.x + Math.cos(a) * 8.5, 3.3, P.z + Math.sin(a) * 8.5);
  camera.lookAt(P.x + R.fx * 1.5, 1.7, P.z + R.fz * 1.5);
  _a.set(1, 0, 0).applyQuaternion(camera.quaternion);
  const shift = innerWidth > 760 ? 3.2 : 0;
  camera.lookAt(P.x + R.fx * 1.5 + _a.x * shift, 1.7, P.z + R.fz * 1.5 + _a.z * shift);
  if (SHAKE.t > 0) { camera.rotation.x += (Math.random() - 0.5) * SHAKE.t * 0.05; camera.rotation.y += (Math.random() - 0.5) * SHAKE.t * 0.05; }
  return true;
}
function confetti() {
  const box = $('#confetti'); box.innerHTML = ''; const cols = ['#ffd23f', '#ff4f9a', '#7c4dff', '#4ea6ff', '#5fe0a5'];
  for (let k = 0; k < 90; k++) { const i = document.createElement('i'); i.style.left = Math.random() * 100 + 'vw'; i.style.background = cols[k % 5]; i.style.setProperty('--dx', (Math.random() * 30 - 15) + 'vw'); i.style.setProperty('--r', (Math.random() * 900 - 450) + 'deg'); i.style.animationDuration = (2.2 + Math.random() * 2.2) + 's'; i.style.animationDelay = (Math.random() * 0.8) + 's'; box.appendChild(i); }
}
function toMenu() {
  clearWinner(); G.state = 'menu'; BEAT.on = false; G.resShown = false; playMusic(EMB ? null : 'sdb_bounce_menu');
  $('#menu').hidden = !!EMB; $('#hud').hidden = true; $('#result').hidden = true; $('#confetti').innerHTML = '';
  clearLabels(); renderMenu();
}
$('#againBtn').addEventListener('click', () => { if (isHost()) { G.resShown = false; hostStart(); } });
$('#menuBtn').addEventListener('click', () => { if (isHost() && !NET.solo && NET.room) { NET.hostG = Object.assign({}, NET.hostG, { ph: 'lobby' }); NET.room.presence({ g: NET.hostG }).catch(() => {}); } if (NET.solo) leaveRoom(); else toMenu(); });

/* ---------- the menu ---------- */
function logoHTML() {
  const C = ['#ff4f9a', '#ffd23f', '#4ea6ff', '#5fe0a5', '#b07cff', '#ff8a3c'], R = [-6, 4, -3, 5, -4, 3, -5, 4, -3, 5];
  let i = 0; return ['SUNDAY', 'DRIVE-BY'].map(w => [...w].map(ch => `<span style="--c:${C[i % 6]};--r:${R[i % 10]}deg;--i:${i++}">${ch}</span>`).join('')).join('<span class="gap" aria-hidden="true"></span>');
}
$('#logo').innerHTML = logoHTML();
try { $('#nameIn').value = localStorage.getItem('sundaydriveby.name') || ''; } catch (e) {}
let lastLobby = '';
function renderMenu() {
  // the host shares who's in the room, so everyone's lobby shows the same seats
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
  $('#roomStatus').textContent = NET.solo ? 'You and nine bots, same streets, highest score wins.' : isHost() ? `Share the code ${NET.code.toUpperCase()}. Bots fill the empty seats.` : 'Waiting on the host to roll out.';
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
  // seat order from the menu: people in the menu's order, then bots
  const bySid = new Map(NET.room.peers().filter(p => p.presence && p.presence.sid).map(p => [p.presence.sid, p.peer]));
  NET.order = want.filter(s => bySid.has(s)).map(s => bySid.get(s));
  EMB.started = true; hostStart();
}

/* ================= main loop ================= */
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const inp = readInput(dt);
  if (G.state === 'intro' || G.state === 'play' || G.state === 'over') {
    roundTick(dt);
    placeCar(dt);
    streetTick(dt);
    updateGun(dt, inp);
    beatTick(dt); engineTick(G.speed);
    // the driver vibing, me leaning out of the window with the uzi
    DRIVER.torso && (DRIVER.tilt.rotation.z = Math.sin(G.T * 9.6) * 0.04 * (1 + BEAT.thump));
    const fp = G.state === 'play' || (G.state === 'intro' && G.T > CD_T - 0.9);
    FP.visible = fp; ME_CHAR.root.visible = !fp;
    if (G.state === 'intro' && G.T < CD_T - 0.9) orbitCamera(clamp(G.T / (CD_T - 0.9), 0, 1));
    else if (G.state === 'over' && winnerTick(dt)) { FP.visible = false; if (WIN.idx !== NET.me) ME_CHAR.root.visible = true; }
    else if (G.state === 'over' && G.overT > 1.0) { orbitCamera(clamp(1 - (G.overT - 1) / 3, 0, 1), true); FP.visible = false; ME_CHAR.root.visible = true; ME_CHAR.arms[1].rotation.x = -2.6 + Math.sin(G.T * 6) * 0.3; }
    else fpCamera();
    SHAKE.t = Math.max(0, SHAKE.t - dt * 2);
    updateFx(dt, G.carPos);
    updateLabels(dt);
  } else {
    // the menu: a slow turn round the car on an empty corner
    if (!CITY.root) { buildRoute(mulberry(7), 300); buildCity(mulberry(9)); }
    G.T += dt; G.carS = S0 + 18; G.speed = 0; placeCar(dt);
    const c = MY_CAR.car, a = G.T * 0.15; _cp.set(Math.cos(a) * 9, 3, Math.sin(a) * 9).applyMatrix4(c.matrixWorld); camera.position.copy(_cp); camera.lookAt(c.position.x, 1, c.position.z);
    FP.visible = false; ME_CHAR.root.visible = true;
    embTick(dt);
  }
  musicTick(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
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
window.__sdbS = carS; window.__lv = () => ({ state: G.state, T: +G.T.toFixed(2), score: G.score, me: NET.me, ro: NET.ro.length }); window.__sdbHits = () => { let n = 0, near = []; G.objs.forEach(o => { if (!(o instanceof Actor) || !o.alive || o.car || !o.root.visible) return; const lx = o.pos.x - MY_CAR.car.position.x, lz = o.pos.z - MY_CAR.car.position.z, f = lx * G.R.fx + lz * G.R.fz, r = lx * G.R.rx + lz * G.R.rz; if (Math.abs(f) < 3.2 && Math.abs(r) < 1.3 && o.pos.y < 1) { n++; near.push(o.kind + ':' + o.P.how); } }); return near; }; window.__sdbParked = () => { const out = [], inCar = (x, z, r) => CITY.parked.some(([px, pz, ry]) => { const c = Math.cos(ry), s = Math.sin(ry), dx = x - px, dz = z - pz, a = dx * c - dz * s, b = dx * s + dz * c; return Math.abs(a) < 2.2 + r && Math.abs(b) < 0.95 + r; });
  G.objs.forEach(o => { if (!o.root && !o.c) return; if (o instanceof Actor) { if (!o.root.visible || o.pos.y > 1.6 || o.car) return; if (inCar(o.pos.x, o.pos.z, 0.15)) out.push((o.alive ? 'alive ' : 'dead ') + o.kind + ':' + o.P.how); } else if (o instanceof GangCar) { if (inCar(o.pos.x, o.pos.z, 0.9)) out.push('gangcar'); } });
  return out; };
window.__sdbWIN = WIN; window.__sdb = { MUSIC, G, NET, EVENTS, ROUTE, CITY, BOTS, standings, hostStart, enterRoom, fire, aimBy, get objs() { return G.objs; } };
requestAnimationFrame(frame);
})();
</script>
</body>
</html>
