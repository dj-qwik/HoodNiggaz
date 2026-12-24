/* ================= the ride: timing =================
   Every player's car follows the same route at the same speed, so the clock decides where you are.
   0–5 s countdown, then it rolls; faster at 20, 35 and 50; the last five seconds pay double. */
const ROUND_T = 60, CD_T = 5, LEAD = 58, BEHIND = 24, S0 = 26;
const SPEED = [[0, 0], [3.4, 0], [6, 6.5], [20, 7], [23, 9.5], [35, 10], [38, 12], [50, 12.5], [52, 14.5], [60, 15.5], [63, 9], [67, 0], [99, 0]];
function speedAt(t) { for (let i = 1; i < SPEED.length; i++) if (t <= SPEED[i][0]) { const [t0, v0] = SPEED[i - 1], [t1, v1] = SPEED[i]; return v0 + (v1 - v0) * smooth(clamp((t - t0) / (t1 - t0), 0, 1)); } return 0; }
const S_TAB = new Float32Array(2000);
(function () { let s = S0; for (let k = 0; k < S_TAB.length; k++) { S_TAB[k] = s; s += speedAt(k * 0.05 + 0.025) * 0.05; } })();
const carS = t => { const f = clamp(t / 0.05, 0, S_TAB.length - 1.001), i = Math.floor(f); return lerp(S_TAB[i], S_TAB[i + 1], f - i); };
function tAtS(s) { let lo = 0, hi = S_TAB.length - 1; if (s <= S_TAB[0]) return 0; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S_TAB[m] < s) lo = m; else hi = m; } return lo * 0.05; }
const phaseAt = t => t < 20 ? 0 : t < 35 ? 1 : t < 50 ? 2 : 3;

/* ================= lines ================= */
const DIE_WORDS = deck([
  "Tell my mama I was a G!", "Not like this! NOT LIKE THIS!", "I just got these J's!", "Worth it. (It was not.)", "Snitches get... ugh.",
  "I didn't even finish my blunt!", "Avenge meeee!", "Shoulda stayed inside!", "That's cap! That's... ow.", "My bad, my bad, my bad!",
  "On my block?! ON MY BLOCK?!", "I was about to retire!", "Who's driving that thing?!", "Purple for life... which is now.", "Bro hit me from a MOVING CAR!",
  "Not the bandana!", "I'm too fresh to die!", "Ain't even Monday yet!", "This is a SUNDAY!", "Ayo, what's your insurance?!",
  "I left the stove on!", "Respect... the... hustle...", "It's giving... death.", "Somebody pause the game!", "Grandma warned me!",
  "I see the light... it's purple!", "Nice aim. Hate it.", "WHO INVITED THE LOWRIDER?!", "Tell Pookie he owes me ten!", "My chain! Somebody grab my chain!",
  "Fell off harder than my mixtape!", "I was just vibin'!", "Ain't no respawn in the hood!", "Shoulda took the bus!", "I called shotgun on LIFE!",
  "Bullet in the bandana!", "Okay, that one's on me.", "Not before brunch!", "Y'all play too much!", "Purple gang... out.",
]);
const CIV_WORDS = deck([
  "I'm just here for the tacos!", "I pay TAXES!", "I'M A DENTIST!", "I don't even live here!", "This is my day off!",
  "I was jogging! JOGGING!", "Not on a Sunday!", "Watch the khakis!", "I'm calling my councilman!", "I'm a civilian, dummy!",
  "I just got out of church!", "Do I LOOK purple to you?!", "My Yelp review is gonna be BRUTAL!", "I'm on my lunch break!", "I was walking my imaginary dog!",
  "Ow! I'm a Libra!", "I came here for the farmers market!", "Bro, I'm IN A BOOK CLUB!", "You owe me a new latte!", "Wrong guy! WRONG GUY!",
  "I'm a substitute teacher!", "I sell Avon! AVON!", "I'm suing! I'm SUING!", "Is this a prank?! IT HURTS!", "I just moved here!",
  "I was minding my business!", "My HOA will hear about this!", "I'm only twelve years from retirement!", "Check the bandana, man! CHECK IT!", "This is assault! Also battery!",
  "I'm a vegan! Have mercy!", "I left my kids in the car!", "I was here for the sidewalk sale!", "Not my good shirt!", "I'm telling Nextdoor!",
  "I'm a mime! ...OW!", "I teach Zumba!", "I was waiting on an Uber!", "Did nobody brief you?!", "I'm with the census!",
]);
const GANG_TAUNT = deck([
  "Y'all lost?!", "Purple gang, baby!", "Come get some!", "Wrong block, dummy!", "That car ugly!", "Pull over, scary!",
  "We run Sunday!", "Is that a Honda?!", "Smile for the 'gram!", "Nice rims! MINE NOW!", "Drive slower, I dare you!", "Y'all can't aim!",
  "Lowrider? Low IQ!", "Who taught you to dress?!", "We outside!", "Bring it, passenger princess!",
]);
const GOLD_WORDS = deck(["Can't catch the gold!", "Too shiny for you!", "Blink and I'm gone!", "Golden boy, baby!", "You can't afford me!", "All that glitters!"]);
const BOSS_WORDS = deck(["I AM the block!", "Y'all work for ME!", "Get 'em, boys!", "I got more coats than you got bullets!", "Bow down to the crown!", "This is MY Sunday!"]);

/* ================= effects ================= */
const BLOOD = new THREE.MeshPhysicalMaterial({ color: 0x7a000c, roughness: 0.1, metalness: 0.05, clearcoat: 1 });
const FLESH = new THREE.MeshPhysicalMaterial({ color: 0xa3122a, roughness: 0.3, clearcoat: 0.6 });
const DROP_N = 500;
const DROPS = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 5), BLOOD, DROP_N); DROPS.frustumCulled = false; scene.add(DROPS);
const DROP = [...Array(DROP_N)].map(() => ({ live: false, p: new THREE.Vector3(), v: new THREE.Vector3(), r: 0.05, g: 0 }));
let dropI = 0;
function spurt(p, dir, n, power = 1) {
  for (let k = 0; k < n; k++) {
    const D = DROP[dropI++ % DROP_N]; D.live = true; D.p.copy(p); D.g = 0.18;
    D.v.set(dir.x * 3 * power + (Math.random() - 0.5) * 4 * power, 1.5 + Math.random() * 3.5 * power, dir.z * 3 * power + (Math.random() - 0.5) * 4 * power);
    D.r = 0.03 + Math.random() * 0.06;
  }
}
const POOL_GEO = new THREE.CircleGeometry(1, 20), POOL_M = BLOOD.clone(); POOL_M.polygonOffset = true; POOL_M.polygonOffsetFactor = -3; POOL_M.polygonOffsetUnits = -3;
const POOLS = [...Array(60)].map(() => { const m = new THREE.Mesh(POOL_GEO, POOL_M); m.rotation.x = -Math.PI / 2; m.visible = false; scene.add(m); return { m, r: 0, t: 0, s: 0 }; });
let poolI = 0;
function pool(x, y, z, r, s) { const P = POOLS[poolI++ % POOLS.length]; P.m.visible = true; P.m.position.set(x, y + 0.012 + (poolI % 9) * 0.0015, z); P.m.scale.setScalar(0.05); P.r = r; P.s = s; }
const CHUNK_N = 140;
const CHUNKS = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), FLESH, CHUNK_N); CHUNKS.frustumCulled = false; scene.add(CHUNKS);
const CHUNK = [...Array(CHUNK_N)].map(() => ({ live: false, p: new THREE.Vector3(), v: new THREE.Vector3(), r: 0.1, rot: 0, g: 0 }));
let chunkI = 0;
function chunks(p, n, power) { for (let k = 0; k < n; k++) { const C = CHUNK[chunkI++ % CHUNK_N]; C.live = true; C.p.copy(p); C.g = CURB_Y; C.v.set((Math.random() - 0.5) * 10 * power, 4 + Math.random() * 7 * power, (Math.random() - 0.5) * 10 * power); C.r = 0.06 + Math.random() * 0.12; C.rot = Math.random() * 6; } }
// fire, smoke and dust share one pool of soft spheres
const PUFF_M = { fire: new THREE.MeshBasicMaterial({ color: 0xffb030, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }),
  smoke: new THREE.MeshStandardMaterial({ color: 0x5a5468, transparent: true, opacity: 0.6, depthWrite: false, roughness: 1 }),
  dust: new THREE.MeshStandardMaterial({ color: 0xe8e0f0, transparent: true, opacity: 0.7, depthWrite: false, roughness: 1 }),
  spark: new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false }),
  gold: new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false }) };
const PUFF_GEO = new THREE.IcosahedronGeometry(1, 1);
const PUFFS = [];
function puff(kind, p, n, size = 1, spread = 1, up = 1) {
  for (let k = 0; k < n; k++) {
    let P = PUFFS.find(q => !q.live);
    if (!P) { if (PUFFS.length > 260) return; P = { m: new THREE.Mesh(PUFF_GEO, PUFF_M.dust), live: false, v: new THREE.Vector3() }; scene.add(P.m); PUFFS.push(P); }
    P.live = true; P.kind = kind; P.m.material = PUFF_M[kind]; P.m.visible = true; P.t = 0;
    P.life = kind === 'fire' ? 0.5 + Math.random() * 0.4 : kind === 'smoke' ? 1.6 + Math.random() : kind === 'spark' || kind === 'gold' ? 0.3 + Math.random() * 0.3 : 0.6;
    P.m.position.copy(p).add(_v.set((Math.random() - 0.5) * spread, (Math.random() - 0.3) * spread, (Math.random() - 0.5) * spread));
    P.v.set((Math.random() - 0.5) * 3 * spread, (0.6 + Math.random() * 2) * up, (Math.random() - 0.5) * 3 * spread);
    if (kind === 'spark' || kind === 'gold') P.v.multiplyScalar(2.5);
    P.s = size * (kind === 'spark' || kind === 'gold' ? 0.06 : 0.3 + Math.random() * 0.4); P.m.scale.setScalar(P.s);
  }
}
const FLASHES = [];
function boom(p, size) {
  const f = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfff1b0, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false }));
  f.position.copy(p); scene.add(f); FLASHES.push({ m: f, t: 0, size });
  puff('fire', p, 18, size * 1.6, size * 1.2, 1.6); puff('smoke', p, 10, size * 1.2, size * 1.3, 1.4); puff('spark', p, 20, 1, size, 2);
  SHAKE.t = Math.max(SHAKE.t, 0.5 * size);
  if (typeof rumble === 'function') rumble(380, 0.6, 1.0 * Math.min(1, size));
}
const SHAKE = { t: 0 };
// bullet streaks and hits
const TRACER_M = new THREE.MeshBasicMaterial({ color: 0xfff0a8, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
const ENEMY_TRACER_M = new THREE.MeshBasicMaterial({ color: 0xd9a0ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
const TRACER_GEO = new THREE.CylinderGeometry(0.018, 0.018, 1, 5); TRACER_GEO.rotateX(Math.PI / 2); TRACER_GEO.translate(0, 0, 0.5);
const TRACERS = [];
function tracer(a, b, enemy) {
  let T = TRACERS.find(q => !q.live);
  if (!T) { if (TRACERS.length > 80) return; T = { m: new THREE.Mesh(TRACER_GEO, TRACER_M), live: false }; scene.add(T.m); TRACERS.push(T); }
  T.live = true; T.t = 0; T.m.visible = true; T.m.material = enemy ? ENEMY_TRACER_M : TRACER_M;
  T.m.position.copy(a); const L = a.distanceTo(b); T.m.scale.set(1, 1, L); T.m.lookAt(b); T.life = enemy ? 0.12 : 0.07;
}
function updateFx(dt, carPos) {
  let n = 0;
  for (const D of DROP) {
    if (!D.live) { continue; }
    D.v.y -= 22 * dt; D.p.addScaledVector(D.v, dt);
    if (D.p.y < D.g) { D.live = false; if (Math.random() < 0.15) pool(D.p.x, D.g, D.p.z, 0.15 + Math.random() * 0.2, 2); continue; }
    _m4.compose(D.p, _q.set(0, 0, 0, 1), _s.setScalar(D.r)); DROPS.setMatrixAt(n++, _m4);
  }
  DROPS.count = n; DROPS.instanceMatrix.needsUpdate = true;
  n = 0;
  for (const C of CHUNK) {
    if (!C.live) continue;
    if (C.p.y > C.g) { C.v.y -= 22 * dt; C.p.addScaledVector(C.v, dt); C.rot += dt * 8; if (C.p.y <= C.g) { C.p.y = C.g; C.v.set(0, 0, 0); } }
    if (carPos && C.p.distanceToSquared(carPos) > 120 * 120) { C.live = false; continue; }
    _m4.compose(C.p, _q.setFromAxisAngle(_v.set(0.6, 0.8, 0).normalize(), C.rot), _s.setScalar(C.r)); CHUNKS.setMatrixAt(n++, _m4);
  }
  CHUNKS.count = n; CHUNKS.instanceMatrix.needsUpdate = true;
  POOLS.forEach(P => { if (P.m.visible && P.m.scale.x < P.r) P.m.scale.setScalar(Math.min(P.r, P.m.scale.x + dt * 0.5 * P.s)); if (carPos && P.m.visible && P.m.position.distanceToSquared(carPos) > 140 * 140) P.m.visible = false; });
  PUFFS.forEach(P => {
    if (!P.live) return; P.t += dt;
    const k = P.t / P.life; if (k >= 1) { P.live = false; P.m.visible = false; return; }
    P.m.position.addScaledVector(P.v, dt); P.v.multiplyScalar(1 - dt * 1.5);
    if (P.kind === 'fire') { P.m.scale.setScalar(P.s * (1 + k)); P.m.material.opacity = 0.9 * (1 - k); }
    else if (P.kind === 'smoke' || P.kind === 'dust') P.m.scale.setScalar(P.s * (1 + k * 1.2) * (k > 0.7 ? (1 - k) / 0.3 : 1));
  });
  // the shared materials fade as a group; fine for puffs that come in bunches
  PUFF_M.smoke.opacity = 0.42; PUFF_M.dust.opacity = 0.5;
  for (let i = FLASHES.length - 1; i >= 0; i--) {
    const F = FLASHES[i]; F.t += dt; const k = F.t / 0.35;
    if (k >= 1) { scene.remove(F.m); F.m.geometry.dispose(); F.m.material.dispose(); FLASHES.splice(i, 1); continue; }
    F.m.scale.setScalar(F.size * (1 + k * 3)); F.m.material.opacity = 1 - k;
  }
  TRACERS.forEach(T => { if (!T.live) return; T.t += dt; if (T.t > T.life) { T.live = false; T.m.visible = false; } });
}

/* ================= words and numbers over the street ================= */
const _pr = new THREE.Vector3();
function toScreen(p, out) {
  _pr.copy(p).project(camera);
  if (_pr.z > 1 || _pr.z < -1) return null;
  out.x = (_pr.x * 0.5 + 0.5) * innerWidth; out.y = (-_pr.y * 0.5 + 0.5) * innerHeight; return out;
}
const _sp = { x: 0, y: 0 };
const POPS = [];
function popText(p, txt, cls) {
  const el = document.createElement('div'); el.className = 'pop ' + (cls || ''); el.textContent = txt; $('#pops').appendChild(el);
  POPS.push({ el, p: p.clone(), t: 0 });
}
const BUBBLES = [];
function say(actor, text, dur, gang) {
  if (actor.bubble) { actor.bubble.el.remove(); BUBBLES.splice(BUBBLES.indexOf(actor.bubble), 1); }
  if (BUBBLES.length > 3) return;
  const el = document.createElement('div'); el.className = 'bubble' + (gang ? ' gang' : ''); el.textContent = text; el.style.setProperty('--tilt', (Math.random() * 8 - 4).toFixed(1) + 'deg');
  $('#bubbles').appendChild(el);
  const b = { el, a: actor, t: 0, dur: dur || 2.4 }; actor.bubble = b; BUBBLES.push(b);
}
function updateLabels(dt) {
  for (let i = POPS.length - 1; i >= 0; i--) {
    const P = POPS[i]; P.t += dt;
    if (P.t > 1 || !toScreen(P.p, _sp)) { P.el.remove(); POPS.splice(i, 1); continue; }
    P.el.style.left = _sp.x + 'px'; P.el.style.top = _sp.y + 'px';
  }
  for (let i = BUBBLES.length - 1; i >= 0; i--) {
    const B = BUBBLES[i]; B.t += dt;
    const a = B.a, h = a.headY ? a.headY() : 2.4;
    _v.set(a.pos.x, a.pos.y + h, a.pos.z);
    const s = toScreen(_v, _sp);
    if (B.t > B.dur || !s || _v.distanceTo(camera.position) > 60) { B.el.remove(); BUBBLES.splice(i, 1); if (a.bubble === B) a.bubble = null; continue; }
    B.x = s.x; B.y = s.y;
  }
  // keep overlapping bubbles from sitting on top of each other
  const L = BUBBLES.slice().sort((a, b) => b.y - a.y);
  for (let i = 0; i < L.length; i++) for (let j = 0; j < i; j++) { const A = L[i], C = L[j]; if (Math.abs(A.x - C.x) < 170 && A.y > C.y - 46) A.y = C.y - 46; }
  BUBBLES.forEach(B => { B.el.style.left = B.x + 'px'; B.el.style.top = B.y + 'px'; });
}
function clearLabels() { POPS.forEach(P => P.el.remove()); POPS.length = 0; BUBBLES.forEach(B => B.el.remove()); BUBBLES.length = 0; $('#bars').innerHTML = ''; }

/* ================= who's out there =================
   The whole round's cast is decided before it starts (from the seed), by where along the route they
   are: windows, balconies, rooftops, alleys, doorways and sidewalks on the right-hand side. */
const EVENTS = [];
let ACTORS = [];
function sideAt(s) {
  const i = clamp(Math.round(s / ROUTE.ds), 0, ROUTE.n - 1), k = ROUTE.seg[i], A = ROUTE.nodes[k], Bn = ROUTE.nodes[k + 1];
  if (!Bn) return null;
  const S = CITY.segs.get(segKey(A, Bn)); if (!S) return null;
  const same = S.a[0] === A[0] && S.a[1] === A[1], side = same ? 1 : -1, su = ROUTE.su[i], u = same ? su : B - su;
  return { S, side, u, su, row: S.sides[side] };
}
// sidewalk people stay on their block: never out into the intersection, the cross street or the road
const U_LO = () => SIDE + 0.8, U_HI = () => B - SIDE - 0.8;
function blockU(P, pos) { return (pos.x - P.S.a[0] * B) * P.S.dx + (pos.z - P.S.a[1] * B) * P.S.dz; }
function onBlock(P, pos) { if (!P || !P.S) return true; const u = blockU(P, pos); return u > U_LO() && u < U_HI(); }
function keepOnBlock(P, pos) {
  if (!P || !P.S) return false;
  const u = blockU(P, pos), cu = clamp(u, U_LO(), U_HI());
  // and off the road: between the kerb and the shop fronts
  const lat = ((pos.x - P.S.a[0] * B) * P.S.rx + (pos.z - P.S.a[1] * B) * P.S.rz) * P.side, cl = clamp(lat, ROAD + 0.5, SIDE - 0.3);
  if (cu === u && cl === lat) return false;
  const [x, z] = segPoint(P.S, P.side, cu, cl); pos.x = x; pos.z = z; return true;
}
function kerbStop(P, pos, vel) {
  const lat = ((pos.x - P.S.a[0] * B) * P.S.rx + (pos.z - P.S.a[1] * B) * P.S.rz) * P.side;
  if (lat >= ROAD + 0.3) return;
  const [x, z] = segPoint(P.S, P.side, blockU(P, pos), ROAD + 0.3); pos.x = x; pos.z = z;
  const vn = (vel.x * P.S.rx + vel.z * P.S.rz) * P.side; if (vn < 0) { vel.x -= vn * P.S.rx * P.side; vel.z -= vn * P.S.rz * P.side; }
}
function placeFor(rng, s, kind, ph) {
  const at = sideAt(s); if (!at || !at.row) return null;
  const { S, side, u, row } = at;
  const inCorner = at.su < SIDE + DEPTH + 1.5 || at.su > B - SIDE - DEPTH - 1.5;
  const toStreet = Math.atan2(-S.rx * side, -S.rz * side);
  const wp = (uu, lat, y) => { const [x, z] = segPoint(S, side, uu, lat); return new THREE.Vector3(x, y, z); };
  const b = inCorner ? null : row.blds.find(q => u >= q.u0 && u <= q.u1);
  const al = inCorner ? null : row.alleys.find(q => u >= q.u0 - 3 && u <= q.u1 + 3);
  const opts = [];
  const civ = kind === 'civ';
  opts.push(['walk', civ ? 6 : 3]);
  if (b && b.wins.length) opts.push(['win', civ ? 2.5 : 3]);
  if (b && b.bals.length) opts.push(['bal', 2.5]);
  if (b && !civ && ph >= 1) opts.push(['roof', ph >= 2 ? 3.5 : 1.2]);
  if (b && !civ) opts.push(['door', 1.4]);
  if (al && !civ) opts.push(['alley', 3]);
  let tot = opts.reduce((a, o) => a + o[1], 0), r = rng() * tot, how = opts[0][0];
  for (const o of opts) { if ((r -= o[1]) <= 0) { how = o[0]; break; } }
  const P = { how, face: toStreet, S, side, u };
  if (how === 'walk') { const lat = ROAD + 1.6 + rng() * 2.4; P.pos = wp(clamp(u, SIDE + 1.5, B - SIDE - 1.5), lat, CURB_Y); P.dir = rng() < 0.5 ? 1 : -1; }
  else if (how === 'win') {
    const w = b.wins.filter(q => q.y < 12).sort((p, q) => Math.abs(p.u - u) - Math.abs(q.u - u))[Math.floor(rng() * 2)] || b.wins[0];
    if (w.taken) return placeFor(rng, s, kind === 'civ' ? 'civ' : kind, ph);
    w.taken = true; P.win = w; P.pos = wp(w.u, SIDE + 0.05, w.y - 1.35);
  } else if (how === 'bal') { const bl = b.bals[Math.floor(rng() * b.bals.length)]; if (bl.taken) return null; bl.taken = true; P.win = bl.win; P.pos = wp(bl.u, SIDE - 0.7, bl.y); }
  else if (how === 'roof') { P.pos = wp(clamp(u, b.u0 + 1, b.u1 - 1), SIDE + 0.9, b.h + 0.44); P.u0 = b.u0 + 1; P.u1 = b.u1 - 1; }
  else if (how === 'door') { P.from = wp(b.door, SIDE + 0.3, CURB_Y); P.pos = wp(b.door, SIDE - 2.2 - rng(), CURB_Y); }
  else if (how === 'alley') { const au = (al.u0 + al.u1) / 2; P.from = wp(au, SIDE + 5, CURB_Y); P.pos = wp(au + (rng() - 0.5) * 3, ROAD + 2 + rng() * 2, CURB_Y); }
  P.ground = how === 'roof' ? b.h + 0.44 : how === 'bal' ? CURB_Y : CURB_Y;
  P.out = new THREE.Vector3(-S.rx * side, 0, -S.rz * side);   // towards the street
  P.along = new THREE.Vector3(S.dx * side, 0, S.dz * side);
  return P;
}
// lay out the whole round
function genEvents(seed) {
  EVENTS.length = 0;
  const rng = mulberry(seed ^ 0x5bd1e995);
  const dens = [6.0, 4.6, 3.5, 2.4].map(d => LOW ? d * 1.35 : d);
  const sStart = carS(3.2) + LEAD - 8, sEnd = carS(ROUND_T - 0.5) + LEAD - 15;
  let id = 0;
  const add = (sE, type, extra) => { const t = tAtS(sE - LEAD); EVENTS.push(Object.assign({ id: id++, sE, type, t, ph: phaseAt(t + 2), live: false, done: false }, extra || {})); };
  for (let s = sStart; s < sEnd;) {
    const t = tAtS(s - LEAD), ph = phaseAt(t + 2);
    const W = [[['gang', 50], ['civ', 42], ['duo', 8]],
      [['gang', 40], ['civ', 32], ['barrel', 8], ['golden', 6], ['gangcar', 5], ['duo', 9]],
      [['gang', 36], ['civ', 28], ['barrel', 9], ['golden', 8], ['gangcar', 8], ['duo', 11]],
      [['gang', 40], ['civ', 26], ['barrel', 10], ['golden', 9], ['gangcar', 6], ['duo', 9]]][ph];
    let r = rng() * 100, type = 'gang'; for (const [k, w] of W) { if ((r -= w) <= 0) { type = k; break; } }
    add(s, type, { r: rng() });
    s += dens[ph] * (0.6 + rng() * 0.8);
  }
  // fixed moments: the street scenes, the bosses and the hidden pipes
  const at = t => carS(t) + LEAD * 0.72;
  // the street scenes come in a different order every round, and a couple sit some rounds out
  const scenes = shuffleWith(rng, ['shoe', 'gator', 'grandma', 'hotdog', 'dumpster', 'influencer', 'cart', 'potty', 'cop']).slice(0, 7 + Math.floor(rng() * 3));
  scenes.forEach((v, k) => add(at(6 + k * (46 / scenes.length) + rng() * 3), 'scene', { scene: v, r: rng() }));
  add(at(36 + rng() * 9), 'leader', { r: rng() }); add(at(50 + rng() * 5), 'leader', { r: rng() });
  [8 + rng() * 12, 22 + rng() * 12, 37 + rng() * 14].forEach(t => add(at(t), 'pipe', { r: rng() }));
  EVENTS.sort((a, b) => a.sE - b.sE);
}

/* ================= an actor ================= */
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
class Actor {
  constructor(ev, kind, look, P) {
    this.ev = ev; this.kind = kind; this.P = P; this.alive = true; this.t = 0; this.state = 'in';
    this.npc = kind === 'hotdog' ? makeHotdog() : makeNPC(look);
    this.root = this.npc.root; this.pos = this.root.position; this.pos.copy(P.from || P.pos);
    scene.add(this.root);
    if (P.how === 'walk' && P.S) keepOnBlock(P, this.pos);
    this.root.rotation.y = P.face; this.vel = new THREE.Vector3(); this.spin = 0;
    this.hp = kind === 'leader' ? 6 : 1; this.maxHp = this.hp;
    this.size = (look && look.size) || 1;
    this.shootT = 1 + Math.random() * 2; this.hostile = kind === 'gang' || kind === 'golden' || kind === 'leader';
    this.points = { gang: 100, golden: 500, leader: 1000 }[kind] || -100;
    this.civ = !this.hostile; this.immune = kind === 'grandma';
    if (P.how === 'win') this.pos.y -= 0.9;   // starts below the sill and leans out
    this.walkPhase = Math.random() * 6;
  }
  headY() { return 2.05 * this.size + (this.P.how === 'win' ? 0 : 0); }
  spheres(out) {
    if (!this.alive || !this.root.visible) return;
    const s = this.size, y = this.state === 'kneel' ? 0.55 : 0.95;
    out.push([this.pos.x, this.pos.y + y * s, this.pos.z, 0.62 * s, this]);
    out.push([this.pos.x, this.pos.y + 1.55 * s, this.pos.z, 0.42 * s, this]);
  }
  aimAtCar(car) { _a.subVectors(car, this.pos); this.root.rotation.y = Math.atan2(_a.x, _a.z); }
  update(dt, G) {
    this.t += dt; const n = this.npc, P = this.P;
    if (!this.alive) return this.dead(dt);
    // getting into position
    if (this.state === 'in') {
      if (P.how === 'win') { this.pos.y = Math.min(P.pos.y, this.pos.y + dt * 3); if (this.pos.y >= P.pos.y) this.state = 'idle'; }
      else if (P.from) {
        _a.subVectors(P.pos, this.pos); _a.y = 0; const d = _a.length();
        if (d < 0.2) this.state = 'idle';
        else { _a.normalize(); this.pos.addScaledVector(_a, Math.min(d, dt * 5)); this.root.rotation.y = Math.atan2(_a.x, _a.z); this.walk(dt, 2.2); }
      } else this.state = 'idle';
      return;
    }
    if (this.state === 'flee') {
      this.pos.addScaledVector(this.fleeDir, dt * 4); this.walk(dt, 2.6);
      if ((this.P.how === 'walk' || this.P.how === 'door' || this.P.how === 'alley') && keepOnBlock(this.P, this.pos)) { this.fleeDir.negate(); this.root.rotation.y = Math.atan2(this.fleeDir.x, this.fleeDir.z); }
      n.arms.forEach((a, i) => { a.rotation.x = -2.8; a.rotation.z = (i ? -1 : 1) * 0.3 + Math.sin(this.t * 20) * 0.2; });
      return;
    }
    if (this.kind === 'civ' && P.how === 'walk') {   // strolling along the sidewalk
      this.pos.addScaledVector(P.along, P.dir * dt * 1.3); if (keepOnBlock(P, this.pos)) P.dir *= -1;
      this.root.rotation.y = Math.atan2(P.along.x * P.dir, P.along.z * P.dir); this.walk(dt, 1);
      if (G.recentShotNear(this.pos, 9)) this.scare(G);
      return;
    }
    if (this.kind === 'civ') { this.idle(dt); return; }
    // the bad guys: face the car, taunt, shoot at it now and then
    this.aimAtCar(G.carPos);
    if (P.how === 'roof' && this.kind !== 'leader') {
      const S = P.S, u = this.ru == null ? (this.ru = P.u) : this.ru;
      if (!this.rdir) this.rdir = Math.random() < 0.5 ? -1 : 1;
      this.ru = u + this.rdir * dt * 2.2; if (this.ru < P.u0 || this.ru > P.u1) this.rdir *= -1;
      const [x, z] = segPoint(S, P.side, this.ru, SIDE + 0.9); this.pos.x = x; this.pos.z = z; this.walk(dt, 1.4);
    } else this.idle(dt);
    this.shootT -= dt;
    if (this.shootT < 0 && G.carDist(this.pos) < 50) {
      this.shootT = (this.kind === 'leader' ? 0.7 : 1.6) + Math.random() * 1.6;
      this.burst = 3;
    }
    if (this.burst > 0 && (this.bt = (this.bt || 0) - dt) <= 0) {
      this.burst--; this.bt = 0.11;
      n.arms[1].rotation.x = -1.5; if (n.flash) { n.flash.visible = true; setTimeout(() => { n.flash.visible = false; }, 50); }
      n.flash && n.flash.getWorldPosition(_a); if (!n.flash) _a.set(this.pos.x, this.pos.y + 1.2, this.pos.z);
      _b.copy(G.carPos).add(_v.set((Math.random() - 0.5) * 2.4, 0.6 + Math.random() * 0.8, (Math.random() - 0.5) * 2.4));
      tracer(_a, _b, true); SFX.enemyGun(G.carDist(this.pos));
      if (Math.random() < 0.2) G.pinged();
    } else if (!this.burst) n.arms[1].rotation.x = lerp(n.arms[1].rotation.x, -1.2, dt * 6);
  }
  walk(dt, rate) {
    const n = this.npc; this.walkPhase += dt * 9 * rate; const s = Math.sin(this.walkPhase);
    n.legs[0].rotation.x = s * 0.7; n.legs[1].rotation.x = -s * 0.7;
    if (this.state !== 'flee') { n.arms[0].rotation.x = -s * 0.6; n.arms[1].rotation.x = s * 0.6; }
    n.sq.position.y = -PIVOT + Math.abs(Math.cos(this.walkPhase)) * 0.06;
  }
  idle(dt) {
    const n = this.npc; this.walkPhase += dt * 3;
    n.sq.scale.set(1 + Math.sin(this.walkPhase * 2) * 0.02, 1 - Math.sin(this.walkPhase * 2) * 0.02, 1);
    if (this.kind === 'civ') { n.arms[0].rotation.z = 0.15 + Math.sin(this.walkPhase) * 0.1; n.arms[1].rotation.z = -0.15 - Math.sin(this.walkPhase) * 0.1; }
  }
  scare(G) {
    if (this.state === 'flee' || this.immune) return;
    this.state = 'flee'; this.fleeDir = this.P.along.clone().multiplyScalar(Math.random() < 0.5 ? 1 : -1);
    this.root.rotation.y = Math.atan2(this.fleeDir.x, this.fleeDir.z);
    if (Math.random() < 0.3) SFX.scream();
  }
  hit(p, d, G) {
    if (this.immune) { G.tink(p, this); return; }
    this.hp--; spurt(p, d, 6, 0.7); SFX.flesh();
    if (this.hp > 0) { this.flinch = 0.2; G.registerHit(this, false); return; }
    this.alive = false; this.state = 'dead';
    const out = this.P.out;
    this.vel.set(d.x * 4 + out.x * (this.P.how === 'win' ? 3 : 1), 3 + Math.random() * 2, d.z * 4 + out.z * (this.P.how === 'win' ? 3 : 1));
    this.spin = (Math.random() < 0.5 ? -1 : 1) * (4 + Math.random() * 5);
    const how = this.P.how; this.ground = how === 'roof' || how === 'win' || how === 'bal' ? CURB_Y : how === 'car' ? 0 : this.pos.y;
    if (how === 'car') this.vel.set(d.x * 1.5 + this.car.R.rx * 1.5, 4, d.z * 1.5 + this.car.R.rz * 1.5);   // out over the middle of the road, not into the parked cars
    spurt(p, d, 16, 1.2);
    if (this.P.win && this.P.win.idx >= 0 && this.P.how === 'win') this.pos.addScaledVector(this.P.out, 0.4);
    G.registerHit(this, true);
    if (this.bubble) { this.bubble.t = 99; }
    if (this.civ || Math.random() < 0.45) say(this, this.civ ? CIV_WORDS() : DIE_WORDS(), 2.2, !this.civ);
  }
  dead(dt) {
    const n = this.npc;
    if (this.pos.y > this.ground + 0.001 || this.vel.y > 0) {
      this.vel.y -= 22 * dt; this.pos.addScaledVector(this.vel, dt);
      n.tilt.rotation.x += this.spin * dt;
      if (this.P.S && this.P.how !== 'car' && this.pos.y < 2.2) kerbStop(this.P, this.pos, this.vel);
      if (this.pos.y <= this.ground) {
        this.pos.y = this.ground; this.vel.set(0, 0, 0);
        n.tilt.rotation.x = -Math.PI / 2 * Math.sign(this.spin || 1); n.tilt.position.y = 0.32 * this.size;
        pool(this.pos.x, this.ground, this.pos.z, 0.9 + Math.random() * 0.5, 1); SFX.thud();
      }
    }
  }
  remove() { scene.remove(this.root); if (this.bubble) this.bubble.t = 99; if (this.bar) this.bar.remove(); }
}

/* ================= scripted street scenes ================= */
// small set pieces; each is a bunch of actors and props with its own little routine
function buildScene(ev, G) {
  const rng = mulberry(ev.id * 7919 + G.seed);
  const P = placeFor(rng, ev.sE, 'civ', 0); if (!P) return [];
  P.u = clamp(P.u, SIDE + 4, B - SIDE - 4);   // scenes keep clear of the corners
  { P.how = 'walk'; P.win = null; const [x, z] = segPoint(P.S, P.side, P.u, ROAD + 2.8); P.pos = new THREE.Vector3(x, CURB_Y, z); P.dir = 1; }
  const list = [], props = [];
  const mk = (kind, look, pos, face) => { const p = Object.assign({}, P, { pos: pos || P.pos.clone(), from: null, face: face == null ? P.face : face, how: 'walk' }); const a = new Actor(ev, kind, look, p); a.state = 'idle'; list.push(a); return a; };
  const wpos = (du, lat) => { const [x, z] = segPoint(P.S, P.side, P.u + du, lat); return new THREE.Vector3(x, CURB_Y, z); };
  const alongYaw = Math.atan2(P.along.x, P.along.z);
  switch (ev.scene) {
    case 'shoe': {   // a rival stopped to tie his shoe: easy money
      const a = mk('gang', lookFor('gang', rng), wpos(0, ROAD + 2.2));
      a.state = 'kneel'; a.update = function (dt, G2) { if (!this.alive) return this.dead(dt); this.t += dt; const n = this.npc;
        n.tilt.rotation.x = 0.55; n.sq.position.y = -PIVOT - 0.25; n.arms.forEach(r => { r.rotation.x = -1.2 + Math.sin(this.t * 10) * 0.25; }); n.legs[0].rotation.x = -1.4; if (n.gun) n.gun.visible = false;
        if (!this.said && G2.carDist(this.pos) < 26) { this.said = 1; say(this, 'Hold up, hold up, my shoe!', 2.4, true); } };
      a.headY = () => 1.5;
      break;
    }
    case 'gator': {   // a man walking his alligator
      const man = mk('civ', lookFor('civ', rng), wpos(0, ROAD + 2.6), alongYaw);
      const g = makeGator(); scene.add(g.root); props.push(g.root); g.root.position.copy(wpos(1.8, ROAD + 2.0)); g.root.rotation.y = alongYaw;
      const leash = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 4), mat(0xe8323c)); scene.add(leash); props.push(leash);
      man.update = function (dt, G2) {
        if (!this.alive) return this.dead(dt); this.t += dt;
        if (onBlock(P, _v.copy(g.root.position).addScaledVector(P.along, 1.5))) { this.pos.addScaledVector(P.along, dt * 0.9); g.root.position.addScaledVector(P.along, dt * 0.9); this.walk(dt, 0.7); }
        g.root.rotation.y = alongYaw + Math.sin(this.t * 3) * 0.15; g.jaw.rotation.x = Math.max(0, Math.sin(this.t * 2.2)) * 0.4;
        this.npc.arms[1].rotation.x = -0.9;
        _a.copy(this.pos).add(_v.set(0, 1.1, 0)); _b.copy(g.root.position).add(_v.set(0, 0.4, 0)).addScaledVector(P.along, 1.1);
        leash.position.copy(_a).lerp(_b, 0.5); leash.scale.set(1, _a.distanceTo(_b), 1); leash.quaternion.setFromUnitVectors(Y_AXIS, _v.subVectors(_b, _a).normalize());
        if (!this.said && G2.carDist(this.pos) < 30) { this.said = 1; say(this, "He's an emotional support gator!", 2.8); }
      };
      G.addProp({ spheres(out) { out.push([g.root.position.x, g.root.position.y + 0.35, g.root.position.z, 0.55, this]); }, hit(p) { puff('spark', p, 4); popText(p, 'GATOR DON\'T CARE', 'zero'); SFX.tink(); }, root: g.root });
      break;
    }
    case 'grandma': {   // completely unfazed by everything
      const a = mk('grandma', lookFor('grandma', rng), wpos(0, ROAD + 3), alongYaw);
      const purse = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.12), mat(0xd04080)); purse.position.set(0, -0.35, 0.05); a.npc.arms[0].add(purse);
      a.update = function (dt, G2) { this.t += dt; if (onBlock(P, _v.copy(this.pos).addScaledVector(P.along, 0.5))) { this.pos.addScaledVector(P.along, dt * 0.45); this.walk(dt, 0.4); }
        if (!this.said && G2.carDist(this.pos) < 28) { this.said = 1; say(this, pick(Math.random, ["Kids these days.", "In MY day we used slingshots.", "I've seen worse. 1987.", "Mm-hm. Anyway."]), 3); } };
      break;
    }
    case 'hotdog': {   // the hot dog mascot, running for his life
      const a = mk('hotdog', null, wpos(0, ROAD + 2.4), alongYaw);
      a.headY = () => 2.1;
      a.update = function (dt, G2) {
        if (!this.alive) return this.dead(dt); this.t += dt; const n = this.npc;
        const dir = G2.routeDir(); if (this.hdir == null) this.hdir = P.along.dot(dir) >= 0 ? 1 : -1;
        this.pos.addScaledVector(P.along, dt * 4.2 * this.hdir); if (keepOnBlock(P, this.pos)) this.hdir *= -1;   // turns round at the corner, still screaming
        this.root.rotation.y = Math.atan2(P.along.x, P.along.z) + (this.hdir > 0 ? 0 : Math.PI);
        const s = Math.sin(this.t * 16); n.legs[0].rotation.x = s; n.legs[1].rotation.x = -s; n.arms[0].rotation.z = 2.4 + s * 0.6; n.arms[1].rotation.z = -2.4 - s * 0.6;
        n.tilt.rotation.x = 0.2; n.tilt.position.y = 0.4 + Math.abs(s) * 0.12;
        if (!this.said && G2.carDist(this.pos) < 26) { this.said = 1; say(this, 'NOT THE WIENER! NOT THE WIENER!', 3); }
      };
      a.spheres = function (out) { if (!this.alive) return; out.push([this.pos.x, this.pos.y + 1.4, this.pos.z, 0.6, this]); out.push([this.pos.x, this.pos.y + 0.6, this.pos.z, 0.5, this]); };
      break;
    }
    case 'dumpster': {   // someone handling business behind the dumpster
      const d = makeDumpster(); scene.add(d.root); props.push(d.root); d.root.position.copy(wpos(0, SIDE - 1.2)); d.root.rotation.y = alongYaw + Math.PI / 2;
      const a = mk('civ', Object.assign(lookFor('civ', rng), { cap: 0xe8323c }), wpos(2.0, SIDE - 1.4), P.face);
      const pile = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.2, 8), mat(0x6a3a1a)); pile.position.copy(a.pos).addScaledVector(P.out, -0.35); pile.position.y = CURB_Y + 0.1; pile.visible = false; scene.add(pile); props.push(pile);
      a.state = 'squat';
      a.update = function (dt, G2) {
        if (!this.alive) return this.dead(dt); this.t += dt; const n = this.npc;
        const close = G2.carDist(this.pos) < 16;
        n.sq.position.y = -PIVOT - (close ? 0 : 0.32); n.legs.forEach(l => { l.rotation.x = close ? 0 : -1.3; }); n.arms.forEach((r, i) => { r.rotation.x = close ? -2.6 : -0.6; r.rotation.z = close ? (i ? -0.4 : 0.4) + Math.sin(this.t * 14) * 0.2 : 0; });
        if (close) pile.visible = true;
        if (!this.said && G2.carDist(this.pos) < 22) { this.said = 1; say(this, "OCCUPIED! IT'S OCCUPIED!", 2.6); }
      };
      G.addProp({ spheres(out) { out.push([d.root.position.x, d.root.position.y + 0.9, d.root.position.z, 1.0, this]); }, hit(p) { puff('spark', p, 5); SFX.tink(); }, root: d.root });
      break;
    }
    case 'influencer': {   // livestreaming through all of it
      const a = mk('influencer', lookFor('influencer', rng), wpos(0, ROAD + 3));
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.0, 6), mat(0x1c1a22)); stick.position.set(0, -0.6, 0.3); stick.rotation.x = 1.2; a.npc.arms[1].add(stick);
      const phone = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.02), mat(0x1c1a22)); phone.position.set(0, -0.78, 0.75); a.npc.arms[1].add(phone);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 6, 24), new THREE.MeshBasicMaterial({ color: 0xfff6e0 })); ring.position.set(0, -0.78, 0.78); a.npc.arms[1].add(ring);
      a.update = function (dt, G2) {
        if (!this.alive) return this.dead(dt); this.t += dt; this.aimAtCar(G2.carPos); this.npc.arms[1].rotation.x = -1.9; this.idle(dt);
        if (!this.said && G2.carDist(this.pos) < 32) { this.said = 1; say(this, "Chat! CHAT! Are y'all seeing this?! Smash that like!", 3.4); }
      };
      break;
    }
    case 'cart': {   // two guys fighting over a shopping cart
      const c = makeCart(); scene.add(c.root); props.push(c.root); c.root.position.copy(wpos(0, ROAD + 2.8)); c.root.rotation.y = alongYaw + Math.PI / 2;
      const a = mk('homeless', lookFor('homeless', rng), wpos(-1.4, ROAD + 2.8)), b = mk('homeless', lookFor('homeless', rng), wpos(1.4, ROAD + 2.8));
      a.root.rotation.y = alongYaw; b.root.rotation.y = alongYaw + Math.PI;
      const base = c.root.position.clone();
      [a, b].forEach((g, i) => { g.update = function (dt, G2) {
        if (!this.alive) return this.dead(dt); this.t += dt; const pull = Math.sin(this.t * 3.2) * 0.35;
        if (i === 0) { c.root.position.copy(base).addScaledVector(P.along, pull); }
        this.npc.arms.forEach(r => { r.rotation.x = -1.4; }); this.npc.tilt.rotation.x = (i ? -1 : 1) * pull * 0.4;
        if (i === 0 && !this.said && G2.carDist(this.pos) < 26) { this.said = 1; say(this, "It's MY cart! I found it FIRST!", 2.6); setTimeout(() => say(b, 'You found it in MY alley!', 2.4), 900); }
      }; });
      G.addProp({ spheres(out) { out.push([c.root.position.x, c.root.position.y + 0.9, c.root.position.z, 0.7, this]); }, hit(p) { puff('spark', p, 4); SFX.tink(); }, root: c.root });
      break;
    }
    case 'potty': {   // the door opens at exactly the wrong moment
      const pt = makePotty(); scene.add(pt.root); props.push(pt.root); pt.root.position.copy(wpos(0, SIDE - 1.0)); pt.root.rotation.y = P.face;
      const a = mk('civ', lookFor('civ', rng), wpos(0, SIDE - 1.0)); a.root.visible = false;
      a.update = function (dt, G2) {
        if (!this.alive) return this.dead(dt); this.t += dt;
        const d = G2.carDist(this.pos);
        if (d < 20 && !this.open) { this.open = 1; this.root.visible = true; SFX.door(); }
        if (this.open) {
          pt.hinge.rotation.y = Math.max(pt.hinge.rotation.y - dt * 4, -1.9);
          if (this.open < 2) { this.pos.addScaledVector(P.out, dt * 1.4); this.walk(dt, 0.8); if (this.pos.distanceTo(pt.root.position) > 1.6) this.open = 2; }
          else { this.npc.arms.forEach(r => { r.rotation.x = -0.4; }); this.idle(dt); }
          if (!this.said) { this.said = 1; say(this, '...I shoulda waited.', 2.6); }
        }
      };
      G.addProp({ spheres(out) { out.push([pt.root.position.x, pt.root.position.y + 1.3, pt.root.position.z, 0.85, this]); }, hit(p) { puff('spark', p, 4); SFX.tink(); }, root: pt.root });
      break;
    }
    case 'cop': {   // a cop hiding behind a cardboard cutout of himself
      const cut = makeCutout(); scene.add(cut.root); props.push(cut.root); cut.root.position.copy(wpos(0, ROAD + 2.2)); cut.root.rotation.y = P.face;
      const a = mk('cop', lookFor('cop', rng), wpos(0.1, ROAD + 2.9)); a.state = 'hide';
      let down = false;
      a.update = function (dt, G2) {
        if (!this.alive) return this.dead(dt); this.t += dt; const n = this.npc;
        n.sq.position.y = -PIVOT - (down ? 0 : 0.35 + Math.sin(this.t * 2) * 0.05); n.legs.forEach(l => { l.rotation.x = down ? 0 : -1.1; });
        if (!down) { n.arms.forEach(r => { r.rotation.x = -0.3; }); }
        else { n.arms.forEach((r, i) => { r.rotation.x = -2.9; r.rotation.z = i ? -0.3 : 0.3; }); }
        if (down && cut.pv.rotation.x > -1.5) cut.pv.rotation.x -= dt * 4;
        if (!this.said && G2.carDist(this.pos) < 26 && !down) { this.said = 1; say(cut, 'Nothing to see here. Just a regular officer.', 2.6); }
      };
      a.spheres = function (out) { if (!this.alive) return; out.push([this.pos.x, this.pos.y + (down ? 1.0 : 0.7), this.pos.z, 0.6, this]); };
      cut.pos = cut.root.position; cut.headY = () => 2.6;
      G.addProp({ spheres(out) { if (!down) out.push([cut.root.position.x, cut.root.position.y + 1.2, cut.root.position.z, 0.7, this]); },
        hit(p) { if (down) return; down = true; popText(p, 'CARDBOARD COP', 'zero'); SFX.door(); setTimeout(() => say(a, '...okay this is awkward.', 2.4), 400); }, root: cut.root });
      break;
    }
  }
  ev.props = props;
  return list;
}

/* ================= the rival gang's rides ================= */
class GangCar {
  constructor(ev, G, moving) {
    this.ev = ev; this.moving = moving; this.alive = true; this.hp = 12; this.t = 0;
    // the rival gang's rides: all purple, but each its own: shade, rims, stripes, rag-top or hardtop
    const vr = mulberry(ev.id * 131 + 7);
    this.c = makeCar(pick(vr, [0x6a22c8, 0x8a2be2, 0x4b1a8a, 0x9b3dff, 0x5a1a9a, 0xb070ff]), moving ? pick(vr, [0xff4f9a, 0x4ea6ff, 0x5fe0a5]) : null, vr() < 0.6,
      { convertible: vr() < 0.35, stripe: vr() < 0.5 ? pick(vr, [0xffd23f, 0xfffafe, 0xff4f9a]) : null, len: 0.9 + vr() * 0.2 });
    this.c.car.visible = true;
    this.s = ev.sE; this.v = 0; this.pos = this.c.car.position;
    this.riders = [];
    this.place(G);
    // two of them hanging out the windows on our side
    [0.25, -1.05].forEach((x, k) => {
      const look = lookFor('gang', mulberry(ev.id * 31 + k)); const P = { how: 'car', face: 0, pos: new THREE.Vector3(), out: new THREE.Vector3(), along: new THREE.Vector3(), ground: 0 };
      const a = new Actor(ev, 'gang', look, P); a.state = 'idle'; a.car = this; a.seat = x;
      a.update = function (dt, G2) {
        if (!this.alive) return this.dead(dt);
        if (!this.car.alive) return;
        const c = this.car.c.car; c.updateMatrixWorld(); _a.set(this.seat, 0.18, -1.12).applyMatrix4(c.matrixWorld); this.pos.copy(_a);
        this.aimAtCar(G2.carPos); this.idle(dt);
        this.shootT -= dt; if (this.shootT < 0 && G2.carDist(this.pos) < 45) { this.shootT = 1.2 + Math.random(); this.burst = 3; }
        if (this.burst > 0 && (this.bt = (this.bt || 0) - dt) <= 0) {
          this.burst--; this.bt = 0.11; this.npc.arms[1].rotation.x = -1.5; this.npc.flash.visible = true; setTimeout(() => { this.npc.flash.visible = false; }, 50);
          this.npc.flash.getWorldPosition(_a); _b.copy(G2.carPos).add(_v.set(0, 0.9, 0)); tracer(_a, _b, true); SFX.enemyGun(G2.carDist(this.pos));
        } else if (!this.burst) this.npc.arms[1].rotation.x = lerp(this.npc.arms[1].rotation.x, -1.2, dt * 6);
      };
      a.P.out.set(0, 0, 0); this.riders.push(a);
    });
  }
  place(G) {
    const R = routeAt(this.s, {}); this.pos.set(R.x - R.rx * LANE, 0, R.z - R.rz * LANE); this.c.car.rotation.y = -R.h;   // the other lane: never through the parked cars
    this.R = R;
  }
  update(dt, G) {
    this.t += dt;
    if (!this.alive) { if (this.burnT > 0) { this.burnT -= dt; if (Math.random() < 0.4) puff('smoke', _a.copy(this.pos).add(_v.set(0, 1.4, 0)), 1, 1.5, 1, 1); if (Math.random() < 0.3) puff('fire', _a.copy(this.pos).add(_v.set(0, 1.1, 0)), 1, 1.2, 1, 1); } return; }
    if (this.moving && G.carS > this.ev.sE - 45) { this.v = Math.min(G.speed * 0.62, this.v + dt * 5); this.s += this.v * dt; }
    this.place(G);
    this.c.wheels.forEach(w => { w.spin.rotation.z -= this.v * dt / 0.46; });
    this.c.body.position.y = Math.abs(Math.sin(this.t * 6)) * 0.06;
  }
  spheres(out) { if (!this.alive) return; const c = this.c.car; [2.0, 0, -2.0].forEach(x => { _a.set(x, 0.75, 0).applyMatrix4(c.matrixWorld); out.push([_a.x, _a.y, _a.z, 1.15, this]); }); }
  hit(p, d, G) {
    this.hp--; puff('spark', p, 3); SFX.metal();
    if (this.hp > 0) { G.registerHit(this, false); return; }
    this.alive = false; this.burnT = 6;
    _a.copy(this.pos).add(_v.set(0, 1, 0)); boom(_a, 1.8); SFX.boom();
    this.c.car.rotation.z = 0.12; this.c.body.position.y = 0.2; this.c.paint.color.set(0x2a1a3a);
    G.registerHit(this, true, 250);
    G.explode(_a, 6.5, this);
  }
  remove() { scene.remove(this.c.car); }
}

/* ================= red barrels ================= */
class Barrel {
  constructor(ev, P) { this.ev = ev; this.alive = true; this.b = makeBarrel(); this.b.root.position.copy(P.pos); this.b.root.position.y = 0; scene.add(this.b.root); this.pos = this.b.root.position; }
  update() {}
  spheres(out) { if (this.alive) out.push([this.pos.x, CURB_Y + 0.6, this.pos.z, 0.6, this]); }
  hit(p, d, G) {
    if (!this.alive) return; this.alive = false; this.b.root.visible = false;
    _a.set(this.pos.x, 1.0, this.pos.z); boom(_a, 1.4); SFX.boom();
    G.registerHit(this, true, 200);
    G.explode(_a, 6, this);
  }
  remove() { scene.remove(this.b.root); }
}
/* ================= hidden golden pipes ================= */
class GoldPipe {
  constructor(ev, pos) { this.ev = ev; this.alive = true; this.g = makeGoldPipe(); this.g.root.position.copy(pos); scene.add(this.g.root); this.pos = this.g.root.position; this.t = 0; }
  update(dt) { this.t += dt; this.g.spin.rotation.y += dt * 2; this.g.glow.scale.setScalar(1 + Math.sin(this.t * 4) * 0.15); if (Math.random() < dt * 2) puff('gold', this.pos, 1, 1, 0.4, 0.5); }
  spheres(out) { if (this.alive) out.push([this.pos.x, this.pos.y, this.pos.z, 0.55, this]); }
  hit(p, d, G) { if (!this.alive) return; this.alive = false; this.g.root.visible = false; puff('gold', this.pos, 30, 2, 1, 2); SFX.pickup(); G.registerHit(this, true, 750); }
  remove() { scene.remove(this.g.root); }
}
