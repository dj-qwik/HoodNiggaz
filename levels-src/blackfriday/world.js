/* ================= the riot: events, hazards, crowds, lights =================
   Everything here runs off the seed and the clock, so every screen sees the same stampede at the
   same moment without sending it. Each screen applies the knocks to the bodies it runs. */
const EVENT_INFO = {
  stampede: { name: 'STAMPEDE!', sub: 'Doorbuster crowd incoming. Get out of the way.', dur: 11 },
  fivefinger: { name: 'FIVE-FINGER DISCOUNT', sub: 'store: everything is worth double.', dur: 15 },
  outage: { name: 'POWER OUTAGE', sub: 'Lights out. Follow the glow.', dur: 13 },
  cleanup: { name: 'CLEANUP ON AISLE FIVE', sub: "Watch your step. It's soap.", dur: 18 },
  influencer: { name: 'THE INFLUENCER', sub: 'is going live… in front of the leader.', dur: 15 },
  wonky: { name: 'UNEXPECTED ITEM IN BAGGING AREA', sub: 'Every cart just got a wonky wheel.', dur: 14 },
  mustgo: { name: 'EVERYTHING MUST GO', sub: 'Shelves are coming down!', dur: 8 },
  guard: { name: 'THE NATIONAL GUARD', sub: 'Foam cannon. Hold on to your cart.', dur: 16 },
};
const MILESTONES = [
  [0, 'THE RIOT BEGINS', 'Grab it. Cart it. Bank it at your ride.'],
  [20, 'CROWDS INTENSIFY', 'More looters pouring in.'],
  [40, 'LEGENDARY LOOT!', 'Something shiny just dropped in the middle of the lot.'],
  [60, 'POLICE PRESENCE', "Don't get caught holding the bag."],
  [75, 'STORES CLOSING', 'Two stores are pulling the shutters.'],
  [90, 'FINAL LEGENDARY!', 'Last big score. Middle of the lot.'],
  [100, 'EMERGENCY LOCKDOWN', 'Everything shuts but Walfart and Dollar General.'],
  [110, 'PANDEMONIUM', 'Ten seconds. Bank it or lose it!'],
];
const SCHED = { list: [], close1: [], close2: [] };
function makeSchedule(seed) {
  const rng = mulberry(seed ^ 0xa5a5);
  let kinds = shuffleWith(rng, Object.keys(EVENT_INFO));
  const list = []; let t = 9 + rng() * 4, i = 0;
  while (t < 104) { list.push({ k: kinds[i % kinds.length], t, store: null, side: rng() < 0.5 ? 1 : -1, a: rng() }); t += 15 + rng() * 5; i++; }
  // the guard rolls in after the police do
  const gi = list.findIndex(e => e.k === 'guard');
  if (gi >= 0 && list[gi].t < 60) { const later = list.findIndex(e => e.t >= 60); if (later >= 0) { const k = list[later].k; list[later].k = 'guard'; list[gi].k = k; } }
  list.forEach(e => { e.dur = EVENT_INFO[e.k].dur; if (e.k === 'fivefinger') e.store = pick(rng, STORES).id; if (e.k === 'mustgo') e.stores = shuffleWith(rng, STORES.filter(s => s.id !== 'appleish')).slice(0, 2).map(s => s.id); });
  SCHED.list = list;
  const closable = shuffleWith(rng, STORES.filter(s => s.id !== 'walfart' && s.id !== 'dollar'));
  SCHED.close1 = closable.slice(0, 2).map(s => s.id);
  SCHED.close2 = closable.slice(2).map(s => s.id);
}
const activeEvent = k => SCHED.list.find(e => (!k || e.k === k) && W.T >= e.t && W.T < e.t + e.dur) || null;
const fiveFingerStore = () => { const e = activeEvent('fivefinger'); return e ? e.store : null; };
const wonkyEvent = () => !!activeEvent('wonky');
function closeTime(id) { if (SCHED.close1.includes(id)) return 75; if (SCHED.close2.includes(id)) return 100; return Infinity; }
const isClosed = id => W.T >= closeTime(id) + 3;

/* ---------- little effects ---------- */
const FX = { puffs: [], glass: [], fires: [] };
const PUFF_GEO = new THREE.IcosahedronGeometry(0.3, 1);
function puffAt(x, z, s, col) {
  for (let k = 0; k < 5; k++) {
    const m = new THREE.Mesh(PUFF_GEO, new THREE.MeshStandardMaterial({ color: col || 0xf0e8ff, roughness: 1, transparent: true, opacity: 0.8, depthWrite: false }));
    m.position.set(x + (Math.random() - 0.5) * 0.6, 0.2, z + (Math.random() - 0.5) * 0.6); m.scale.setScalar(s * (0.6 + Math.random() * 0.6)); scene.add(m);
    FX.puffs.push({ m, t: 0, vx: (Math.random() - 0.5) * 2, vz: (Math.random() - 0.5) * 2, life: 0.7 });
  }
}
const SHARD_GEO = new THREE.BoxGeometry(0.16, 0.02, 0.12);
const SHARD_M = new THREE.MeshPhysicalMaterial({ color: 0xcfeeff, roughness: 0.05, transparent: true, opacity: 0.8, clearcoat: 1 });
function glassBurst(x, z) {
  for (let k = 0; k < 22; k++) {
    const m = new THREE.Mesh(SHARD_GEO, SHARD_M); m.position.set(x + (Math.random() - 0.5) * 2, 0.6 + Math.random() * 2.5, z + (Math.random() - 0.5) * 2); scene.add(m);
    FX.glass.push({ m, vx: (Math.random() - 0.5) * 6, vy: Math.random() * 4, vz: (Math.random() - 0.5) * 6, t: 0, r: Math.random() * 10 });
  }
}
function fxTick(dt) {
  for (let i = FX.puffs.length - 1; i >= 0; i--) {
    const p = FX.puffs[i]; p.t += dt; const k = p.t / p.life;
    p.m.position.x += p.vx * dt; p.m.position.z += p.vz * dt; p.m.position.y += dt * 0.8; p.m.scale.multiplyScalar(1 + dt * 1.5); p.m.material.opacity = 0.8 * (1 - k);
    if (k >= 1) { scene.remove(p.m); p.m.material.dispose(); FX.puffs.splice(i, 1); }
  }
  for (let i = FX.glass.length - 1; i >= 0; i--) {
    const g = FX.glass[i]; g.t += dt; g.vy += GRAV * dt; g.m.position.x += g.vx * dt; g.m.position.y += g.vy * dt; g.m.position.z += g.vz * dt; g.m.rotation.set(g.r * g.t, g.r * 0.7 * g.t, 0);
    if (g.m.position.y < 0.02) { g.m.position.y = 0.02; g.vx *= 0.3; g.vz *= 0.3; g.vy = 0; g.r = 0; }
    if (g.t > 6) { scene.remove(g.m); FX.glass.splice(i, 1); }
  }
}
// burning trash cans: a flicker of flame and a column of smoke
const FLAME_M = new THREE.MeshBasicMaterial({ color: 0xff9a2a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
const FLAME_GEO = new THREE.ConeGeometry(0.28, 0.9, 8);
function buildFires() {
  FX.fires.forEach(f => scene.remove(f.g)); FX.fires = [];
  DISTRICT.fires.forEach(([x, y, z]) => {
    const g = new THREE.Group(); g.position.set(x, y, z);
    const flames = [0, 1, 2].map(k => { const m = new THREE.Mesh(FLAME_GEO, FLAME_M); m.position.set((k - 1) * 0.14, 0.3, (k % 2) * 0.1); g.add(m); return m; });
    scene.add(g); FX.fires.push({ g, flames, ph: Math.random() * 6 });
  });
}
function firesTick(t) { FX.fires.forEach(f => { f.flames.forEach((m, k) => { m.scale.set(1, 0.7 + Math.abs(Math.sin(t * 9 + k * 2 + f.ph)) * 0.6, 1); }); }); }

/* ---------- the night: base lighting, and what the power outage does to it ---------- */
const DARK = { k: 0, lamps: [], police: [], siren: 0 };
function setupNight() {
  const c = document.createElement('canvas'); c.width = 4; c.height = 256;
  const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#120a3a'); gr.addColorStop(0.45, '#3b1f78'); gr.addColorStop(0.8, '#b0488f'); gr.addColorStop(1, '#ff9a6a');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 256); scene.background = new THREE.CanvasTexture(c);
  scene.fog = new THREE.Fog(0x2a1a55, 55, 160);
  scene.children.forEach(o => { if (o.isHemisphereLight) { DARK.hemi = o; o.color.set(0x9a8cff); o.groundColor.set(0xd07aa8); o.intensity = 0.5; } });
  sun.color.set(0xb8c4ff); sun.intensity = 0.5; DARK.sun = sun; DARK.sunBase = 0.5; DARK.rim = rimLight;
  sun.position.set(-30, 60, 25); sun.target.position.set(0, 0, 0);
  Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 50, bottom: -50, near: 1, far: 160 }); sun.shadow.camera.updateProjectionMatrix();
  // parking-lot lamps: warm pools of light
  const poleM = new THREE.MeshStandardMaterial({ color: 0x4a4458, roughness: 0.5, metalness: 0.5 });
  const headM = new THREE.MeshStandardMaterial({ color: 0xfff0c0, emissive: 0xffd88a, emissiveIntensity: 1 });
  [[-24, 0], [24, 0], [-8, 16], [8, -16], [-36, -14], [36, 14]].forEach(([x, z], i) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 8, 10), poleM); pole.position.set(x, 4, z); pole.castShadow = true; scene.add(pole);
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.25, 0.5), headM); head.position.set(x, 8, z); scene.add(head);
    solid(x - 0.2, x + 0.2, z - 0.2, z + 0.2, 8, 'pole');
    let light = null; if (i < 4) { light = new THREE.PointLight(0xffc880, 1.6, 30, 1.5); light.position.set(x, 7.6, z); scene.add(light); }
    DARK.lamps.push({ head, light });
  });
  DARK.headM = headM;
  // store interiors glow
}
function darkTick(dt) {
  const want = activeEvent('outage') ? 1 : 0;
  DARK.k += clamp(want - DARK.k, -dt * 1.5, dt * 3);
  const lit = 1 - DARK.k * 0.95;
  if (DARK.hemi) DARK.hemi.intensity = 0.5 * (1 - DARK.k * 0.8);
  DARK.sun.intensity = DARK.sunBase * (1 - DARK.k * 0.85);
  if (DARK.rim) DARK.rim.intensity = 0.35 * (1 - DARK.k * 0.9);
  scene.fog.color.setRGB(0.165 * (1 - DARK.k * 0.7), 0.1 * (1 - DARK.k * 0.7), 0.33 * (1 - DARK.k * 0.6)); scene.fog.near = 55 - DARK.k * 35; scene.fog.far = 160 - DARK.k * 90;
  DARK.lamps.forEach(l => { if (l.light) l.light.intensity = 1.6 * lit; });
  DARK.headM.emissiveIntensity = lit;
  STORES.forEach(s => { if (!s.warn) s.sign.material.emissiveIntensity = (isClosed(s.id) ? 0.15 : 0.85) * lit; });
}

/* ---------- people: looters milling about, the stampede crowd, Walfart shoppers ---------- */
const NPCS = [];
function clearNPCs() { NPCS.forEach(n => scene.remove(n.ch.root)); NPCS.length = 0; }
function lotPoint(rng) { return [-30 + rng() * 60, (rng() < 0.5 ? -1 : 1) * (11.5 + rng() * 10.5)]; }
// a straight walk that would cut through the getaway cars goes round through the nearest gap instead
const CAR_BAND = { x: 21.6, z0: 2.9, z1: 10.1 };
function crossesCars(x, z, tx, tz) {
  for (let k = 0; k <= 20; k++) { const u = k / 20, px = lerp(x, tx, u), pz = lerp(z, tz, u); if (Math.abs(px) < CAR_BAND.x && Math.abs(pz) > CAR_BAND.z0 && Math.abs(pz) < CAR_BAND.z1 && Math.abs(((px % 10) + 15) % 10 - 5) < 1.9) return true; }
  return false;
}
function routeAround(x, z, tx, tz) {
  if (!crossesCars(x, z, tx, tz)) return [];
  // up the nearest gap to the middle aisle, along it, and down the gap nearest where we're going
  const gaps = [-25, -15, -5, 5, 15, 25], near = v => gaps.reduce((b, g) => Math.abs(g - v) < Math.abs(b - v) ? g : b, gaps[0]);
  const a = near(x), b = near(tx);
  return a === b ? [[a, z], [a, tz]] : [[a, z], [a, 0], [b, 0], [b, tz]];
}
// a deterministic walk: a list of [time, x, z] keyframes
// where someone stands to take a slot's stock: in the aisle in front of it, never inside the shelf
function standPoint(s, sl, rng) {
  const L = toLocal(s, sl.x, sl.z), d = sl.big ? L.d - 0.9 : L.d - 1.25;
  return toWorld(s, L.u + (rng() - 0.5) * 0.6, d);
}
// a deterministic walk: a list of [time, x, z] keyframes. Inside stores it goes round the shelf ends,
// across the lot it goes round the getaway cars, and in and out only through doors.
function planWalk(rng, t0, t1, start, inStore) {
  const keys = []; let t = t0, [x, z] = start;
  keys.push([t, x, z]);
  const walk = (pts, sp, lootLast) => { pts.forEach(([px, pz], k) => { t += Math.hypot(px - x, pz - z) / sp; keys.push([t, px, pz]); x = px; z = pz; }); if (lootLast) { t += 0.8 + rng() * 1.5; keys.push([t, x, z, 'loot']); } };
  while (t < t1) {
    const sp = 2.3 + rng() * 1.3;
    if (inStore) { const s = STORES.find(q => q.id === inStore), dest = standPoint(s, pick(rng, s.slots), rng); walk(navPath(x, z, dest[0], dest[1]), sp, rng() < 0.5); continue; }
    if (rng() < 0.55) {   // into a store, grab something, back out through the door
      const s = pick(rng, STORES), dest = standPoint(s, pick(rng, s.slots), rng);
      walk([...routeAround(x, z, s.door[0], s.door[1]), s.door], sp);
      walk(navPath(x, z, dest[0], dest[1]), sp, true);
      walk(navPath(x, z, s.door[0], s.door[1]), sp);
      continue;
    }
    const dest = lotPoint(rng);
    walk([...routeAround(x, z, dest[0], dest[1]), dest], sp);
    if (rng() < 0.4) { t += 0.5 + rng() * 2; keys.push([t, x, z]); }
  }
  return keys;
}
function setupNPCs(seed) {
  clearNPCs();
  const rng = mulberry(seed ^ 0x1234567);
  // looters: some from the start, more as the crowd grows
  for (let i = 0; i < 14; i++) {
    const look = lookFor(i % 5 === 0 ? 'homeless' : 'civ', rng), ch = makeNPC(look);
    const from = i < 7 ? -CD_T : i < 11 ? 20 : 110;
    const lane = rng() < 0.5 ? -1.6 : 1.6, st = from > 0 ? [26, lane] : lotPoint(rng), keys = planWalk(rng, from, ROUND_T + 40, st, null);
    if (from > 0) keys.unshift([from - 5, 62, lane], [from - 1.5, 38, lane]);
    const box = new THREE.Mesh(UNIT_BOX, new THREE.MeshStandardMaterial({ color: pick(rng, [0xc8a878, 0xd8c098, 0xb89868]), roughness: 0.8 })); box.scale.set(0.45, 0.35, 0.35); box.position.set(0, 0.62, 0.32); ch.sq.add(box);
    NPCS.push({ kind: 'looter', ch, keys, from, box, x: 0, z: 0, face: 0, walk: rng() * 6, r: 0.42, hasBox: false });
  }
  // shoppers jammed into Walfart the whole round
  for (let i = 0; i < 5; i++) {
    const ch = makeNPC(lookFor(i === 0 ? 'grandma' : 'civ', rng));
    const s = STORES.find(q => q.id === 'walfart'), sl = pick(rng, s.slots);
    NPCS.push({ kind: 'shopper', ch, keys: planWalk(rng, -CD_T, ROUND_T + 40, [sl.x, sl.z - 1.1], 'walfart'), from: -CD_T, x: 0, z: 0, face: 0, walk: rng() * 6, r: 0.45 });
  }
  // the stampede crowd (waits off-screen)
  for (let i = 0; i < 12; i++) { const ch = makeNPC(lookFor(i % 4 === 0 ? 'influencer' : 'civ', rng)); NPCS.push({ kind: 'crowd', i, ch, x: -200, z: 0, face: 0, walk: rng() * 6, r: 0.5 }); }
  // cops
  for (let i = 0; i < 4; i++) { const ch = makeNPC(lookFor('cop', rng)); NPCS.push({ kind: 'cop', i, ch, x: -200, z: 0, face: 0, walk: 0, r: 0.45, ph: rng() * 6 }); }
  // the influencer, with a ring light on a stick
  { const ch = makeNPC(lookFor('influencer', rng)); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.05, 8, 24), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.2 })); ring.position.set(0, 0.2, 0.3); ch.arms[1].add(ring); ch.arms[1].rotation.x = -2.2; NPCS.push({ kind: 'influencer', ch, x: -200, z: 0, face: 0, walk: 0, r: 0.5 }); }
  // grandma on the mobility scooter
  { const ch = makeNPC(lookFor('grandma', rng)); const sc = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.3, 1.3), mat(0xe8323c, { roughness: 0.35 })); b.position.y = 0.3; sc.add(b); const col = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.8), mat(0x2a2a30)); col.position.set(0, 0.7, 0.55); col.rotation.x = -0.3; sc.add(col); const bk = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.35, 0.35), mat(0xffd23f)); bk.position.set(0, 0.65, 0.75); sc.add(bk); const flag = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.25, 0.35), mat(0xff4f9a)); flag.position.set(0.25, 1.6, -0.55); sc.add(flag); const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 1.2), mat(0xffffff)); pole.position.set(0.25, 1.05, -0.55); sc.add(pole); ch.root.add(sc); ch.sq.position.y = -PIVOT + 0.35; ch.legs.forEach(l => { l.rotation.x = -1.4; }); NPCS.push({ kind: 'scooter', ch, x: -200, z: 0, face: 0, walk: 0, r: 0.8, keys: planScooter(rng) }); }
  // the floor scrubber
  NPCS.push(makeScrubber(rng));
  NPCS.push(makeGuardTruck());
  NPCS.forEach(n => { n.ch.root.visible = true; scene.add(n.ch.root); });
  setupSoap(seed); setupPolice(seed);
}
function planScooter(rng) {
  const keys = []; let t = 30, x = 70, z = 0; keys.push([t - 3, x, z]); x = 38; z = 0; keys.push([t, x, z]);
  while (t < ROUND_T + 30) { const nx = -34 + rng() * 68, nz = (rng() < 0.5 ? -1 : 1) * (Math.abs(nx) > 23 ? rng() * 20 : (rng() < 0.3 ? rng() * 2.4 : 11.5 + rng() * 9)); if (COP_SPOTS.some(([cx, cz]) => Math.hypot(cx - nx, cz - nz) < 5)) continue; for (const [px, pz] of [...routeAround(x, z, nx, nz), [nx, nz]]) { t += Math.hypot(px - x, pz - z) / 7.5; keys.push([t, px, pz]); x = px; z = pz; } }
  return keys;
}
function keyAt(keys, t) {
  if (t <= keys[0][0]) return { x: keys[0][1], z: keys[0][2], moving: false, loot: false };
  for (let i = 1; i < keys.length; i++) {
    const b = keys[i]; if (t > b[0]) continue;
    const a = keys[i - 1], k = (t - a[0]) / Math.max(0.001, b[0] - a[0]);
    const moving = Math.hypot(b[1] - a[1], b[2] - a[2]) > 0.05;
    return { x: lerp(a[1], b[1], k), z: lerp(a[2], b[2], k), moving, dx: b[1] - a[1], dz: b[2] - a[2], loot: b[3] === 'loot' };
  }
  const L = keys[keys.length - 1]; return { x: L[1], z: L[2], moving: false };
}
function makeScrubber(rng) {
  const g = new THREE.Group(), sq = new THREE.Group(); g.add(sq);
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.8, 2.0), mat(0xffd23f, { roughness: 0.4 })); body.position.y = 0.55; sq.add(body);
  const brush = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.15, 18), mat(0x4ea6ff)); brush.position.set(0, 0.1, 0.8); sq.add(brush);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.15, 0.6), mat(0x2a2a30)); seat.position.set(0, 1.0, -0.4); sq.add(seat);
  const light = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), new THREE.MeshStandardMaterial({ color: 0xff9a2a, emissive: 0xff8a00, emissiveIntensity: 1.5 })); light.position.set(0, 1.5, -0.9); sq.add(light);
  const rider = makeNPC(lookFor('civ', rng)); scene.remove(rider.root); rider.root.position.set(0, 0.72, -0.4); rider.root.scale.setScalar(0.9); rider.legs.forEach(l => { l.rotation.x = -1.3; }); sq.add(rider.root); rider.root.visible = true;
  return { kind: 'scrubber', ch: { root: g, sq, arms: [], legs: [] }, brush, light, x: -200, z: 0, face: 0, r: 1.1 };
}
function makeGuardTruck() {
  const g = new THREE.Group(), sq = new THREE.Group(); g.add(sq);
  const olive = mat(0x5d6b3a, { roughness: 0.55 }), dark = mat(0x2a2e22);
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.6, 5.4), olive); hull.position.y = 1.4; hull.castShadow = true; sq.add(hull);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.0, 1.6), olive); cab.position.set(0, 2.6, 1.6); sq.add(cab);
  const win = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.4, 0.05), mat(0x1a2a3a, { roughness: 0.1 })); win.position.set(0, 2.7, 2.42); sq.add(win);
  [[-1.2, 1.8], [1.2, 1.8], [-1.2, -1.8], [1.2, -1.8]].forEach(([x, z]) => { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.45, 16), dark); w.rotation.z = Math.PI / 2; w.position.set(x, 0.6, z); sq.add(w); });
  const turret = new THREE.Group(); turret.position.set(0, 2.3, -0.8); sq.add(turret);
  const tb = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.7, 0.5, 14), olive); turret.add(tb);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 2.0, 12), dark); barrel.rotation.x = Math.PI / 2 - 0.25; barrel.position.set(0, 0.3, 1.0); turret.add(barrel);
  const star = new THREE.Mesh(new THREE.CircleGeometry(0.35, 5), mat(0xfffafe)); star.position.set(1.31, 1.5, 0); star.rotation.y = Math.PI / 2; sq.add(star);
  return { kind: 'guard', ch: { root: g, sq, arms: [], legs: [] }, turret, x: -200, z: 0, face: 0, r: 1.8 };
}

/* ---------- soap (the scrubber leaves it) and foam (the cannon does) ---------- */
const SOAP = { pts: [], mesh: null }, FOAM = { mesh: null, blobs: [] };
const SOAP_PATH = [[-30, 12], [30, 12], [30, -12], [-30, -12], [-30, 12], [5, 12], [5, -12]];   // the last pass goes down a gap between the getaway cars
function soapPos(e, t) {   // where the scrubber is, t seconds into its run
  let d = t * 7, i = 0;
  while (i < SOAP_PATH.length - 1) { const a = SOAP_PATH[i], b = SOAP_PATH[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d <= L) { const k = d / L; return [lerp(a[0], b[0], k), lerp(a[1], b[1], k) * e.side, Math.atan2(b[0] - a[0], (b[1] - a[1]) * e.side)]; } d -= L; i++; }
  const L = SOAP_PATH[SOAP_PATH.length - 1]; return [L[0], L[1] * e.side, 0];
}
function setupSoap() {
  if (SOAP.mesh) scene.remove(SOAP.mesh);
  SOAP.pts = [];
  const e = SCHED.list.find(q => q.k === 'cleanup');
  if (e) for (let t = 0; t < e.dur; t += 0.22) { const [x, z] = soapPos(e, t); SOAP.pts.push([x, z, e.t + t]); }
  const g = new THREE.CircleGeometry(1.25, 18); g.rotateX(-Math.PI / 2);
  SOAP.mesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0x9ae8ff, roughness: 0.05, transparent: true, opacity: 0.55, depthWrite: false, emissive: 0x2a8acc, emissiveIntensity: 0.3 }), Math.max(1, SOAP.pts.length));
  SOAP.mesh.count = 0; scene.add(SOAP.mesh);
  if (FOAM.mesh) scene.remove(FOAM.mesh);
  FOAM.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), 400); FOAM.mesh.count = 0; scene.add(FOAM.mesh);
}
const SOAP_LIFE = 40;
function onSoap(x, z) { for (const [px, pz, t] of SOAP.pts) { if (W.T < t || W.T > t + SOAP_LIFE) continue; if ((px - x) ** 2 + (pz - z) ** 2 < 1.3) return true; } return false; }
// the foam cannon: blobs fired on a fixed rhythm, so every screen agrees where they land
function foamBlobs(e) {
  if (e.blobs) return e.blobs;
  const rng = mulberry(W.seed ^ 0xf0a);
  e.blobs = [];
  for (let t = 1.0; t < e.dur - 1; t += 0.12) {
    const tp = truckPos(e, t), ang = tp[2] + Math.sin(t * 1.3) * 1.3 + (rng() - 0.5) * 0.3, sp = 14 + rng() * 4;
    e.blobs.push({ t0: e.t + t, x0: tp[0], z0: tp[1], vx: Math.sin(ang) * sp, vz: Math.cos(ang) * sp, vy: 4 + rng() * 2 });
  }
  return e.blobs;
}
function truckPos(e, t) { const d = t * 7.5, out = 75 - (-30); if (d < out) return [75 - d, Math.sin(t * 0.4) * 1.2, -Math.PI / 2]; return [-30 + (d - out), -Math.sin(t * 0.4) * 1.2, Math.PI / 2]; }
const BLOB_T = 0.9;   // flight time
function blobAt(b, t) { const k = t - b.t0; return [b.x0 + b.vx * k, 3 + b.vy * k + 0.5 * GRAV * k * k * 0.5, b.z0 + b.vz * k]; }
function onFoam(x, z) {
  for (const e of SCHED.list) {
    if (e.k !== 'guard' || W.T < e.t) continue;
    for (const b of foamBlobs(e)) { if (W.T < b.t0 + BLOB_T || W.T > b.t0 + 30) continue; const [bx, , bz] = blobAt(b, b.t0 + BLOB_T); if ((bx - x) ** 2 + (bz - z) ** 2 < 1.4) return true; }
  }
  return false;
}

/* ---------- police cars arrive at sixty seconds ----------
   Every cruiser comes in the way the winner goes out: down the exit road, through the gap, along the
   middle aisle, then up one of the gaps between the getaway cars to its spot. Four arrive at sixty
   seconds and stay; four more come for the arrest. */
const POLICE = { cars: [] };
const COP_SPOTS = [[33, 13], [33, -13], [-33, 20.5], [-33, -20.5], [25, 16.5], [-25, 16.5], [25, -16.5], [-25, -16.5]];   // the lot's corners, clear of the walking routes
function exitRoute(x, z) {
  const lane = z >= 0 ? 1.4 : -1.4, pts = [[140, lane], [44, lane]];
  if (Math.abs(z) > 2.5) { pts.push([x + (x > 0 ? 3 : 3), lane], [x, lane + Math.sign(z) * 2.6], [x, z]); } else pts.push([x, z]);
  const curve = new THREE.CatmullRomCurve3(pts.map(([px, pz]) => new THREE.Vector3(px, 0, pz)), false, 'centripetal', 0.3);
  return { curve, len: curve.getLength() };
}
function setupPolice() {
  POLICE.cars.forEach(c => scene.remove(c.car)); POLICE.cars = [];
  COP_SPOTS.forEach(([x, z], i) => {
    const c = makeCar(0x14151c, null, false, { stripe: 0xffffff }); c.car.visible = false;
    const bar = new THREE.Group(); bar.position.set(-0.5, 1.6, 0); c.body.add(bar);
    const red = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.7), new THREE.MeshStandardMaterial({ color: 0xff2030, emissive: 0xff1020, emissiveIntensity: 1 })); red.position.z = 0.4; bar.add(red);
    const blue = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.7), new THREE.MeshStandardMaterial({ color: 0x2050ff, emissive: 0x2040ff, emissiveIntensity: 1 })); blue.position.z = -0.4; bar.add(blue);
    // white doors, a touch wider than the body so they don't flicker against it
    const door = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.5, 2.18), mat(0xfffafe, { roughness: 0.3 })); door.position.set(-0.3, 0.72, 0); c.body.add(door);
    const L = i < 2 ? new THREE.PointLight(0xff2040, 0, 16, 2) : null; if (L) { L.position.set(0, 2.5, 0); c.car.add(L); }
    POLICE.cars.push({ ...c, red, blue, L, spot: [x, z], route: exitRoute(x, z), box: null, i, done: false });
  });
}
// where a cruiser is, `run` seconds after it turned onto the exit road: fast, easing into its spot
function driveRoute(c, run) {
  const R = c.route, d = clamp(run * 36 - Math.max(0, run * 36 - R.len + 14) * 0.5, 0, R.len), u = d / R.len;
  R.curve.getPointAt(u, _gp); R.curve.getTangentAt(Math.min(0.999, u), _gt);
  c.car.position.copy(_gp); if (u < 0.995) c.car.rotation.y = Math.atan2(-_gt.z, _gt.x);
  c.car.visible = run > 0; c.done = u >= 0.995;
  if (c.done && !c.box) { c.car.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(c.car); c.box = solid(b.min.x + 0.1, b.max.x - 0.1, b.min.z + 0.1, b.max.z - 0.1, 2.2, 'pcar'); }
}
function policeTick(t, dt, ending) {
  POLICE.cars.forEach((c, i) => {
    if (i < 4) {
      const run = (ending ? 999 : W.T) - (57 + i * 0.9);
      if (run <= 0) { c.car.visible = false; if (c.box) { c.box.off = true; c.box = null; } c.done = false; return; }
      driveRoute(c, run);
    } else if (!ending) { c.car.visible = false; if (c.box) { c.box.off = true; c.box = null; } c.done = false; }
    if (!c.car.visible) return;
    const fl = Math.sin(t * 12 + i) > 0;
    c.red.material.emissiveIntensity = fl ? 2 : 0.2; c.blue.material.emissiveIntensity = fl ? 0.2 : 2;
    if (c.L) { c.L.intensity = 2.4 * (0.4 + DARK.k); c.L.color.set(fl ? 0xff2040 : 0x2050ff); }
  });
}

/* ---------- moving everyone the clock decides ---------- */
const COP_ROUTES = [[[-30, 9], [-14, 20], [-30, 20]], [[30, -9], [14, -20], [30, -20]], [[-10, 14], [10, 14], [0, 20]], [[10, -14], [-10, -14], [0, -20]]];
function npcTick(dt) {
  const T = W.T;
  const stamp = activeEvent('stampede'), infl = activeEvent('influencer'), clean = activeEvent('cleanup'), guard = activeEvent('guard');
  for (const n of NPCS) {
    const root = n.ch.root; let moving = false, run = false, hide = false;
    if (n.kind === 'looter' || n.kind === 'shopper') {
      const Tk = Math.min(T, ROUND_T); const k = keyAt(n.keys, Tk + (Tk >= 110 ? (Tk - 110) * 0.6 : 0));
      if (n.kind === 'looter' && T < n.from - 4) hide = true;
      n.x = k.x; n.z = k.z; moving = k.moving; if (moving) n.face = Math.atan2(k.dx, k.dz);
      if (k.loot) n.hasBox = true; if (n.box) n.box.visible = !!n.hasBox && !k.loot;
      // a looter that walked through a shutter just isn't there
      if (G.state === 'over' && COP_SPOTS.some(([cx, cz]) => Math.abs(cx - n.x) < 2.2 && Math.abs(cz - n.z) < 4.2)) hide = true;   // stood where a cruiser parks
      const s = storeAt(n.x, n.z) || STORES.find(q => isClosed(q.id) && Math.hypot(q.door[0] - n.x, q.door[1] - n.z) < 3.2); if (s && isClosed(s.id)) hide = true;
    } else if (n.kind === 'crowd') {
      if (!stamp) { hide = true; n.x = -200; }
      else {
        const k = (T - stamp.t) / stamp.dur, row = Math.floor(n.i / 4), col = n.i % 4;
        const across = stamp.a < 0.5;   // west → east along an open band, or north → south down a gap between the cars
        const lane = (col - 1.5) * 1.5 + Math.sin(T * 7 + n.i) * 0.2;
        if (across) {   // in through the exit, down the middle aisle, round at the far end and back out
          const d = k * 190 - row * 2.2, back = d > 95, along = back ? -33 + (d - 95) : 62 - d;
          n.x = along; n.z = lane * (back ? -1 : 1) + (back ? -0.6 : 0.6); n.face = back ? Math.PI / 2 : -Math.PI / 2;
          if (d < 0 || along > 64) hide = true;
        }
        else { const xc = [-25, -15, -5, 5, 15, 25][Math.floor(stamp.a * 12) % 6], along = (lerp(-22, 22, k) - row * 2.2) * stamp.side; n.z = along; n.x = xc + lane; n.face = stamp.side > 0 ? 0 : Math.PI; }
        if (Math.abs(n.z) > 22.5 || n.x < -37) { hide = true; }
        moving = run = true;
      }
    } else if (n.kind === 'cop') {
      if (T < 61 || G.state === 'over') { hide = true; n.x = -200; }
      else {
        const R = COP_ROUTES[n.i], L = R.length, u = ((T - 61) * 0.12 + n.ph) % L, a = R[Math.floor(u)], b = R[(Math.floor(u) + 1) % L], k = u % 1;
        n.x = lerp(a[0], b[0], k); n.z = lerp(a[1], b[1], k); n.face = Math.atan2(b[0] - a[0], b[1] - a[1]); moving = true;
      }
    } else if (n.kind === 'influencer') {
      if (!infl) { hide = true; n.x = -200; n.on = false; }
      else {
        const lead = leaderPlayer(); if (!n.on) { n.on = true; n.x = lead ? lead.x + 6 : 0; n.z = lead ? lead.z : 0; n.lineT = 0; }
        if (lead) {
          const tx = lead.x + Math.sin(lead.face) * 1.6, tz = lead.z + Math.cos(lead.face) * 1.6, d = Math.hypot(tx - n.x, tz - n.z);
          if (d > 0.1) { const s = Math.min(d, 9.5 * dt); n.x += (tx - n.x) / d * s; n.z += (tz - n.z) / d * s; moving = d > 0.5; collideCircle(n, 0.45, 0); }
          n.face = Math.atan2(lead.x - n.x, lead.z - n.z);
          n.lineT -= dt; if (n.lineT <= 0) { n.lineT = 3.2; npcBubble(n, INFLUENCER_LINES()); }
        }
      }
    } else if (n.kind === 'scooter') {
      if (T < 27 || G.state === 'over') hide = true; else { const k = keyAt(n.keys, T); n.x = k.x; n.z = k.z; if (k.moving) n.face = Math.atan2(k.dx, k.dz); }
    } else if (n.kind === 'scrubber') {
      if (!clean) { hide = true; n.x = -200; } else { const [x, z, f] = soapPos(clean, T - clean.t); n.x = x; n.z = z; n.face = f; n.brush.rotation.y += dt * 12; n.light.material.emissiveIntensity = Math.sin(T * 10) > 0 ? 2 : 0.3; }
    } else if (n.kind === 'guard') {
      if (!guard) { hide = true; n.x = -200; } else { const [x, z, f] = truckPos(guard, T - guard.t); n.x = x; n.z = z; n.face = f; n.turret.rotation.y = Math.sin((T - guard.t) * 1.3) * 1.3; }
    }
    root.visible = !hide;
    root.position.set(n.x, 0, n.z); root.rotation.y = n.face;
    const c = n.ch;
    if (c.legs && c.legs.length && n.kind !== 'scooter') {
      if (moving) { n.walk += dt * (run ? 16 : 9); const s = Math.sin(n.walk); c.legs[0].rotation.x = s * 0.8; c.legs[1].rotation.x = -s * 0.8; if (n.kind !== 'influencer') { c.arms[0].rotation.x = run ? -2.4 + s * 0.4 : -s * 0.6; c.arms[1].rotation.x = run ? -2.4 - s * 0.4 : s * 0.6; } c.sq.position.y = -PIVOT + Math.abs(Math.cos(n.walk)) * 0.07; }
      else { c.legs[0].rotation.x = c.legs[1].rotation.x = 0; if (n.kind === 'looter' && n.hasBox === false) { c.arms[0].rotation.x = -1 + Math.sin(T * 8) * 0.4; c.arms[1].rotation.x = -1 - Math.sin(T * 8) * 0.4; } }
      if (n.kind === 'cop') { c.arms[1].rotation.x = -1.4; }   // flashlight out
    }
  }
  // soap and foam on the floor
  if (SOAP.mesh) { let k = 0; for (const [x, z, t] of SOAP.pts) { if (T < t || T > t + SOAP_LIFE) continue; _m4.makeTranslation(x, 0.04 + (k % 7) * 0.002, z); SOAP.mesh.setMatrixAt(k++, _m4); } SOAP.mesh.count = k; SOAP.mesh.instanceMatrix.needsUpdate = true; }
  if (FOAM.mesh) {
    let k = 0;
    for (const e of SCHED.list) {
      if (e.k !== 'guard' || T < e.t) continue;
      for (const b of foamBlobs(e)) {
        if (T < b.t0 || T > b.t0 + 30 || k >= 400) continue;
        const flying = T < b.t0 + BLOB_T, [x, y, z] = blobAt(b, flying ? T : b.t0 + BLOB_T);
        const s = flying ? 0.7 : 1.4 * Math.min(1, (T - b.t0 - BLOB_T) * 4 + 0.3) * (1 - clamp((T - b.t0 - 25) / 5, 0, 1));
        _m4.compose(_v.set(x, flying ? Math.max(0.3, y) : 0.1, z), _q.identity(), _s.set(s, flying ? s : s * 0.45, s)); FOAM.mesh.setMatrixAt(k++, _m4);
      }
    }
    FOAM.mesh.count = k; FOAM.mesh.instanceMatrix.needsUpdate = true;
  }
}
function leaderPlayer() { let best = null, bv = -1; W.players.forEach(p => { const v = W.bk[p.slot] || 0; if (v > bv) { bv = v; best = p; } }); return best; }

/* ---------- what the riot does to a body we run ---------- */
const KNOCK_CD = new Map();
function hazardsOn(p, dt) {
  if (p.knock > 0 || W.T < 0) return;
  const cd = KNOCK_CD.get(p) || -9; if (W.T - cd < 1.2) return;
  const T = W.T, hitBy = (dx, dz, pow, why) => { KNOCK_CD.set(p, T); knockBody(p, dx, dz, pow, why); };
  for (const n of NPCS) {
    if (!n.ch.root.visible) continue;
    const dx = p.x - n.x, dz = p.z - n.z, d2 = dx * dx + dz * dz, rr = n.r + 0.42;
    if (d2 > rr * rr) continue;
    if (n.kind === 'crowd') { hitBy(Math.sin(n.face) + dx * 0.3, Math.cos(n.face) + dz * 0.3, 10, 'stampede'); return; }
    if (n.kind === 'scooter') { hitBy(Math.sin(n.face), Math.cos(n.face), 9, 'scooter'); bubbleFor(p, 'Run over by a granny!'); return; }
    if (n.kind === 'guard' || n.kind === 'scrubber') { hitBy(dx || 1, dz, 8, 'truck'); return; }
    if (n.kind === 'cop' && (p.hold >= 0 || (p.cart >= 0 && W.carts[p.cart] && W.carts[p.cart].items.length))) {
      KNOCK_CD.set(p, T + 4); knockBody(p, 0, 0, 0, 'cop'); if (p.cart >= 0) releaseCart(p); npcBubble(n, COP_LINES()); SFX.whistle(n.x, n.z); return;
    }
    // everyone else just gets in the way
    const d = Math.sqrt(d2) || 1, push = rr - d; p.x += dx / d * push; p.z += dz / d * push;
    if (p.cart >= 0) { const c = W.carts[p.cart]; if (c) { c.x += dx / d * push; c.z += dz / d * push; } }
  }
  // the cart hits people too
  if (p.cart >= 0) {
    const c = W.carts[p.cart];
    if (c) for (const n of NPCS) {
      if (!n.ch.root.visible || n.kind === 'crowd') continue;
      const dx = c.x - n.x, dz = c.z - n.z, d2 = dx * dx + dz * dz, rr = n.r + 0.8;
      if (d2 < rr * rr) { const d = Math.sqrt(d2) || 1, push = rr - d; c.x += dx / d * push; c.z += dz / d * push; c.v *= 0.6; if (n.kind === 'guard' || n.kind === 'scooter') { hitBy(dx, dz, 8, 'truck'); return; } }
    }
  }
  // foam blobs in flight
  const g = activeEvent('guard');
  if (g) for (const b of foamBlobs(g)) {
    if (T < b.t0 || T > b.t0 + BLOB_T) continue;
    const [x, y, z] = blobAt(b, T); if (y > 2.4) continue;
    if ((x - p.x) ** 2 + (z - p.z) ** 2 < 1.1) { hitBy(b.vx, b.vz, 9, 'foam'); SFX.splat(p.x, p.z); return; }
  }
  // falling shelves
  for (const sh of DISTRICT.shelves) {
    if (sh.fallT == null || T < sh.fallT || T > sh.fallT + 0.5) continue;
    if (inBox(p.x, p.z, sh.fall)) { hitBy(sh.dir[0], sh.dir[1], 7, 'shelf'); return; }
  }
  // closed store: you're escorted out
  const s = storeAt(p.x, p.z);
  if (s && isClosed(s.id)) { p.x = s.door[0] + s.out[0] * 2; p.z = s.door[1] + s.out[1] * 2; if (p.cart >= 0) releaseCart(p); dropHeld(p, 0, 0, 1); toastFor(p, 'Store closed: you got escorted out.'); }
}
// free carts and loose loot (the host's) get shoved around by the riot too
function hazardsOnWorld(dt) {
  const T = W.T;
  const g = activeEvent('guard'), stamp = activeEvent('stampede');
  for (const c of W.carts) {
    if (c.pusher >= 0) continue;
    for (const n of NPCS) {
      if (!n.ch.root.visible || (n.kind !== 'crowd' && n.kind !== 'guard' && n.kind !== 'scooter')) continue;
      const dx = c.x - n.x, dz = c.z - n.z; if (dx * dx + dz * dz > (n.r + 0.8) ** 2) continue;
      c.vx += Math.sin(n.face) * 6 + dx; c.vz += Math.cos(n.face) * 6 + dz;
      if (c.items.length && W.rng() < 0.5) spillItems(c, c.items.slice(-2).map(i => i.id), 4, -1);
    }
    if (g) for (const b of foamBlobs(g)) { if (T < b.t0 || T > b.t0 + BLOB_T) continue; const [x, y, z] = blobAt(b, T); if (y < 2 && (x - c.x) ** 2 + (z - c.z) ** 2 < 1.4) { c.vx += b.vx * 0.5; c.vz += b.vz * 0.5; if (c.items.length) spillItems(c, c.items.map(i => i.id), 5, -1); } }
    // free carts don't sit inside each other
    for (const o of W.carts) { if (o === c) continue; const dx = c.x - o.x, dz = c.z - o.z, d = Math.hypot(dx, dz); if (d < 1.4 && d > 0.001) { c.x += dx / d * (1.4 - d) * 0.5; c.z += dz / d * (1.4 - d) * 0.5; } }
    // free carts roll to a stop
    const f = Math.pow(0.15, dt); c.vx *= f; c.vz *= f; c.x += c.vx * dt; c.z += c.vz * dt; collideCircle(c, 0.8, 0);
    if (c.tipT > 0) c.tipT = Math.max(0, c.tipT - dt);
  }
  if (stamp) for (const it of W.items) {
    if (it.st !== ST_LOOSE) continue;
    for (const n of NPCS) { if (n.kind !== 'crowd' || !n.ch.root.visible) continue; if ((it.x - n.x) ** 2 + (it.z - n.z) ** 2 < 0.8) { it.vx = Math.sin(n.face) * 8 + (W.rng() - 0.5) * 4; it.vz = Math.cos(n.face) * 8 + (W.rng() - 0.5) * 4; it.vy = 3; it.rest = false; } }
  }
}

/* ---------- shelves coming down (Everything Must Go, and pandemonium) ---------- */
function setupShelves() {
  DISTRICT.shelves.forEach(sh => { sh.fallT = null; sh.mesh.rotation.set(0, 0, 0); sh.mesh.position.set(sh.x, 0, sh.z); sh.box.off = false; sh.done = false; if (sh.fallBox) { sh.fallBox.off = true; } });
  SCHED.list.filter(e => e.k === 'mustgo').forEach(e => {
    e.stores.forEach((id, si) => {
      const shs = DISTRICT.shelves.filter(sh => sh.store.id === id);
      shs.forEach((sh, k) => { sh.fallT = e.t + 1 + si * 0.4 + k * 0.55; });
    });
  });
  DISTRICT.shelves.forEach(sh => {
    // they fall toward the front of the store
    const s = sh.store, dir = [s.out[0], s.out[1]]; sh.dir = dir;
    const w = s.side === 'W' ? 1.6 : sh.sx, d = s.side === 'W' ? sh.sz : 1.6;
    const cx = sh.x + dir[0] * 1.1, cz = sh.z + dir[1] * 1.1;
    sh.fall = s.side === 'W' ? { x0: cx - 0.8, x1: cx + 0.8, z0: sh.z - sh.sz / 2, z1: sh.z + sh.sz / 2 } : { x0: sh.x - sh.sx / 2, x1: sh.x + sh.sx / 2, z0: cz - 0.8, z1: cz + 0.8 };
  });
}
function shelvesTick(dt) {
  for (const sh of DISTRICT.shelves) {
    if (sh.fallT == null) continue;
    const k = clamp((W.T - sh.fallT) / 0.5, 0, 1), a = k * k * (Math.PI / 2 - 0.06);
    const s = sh.store;
    if (s.side === 'W') { sh.mesh.rotation.set(0, 0, -a); sh.mesh.position.set(sh.x + 0.5 * Math.sin(a) * 1, 0, sh.z); }
    else { sh.mesh.rotation.set(a * s.out[1], 0, 0); sh.mesh.position.set(sh.x, 0, sh.z + 0.5 * Math.sin(a) * s.out[1]); }
    if (k >= 1 && !sh.done) {
      sh.done = true; sh.box.off = true;
      sh.fallBox = solid(sh.fall.x0, sh.fall.x1, sh.fall.z0, sh.fall.z1, 0.6, 'shelf');
      puffAt(sh.x, sh.z, 1.2, 0xe8e0f0); SFX.crash(sh.x, sh.z);
      // the host throws its stock into the air
      if (W.host) W.items.forEach(it => {
        if (it.st !== ST_SHELF || !it.slot || it.slot.shelf !== sh) return;
        it.st = ST_LOOSE; it.vx = sh.dir[0] * (2 + W.rng() * 6) + (W.rng() - 0.5) * 3; it.vz = sh.dir[1] * (2 + W.rng() * 6) + (W.rng() - 0.5) * 3; it.vy = 5 + W.rng() * 5; it.spin = (W.rng() - 0.5) * 12; it.rest = false;
        if (STATS[0] == null) return;
      });
    }
  }
}

/* ---------- store closings: shutters roll down ---------- */
function closingsTick(dt) {
  STORES.forEach(s => {
    const tc = closeTime(s.id), k = clamp((W.T - tc) / 3, 0, 1);
    s.shutter.visible = k > 0; s.shutter.scale.y = Math.max(0.01, k * (WALL_H - 1));
    s.warn = W.T > tc - 4 && W.T < tc + 3;
    if (s.warn) s.sign.material.emissiveIntensity = Math.sin(W.T * 14) > 0 ? 1.4 : 0.1;
    if (k >= 1 && !s.shutBox) {
      const FL = 0.6; s.shutBox = s.side === 'W' ? solid(s.x1 - 0.1, s.x1 + 0.4, s.z0, s.z1, WALL_H, 'shut') : solid(s.x0, s.x1, s.side === 'N' ? s.z0 - 0.4 : s.z1 - 0.1, s.side === 'N' ? s.z0 + 0.1 : s.z1 + 0.4, WALL_H, 'shut');
      SFX.shutter(s.cx, s.cz);
    }
    if (k > 0 && k < 1 && !s.rattling) { s.rattling = true; SFX.shutter(s.cx, s.cz); }
  });
}

/* ---------- the host's chores: restocking, legendaries, pandemonium ---------- */
let restockT = 0;
function hostWorldTick(dt) {
  restockT -= dt;
  if (restockT <= 0 && W.T > 0 && W.T < 108) {
    restockT = 2.5;
    W.items.forEach(it => {
      if (it.st !== ST_GONE || !it.slot || it.legend) return;
      const s = it.slot.store; if (s.id === 'appleish' || isClosed(s.id) || W.T > closeTime(s.id) - 4) return;
      if (it.slot.shelf && it.slot.shelf.done) return;
      if (W.rng() > 0.12) return;
      const choices = s.stock.filter(k => (ITEMS[k].size >= 2) === it.slot.big);
      const k = choices.length ? pick(W.rng, choices) : pick(W.rng, s.stock);
      if (k !== it.kind) setKind(it, k);
      it.fake = false; shelve(it);
    });
  }
  // legendary drops
  W.items.forEach(it => {
    if (!it.legend || it.dropped) return;
    const at = it.legend === 1 ? 40 : 90;
    if (W.T >= at) { it.dropped = true; it.st = ST_LOOSE; it.x = 0; it.y = 14; it.z = 0; it.vx = it.vz = 0; it.vy = 0; it.rest = false; }
  });
  // pandemonium: whatever's left on the shelves comes off them
  if (W.T >= 110 && !W.panic) {
    W.panic = true;
    W.items.forEach(it => { if (it.st === ST_SHELF && !isClosed(it.slot.store.id)) { it.st = ST_LOOSE; it.vx = (W.rng() - 0.5) * 6; it.vz = (W.rng() - 0.5) * 6; it.vy = 4 + W.rng() * 5; it.rest = false; } });
  }
  // thrown loot that hits somebody knocks them over
  for (const it of W.items) {
    if (it.st !== ST_LOOSE || it.rest || it.thrown == null || it.thrown < 0) continue;
    const sp = Math.hypot(it.vx, it.vz); if (sp < 5) { it.thrown = -1; continue; }
    for (const p of W.players) {
      if (p.slot === it.thrown || p.knock > 0) continue;
      if ((p.x - it.x) ** 2 + (p.z - it.z) ** 2 < 0.6 && it.y < p.y + 2 && it.y > p.y - 0.2) {
        hostHit(it.thrown, p.slot, it.vx, it.vz, 4 + ITEMS[it.kind].w * 1.5, 'throw'); it.vx *= -0.3; it.vz *= -0.3; it.thrown = -1; break;
      }
    }
  }
}
