/* ================= the round: loot, carts, bodies =================
   Who runs what: every player runs their own body and the cart they're pushing. The host runs the
   loot table (where every item is: on a shelf, loose, in hands, in a cart, banked), loose items in
   flight, free carts, the bots and the bank. Anything a player does to the loot goes to the host as a
   numbered event; the player sees it happen at once and the host's table catches up. */
const ROUND_T = 120, CD_T = 4;
const KINDS = Object.keys(ITEMS), KIX = {}; KINDS.forEach((k, i) => { KIX[k] = i; });
const CH = i => String.fromCharCode(48 + i), UNCH = c => c.charCodeAt(0) - 48;
const ST_SHELF = 0, ST_LOOSE = 1, ST_HELD = 2, ST_CART = 3, ST_GONE = 4;
const CART_CAP = 8, REACH = 1.9, GRAV = -24;
const BANDS = [   // load % → top speed, turn rate, label
  { max: 25, sp: 11.8, turn: 5.0, name: 'Fast', col: '#5fe0a5' },
  { max: 50, sp: 9.6, turn: 3.4, name: 'Sluggish', col: '#ffd23f' },
  { max: 75, sp: 7.8, turn: 2.2, name: 'Hard cornering', col: '#ff9f2a' },
  { max: 100, sp: 6.6, turn: 1.7, name: 'Unstable', col: '#ff6a3a' },
  { max: 150, sp: 5.4, turn: 1.4, name: 'Items falling out!', col: '#ff3a52' },
  { max: 1e9, sp: 3.1, turn: 0.7, name: 'Driving a building', col: '#9b3dff' },
];
const bandFor = load => BANDS.find(b => load <= b.max);

const W = { seed: 1, T: -CD_T, items: [], carts: [], players: [], slots: [], legendSpots: [], bk: [], closed: new Set(), host: false, me: -1, rng: Math.random };
const itemsRoot = new THREE.Group(); scene.add(itemsRoot);
const BANKED_DIM = new THREE.Vector3();

/* ---------- making the round ---------- */
function newItem(id, kind) {
  const it = { id, kind, st: ST_GONE, own: -1, x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, ry: 0, spin: 0, broken: false, dbl: false, fake: false, mesh: null, slot: null, ord: 0, touch: -1, tx: 0, ty: 0, tz: 0, sync: 0, rest: true, moved: 0, glow: null };
  setKind(it, kind); return it;
}
function setKind(it, kind) {
  it.kind = kind; const d = ITEMS[kind];
  if (it.mesh) itemsRoot.remove(it.mesh);
  const legend = !!d.legend;
  it.mesh = new THREE.Mesh(itemGeo(kind), legend && /gold/.test(kind) ? ITEM_GOLD : ITEM_MAT.clone());
  it.mesh.castShadow = d.size >= 1; it.mesh.visible = false; itemsRoot.add(it.mesh);
  it.mesh.scale.setScalar(legend ? (d.size < 2 ? 1.9 : 1.2) : d.size < 0.5 ? 1.8 : d.size < 1.5 ? 1.4 : 1.1);   // a bit bigger than life so you can see what's what
  const dm = itemDims(kind); it.h = dm.h; it.r = dm.r;
  if (legend && !it.glow) {
    it.glow = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.6, 40, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    it.glow.visible = false; scene.add(it.glow);
  }
}
function setupRound(seed, nSeats) {
  W.seed = seed; W.rng = mulberry(seed ^ 0x51ed); W.T = -CD_T; W.closed = new Set(); W.bk = new Array(nSeats).fill(0);
  W.items.forEach(it => { if (it.mesh) itemsRoot.remove(it.mesh); if (it.glow) scene.remove(it.glow); }); W.items = [];
  W.slots = []; STORES.forEach(s => s.slots.forEach(sl => { sl.store = s; sl.id = W.slots.length; W.slots.push(sl); }));
  const rng = mulberry(seed ^ 0x9e3779b9);
  W.slots.forEach(sl => {
    const s = sl.store, choices = s.stock.filter(k => (ITEMS[k].size >= 2) === sl.big);
    const kind = choices.length ? pick(rng, choices) : pick(rng, s.stock);
    const it = newItem(sl.id, kind); it.slot = sl; W.items.push(it);
    if (rng() < 0.72) shelve(it);
  });
  // Apple-ish only ever has its few
  const apple = STORES.find(s => s.id === 'appleish'); let n = 0;
  W.items.filter(it => it.slot.store === apple).forEach(it => { it.st = ST_GONE; if (n < apple.limited) { shelve(it); n++; } });
  // the grand piano lives in Walfart's floor space
  const wf = W.items.filter(it => it.slot.store.id === 'walfart' && it.slot.big);
  if (wf.length) { const it = pick(rng, wf); setKind(it, 'piano'); shelve(it); }
  // two legendaries, held back until their moment
  const lg = shuffleWith(rng, LEGENDS).slice(0, 2);
  lg.forEach((k, i) => { const it = newItem(W.items.length, k); it.legend = i + 1; it.fake = k === 'cards' && rng() < 0.4; W.items.push(it); });
  W.nLegend = 0;
  // carts: one beside every getaway car, plus a few in the corrals
  W.carts.forEach(c => scene.remove(c.root)); W.carts = [];
  for (let i = 0; i < 14; i++) {
    let x, z, h;
    if (i < 10) { const sp = carSpot(i); x = sp.x + 2.4; z = sp.drop[1] - sp.row * 0.4; h = Math.PI / 2; }
    else { const k = i - 10; x = [-30, 30, -30, 30][k]; z = [16, 16, -16, -16][k]; h = 0; }
    W.carts.push(makeShopCart(i, x, z, h));
  }
}
function shelve(it) { const sl = it.slot; it.st = ST_SHELF; it.own = -1; it.broken = false; it.dbl = false; it.x = sl.x; it.y = sl.y; it.z = sl.z; it.vx = it.vy = it.vz = 0; it.ry = (sl.id * 1.7) % 1 - 0.5 + (sl.store.side === 'W' ? Math.PI / 2 : 0); it.spin = 0; it.rest = true; }

/* ---------- the shopping carts ---------- */
const CART_M = new THREE.MeshPhysicalMaterial({ color: 0xd8dde8, metalness: 0.85, roughness: 0.22, clearcoat: 0.6 });
const CART_GEO = (() => {
  const B = new Batch(), bar = (x, y, z, a, b, c) => B.box(x, y, z, a, b, c, 0xd8dde8);
  [[0, 0.5, 0, 1.3, 0.04, 0.86], [0, 1.0, 0.43, 1.36, 0.05, 0.05], [0, 1.0, -0.43, 1.36, 0.05, 0.05], [0.68, 1.0, 0, 0.05, 0.05, 0.9], [-0.68, 1.0, 0, 0.05, 0.05, 0.9],
    [-0.95, 1.12, 0, 0.06, 0.06, 0.9], [-0.82, 1.06, 0.43, 0.3, 0.04, 0.04], [-0.82, 1.06, -0.43, 0.3, 0.04, 0.04], [0, 0.28, 0, 1.1, 0.04, 0.04]].forEach(a => bar(...a));
  for (let x = -0.6; x <= 0.62; x += 0.2) { bar(x, 0.75, 0.43, 0.03, 0.5, 0.03); bar(x, 0.75, -0.43, 0.03, 0.5, 0.03); }
  for (let z = -0.36; z <= 0.37; z += 0.18) { bar(0.68, 0.75, z, 0.03, 0.5, 0.03); bar(-0.68, 0.75, z, 0.03, 0.5, 0.03); }
  [[0.5, 0.36], [0.5, -0.36], [-0.5, 0.36], [-0.5, -0.36]].forEach(([x, z]) => bar(x, 0.22, z, 0.04, 0.3, 0.04));
  return B.mesh(CART_M).geometry;
})();
const HANDLE_M = new THREE.MeshStandardMaterial({ color: 0xff4f9a, roughness: 0.4 });
const WHEEL_GEO = new THREE.CylinderGeometry(0.09, 0.09, 0.06, 12); WHEEL_GEO.rotateX(Math.PI / 2);
function makeShopCart(id, x, z, h) {
  const root = new THREE.Group(), tilt = new THREE.Group(); root.add(tilt);
  const body = new THREE.Mesh(CART_GEO, CART_M); body.castShadow = true; tilt.add(body);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.92), HANDLE_M); handle.position.set(-0.95, 1.12, 0); tilt.add(handle);
  const wheels = [[0.5, 0.36], [0.5, -0.36], [-0.5, 0.36], [-0.5, -0.36]].map(([wx, wz]) => { const w = new THREE.Mesh(WHEEL_GEO, new THREE.MeshStandardMaterial({ color: 0x1c1a22 })); w.position.set(wx, 0.09, wz); tilt.add(w); return w; });
  const tag = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.24, 0.5), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 })); tag.position.set(0.7, 0.85, 0); tilt.add(tag);
  scene.add(root);
  return { id, root, tilt, wheels, tag, x, z, h, v: 0, vx: 0, vz: 0, yr: 0, pusher: -1, last: -1, tipT: 0, over: 0, spillT: 0, wob: 0, wonk: 0, tx: x, tz: z, th: h, items: [], load: 0, com: 0, top: 0, hitCD: {} };
}
// what's in a cart, in the order it went in
function cartItems(c) { return W.items.filter(it => it.st === ST_CART && it.own === c.id).sort((a, b) => a.ord - b.ord); }
function cartLoad(c) { let L = 0; c.items.forEach(it => { L += ITEMS[it.kind].size; }); return L / CART_CAP * 100; }
function refreshCart(c) {
  c.items = cartItems(c); c.load = cartLoad(c);
  let wsum = 0, hsum = 0, top = 0; c.items.forEach(it => { const d = ITEMS[it.kind]; wsum += d.w; hsum += d.w * it.h; if (d.top || d.tall) top += 0.6; });
  c.com = wsum ? hsum / wsum : 0; c.top = top;
  // stack the loot: small things nest in the basket, big things ride on top and stick out
  let y = 0.52, k = 0;
  c.items.forEach(it => {
    const d = ITEMS[it.kind];
    if (d.tall) { it.lx = 0.55; it.ly = 0.9; it.lz = 0; it.lr = [Math.PI / 2, 0, Math.PI / 2]; return; }   // a mattress stood up at the front: you can't see past it
    if (d.top) { it.lx = 0.1; it.ly = y; it.lz = 0; it.lr = [0, Math.PI / 2, 0]; y += 0.4; return; }
    const j = k++, a = j * 2.4;
    it.lx = Math.cos(a) * 0.28 * (d.size < 1 ? 1 : 0.3); it.lz = Math.sin(a) * 0.18 * (d.size < 1 ? 1 : 0.3);
    it.ly = y; it.lr = [0, a, 0];
    y += it.h * (d.size < 1 ? 0.35 : 0.8);
  });
  const tag = c.tag; const p = c.pusher >= 0 ? W.players[c.pusher] : c.last >= 0 ? W.players[c.last] : null;
  tag.material.color.set(p ? p.def.css : '#ffffff');
}
function cartWorld(c, lx, ly, lz, out) {
  const ch = Math.cos(c.h), sh = Math.sin(c.h);
  return out.set(c.x + lx * ch + lz * sh, ly, c.z - lx * sh + lz * ch);
}

/* ---------- collision ---------- */
// push a circle out of every box (ignoring boxes it can jump over when it's high enough)
function collideCircle(o, r, y = 0) {
  let hit = null;
  for (const b of BOXES) {
    if (b.off || y > b.h - 0.1) continue;
    const cx = clamp(o.x, b.x0, b.x1), cz = clamp(o.z, b.z0, b.z1), dx = o.x - cx, dz = o.z - cz, d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (r - d) / d; o.x += dx * k; o.z += dz * k; hit = { b, nx: dx / d, nz: dz / d }; }
    else {   // centre inside the box: out the nearest side
      const l = o.x - b.x0, rr = b.x1 - o.x, t = o.z - b.z0, bb = b.z1 - o.z, m = Math.min(l, rr, t, bb);
      if (m === l) { o.x = b.x0 - r; hit = { b, nx: -1, nz: 0 }; } else if (m === rr) { o.x = b.x1 + r; hit = { b, nx: 1, nz: 0 }; }
      else if (m === t) { o.z = b.z0 - r; hit = { b, nx: 0, nz: -1 }; } else { o.z = b.z1 + r; hit = { b, nx: 0, nz: 1 }; }
    }
  }
  // the world's edge
  o.x = clamp(o.x, -60, 120); o.z = clamp(o.z, -60, 60);
  return hit;
}
function inBox(x, z, b) { return x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1; }
function regionOf(x, z) { const s = storeAt(x, z); return s ? s.id : 'lot'; }

/* ---------- the event list: everything a player does to the loot ----------
   act(p, type, ...args): bots and the host do it now; everyone else queues it for the host and
   shows it straight away. */
const OUT = { seq: 0, list: [], ack: 0 };
const LASTSEQ = {};
function act(p, ev) {
  if (W.host) { applyEvent(p.slot, ev); return; }
  if (p.slot !== W.me) return;
  OUT.list.push([++OUT.seq, ...ev]);
  predict(p.slot, ev);
}
// what we expect the host to do with our own events, so we see it without waiting
function predict(slot, ev) {
  const [t, a] = ev, it = W.items[a], p = W.players[slot];
  if (p) { if (t === 'grab') p.hold = a; else if ((t === 'load' || t === 'bank' || t === 'drop') && p.hold === a) p.hold = -1; else if (t === 'cgrab') p.cart = a; }
  if (t === 'grab' && it) { it.st = ST_HELD; it.own = slot; }
  else if (t === 'drop' && it) { it.st = ST_LOOSE; it.own = -1; [, , it.x, it.y, it.z, it.vx, it.vy, it.vz] = ev; it.rest = false; }
  else if (t === 'load' && it) { it.st = ST_CART; it.own = ev[2]; it.ord = ++W.ordN; refreshCart(W.carts[ev[2]]); }
  else if (t === 'bank' && it) { it.st = ST_GONE; it.own = -1; }
  else if (t === 'cgrab') { const c = W.carts[a]; if (c) { c.pusher = slot; c.last = slot; } }
  else if (t === 'cfree') { const c = W.carts[a]; if (c && c.pusher === slot) c.pusher = -1; }
  else if (t === 'spill') { (ev[2] || []).forEach(id => { const q = W.items[id]; if (q && q.st === ST_CART) { q.st = ST_LOOSE; q.own = -1; } }); }
  else if (t === 'glass') breakWindow(a);
}
W.ordN = 0;
// the host's side of every event
const STATS = [];   // per seat: what the awards are made of
function newStats() { return { banked: 0, n: 0, cheap: 0, broke: 0, damage: 0, knock: 0, narc: 0, ground: 0, wal: 0, air: 0, pile: 0, pileRun: [], best: 0 }; }
const HITS = [];    // host → everyone: knockdowns to apply
let hitSeq = 0;
function applyEvent(slot, ev) {
  const [t, a] = ev, it = W.items[a], p = W.players[slot], S = STATS[slot];
  if (!p) return;
  switch (t) {
    case 'grab': {
      if (!it || it.st === ST_GONE) return;
      if (it.st === ST_HELD && it.own !== slot) {   // wrestling it off somebody: heavier things are harder to yank
        const q = W.players[it.own]; if (!q) return;
        if (W.rng() > clamp(0.62 - ITEMS[it.kind].w * 0.05, 0.15, 0.6)) { hostHit(slot, it.own, 0, 0, 0, 'tug'); return; }
        q.hold = -1;
      }
      if (it.st === ST_CART) { const c = W.carts[it.own]; if (c && c.pusher >= 0 && c.pusher !== slot && c.load <= 100) return; S && S.knock++; }
      if (it.st === ST_LOOSE && S) S.ground++;
      if (it.st === ST_SHELF && fiveFingerStore() === it.slot.store.id) it.dbl = true;
      const was = it.st === ST_CART ? W.carts[it.own] : null;
      it.st = ST_HELD; it.own = slot; it.touch = slot; p.hold = a;
      if (was) refreshCart(was);
      break;
    }
    case 'drop': {
      if (!it || it.st !== ST_HELD || it.own !== slot) return;
      [, , it.x, it.y, it.z, it.vx, it.vy, it.vz] = ev; it.st = ST_LOOSE; it.own = -1; it.rest = false; it.spin = (W.rng() - 0.5) * 8; it.touch = slot; it.thrown = Math.hypot(it.vx, it.vz) > 5 ? slot : -1;
      if (p.hold === a) p.hold = -1;
      break;
    }
    case 'load': {
      const c = W.carts[ev[2]]; if (!it || !c || it.st !== ST_HELD || it.own !== slot) return;
      it.st = ST_CART; it.own = c.id; it.ord = ++W.ordN; if (p.hold === a) p.hold = -1; refreshCart(c);
      break;
    }
    case 'bank': {
      if (!it || it.st === ST_GONE) return;
      if (it.st === ST_HELD && it.own !== slot) return;
      const c = it.st === ST_CART ? W.carts[it.own] : null;
      if (it.st === ST_CART && !(c && (c.pusher === slot || c.last === slot))) return;
      const v = itemValue(it);
      it.st = ST_GONE; it.own = -1; if (p.hold === a) p.hold = -1;
      W.bk[slot] += v;
      if (S) { S.banked += v; S.n++; if (ITEMS[it.kind].v < 10) S.cheap++; if (v > S.best) S.best = v; }
      HITS.push([++hitSeq, 'bank', slot, a, v, it.kind, it.fake ? 1 : 0]);
      if (c) refreshCart(c);
      break;
    }
    case 'cgrab': {
      const c = W.carts[a]; if (!c) return;
      if (c.pusher >= 0 && c.pusher !== slot) { const q = W.players[c.pusher]; if (q && !q.knock) return; }
      if (c.last >= 0 && c.last !== slot && c.items.length && S) S.narc++;
      if (p.cart >= 0 && p.cart !== a) { const o = W.carts[p.cart]; if (o && o.pusher === slot) o.pusher = -1; }
      c.pusher = slot; c.last = slot; p.cart = a; refreshCart(c);
      break;
    }
    case 'cfree': { const c = W.carts[a]; if (c && c.pusher === slot) { c.pusher = -1; [, , c.x, c.z, c.h] = ev; c.v = 0; } if (p.cart === a) p.cart = -1; break; }
    case 'spill': {   // a cart tipped, was rammed, or is overloaded
      const c = W.carts[a]; if (!c) return;
      spillItems(c, ev[2] || [], ev[3] || 3, ev[4] != null ? ev[4] : slot);
      break;
    }
    case 'hit': hostHit(slot, a, ev[2], ev[3], ev[4], ev[5]); break;
    case 'bump': {   // our cart shoved a free cart
      const c = W.carts[a]; if (!c || c.pusher >= 0) return;
      c.vx += ev[2]; c.vz += ev[3];
      const n = Math.min(c.items.length, ev[4] | 0); if (n) { spillItems(c, c.items.slice(-n).map(q => q.id), 4, slot); if (S) S.knock += n; }
      break;
    }
    case 'glass': if (breakWindow(a) && S) S.damage += 500; break;
    case 'help': if (it && it.st === ST_HELD && it.own !== slot && ITEMS[it.kind].two) it.helper = slot; break;
    case 'unhelp': if (it && it.helper === slot) it.helper = -1; break;
  }
}
function itemValue(it) {
  const d = ITEMS[it.kind]; let v = d.v;
  if (d.random) v = Math.round([5, 8, 12, 20, 35, 60, 150, 400, 1200, 5000][Math.floor(mulberry(W.seed + it.id * 7919)() * 10)]);
  if (it.fake) v = 25;
  if (it.broken) v = Math.round(v * 0.25);
  if (it.dbl) v *= 2;
  return v;
}
function spillItems(c, ids, pow, by) {
  ids.forEach((id, k) => {
    const it = W.items[id]; if (!it || it.st !== ST_CART || it.own !== c.id) return;
    const a = W.rng() * Math.PI * 2, sp = pow * (0.5 + W.rng());
    cartWorld(c, it.lx || 0, (it.ly || 0.6) + 0.3, it.lz || 0, _v);
    it.st = ST_LOOSE; it.own = -1; it.x = _v.x; it.y = _v.y; it.z = _v.z;
    it.vx = Math.cos(a) * sp + c.vx * 0.6; it.vz = Math.sin(a) * sp + c.vz * 0.6; it.vy = 3 + W.rng() * 4; it.spin = (W.rng() - 0.5) * 10; it.rest = false; it.touch = by;
  });
  refreshCart(c);
}
// the host decides a knockdown and tells everyone; bots take theirs straight away
function hostHit(from, target, dx, dz, pow, why) {
  const q = W.players[target]; if (!q) return;
  let spilled = 0;
  if (q.cart >= 0) { const c = W.carts[q.cart]; if (c && c.pusher === target && why !== 'tug' && why !== 'cop') { const n = Math.ceil(c.items.length * 0.5); spilled = n; spillItems(c, c.items.slice(-n).map(it => it.id), 4, from); } }
  if (from >= 0 && from !== target && STATS[from]) {
    const S = STATS[from]; S.knock += spilled;
    const now = W.T; S.pileRun = S.pileRun.filter(t => now - t < 2.5); S.pileRun.push(now); S.pile = Math.max(S.pile, S.pileRun.length);
  }
  HITS.push([++hitSeq, 'hit', target, Math.round(dx * 100), Math.round(dz * 100), Math.round(pow * 100), from, spilled, why || '']);
  if (HITS.length > 40) HITS.splice(0, HITS.length - 40);
  if (q.bot) knockBody(q, dx, dz, pow, why);
}
function breakWindow(id) {
  const w = DISTRICT.windows[id]; if (!w || w.broken) return false;
  w.broken = true; w.box.off = true; w.mesh.visible = false; glassBurst(w.x, w.z); SFX.glass(w.x, w.z); return true;
}

/* ---------- bodies ---------- */
function newPlayer(slot, name, kind, peer, sid, skill) {
  const def = PLAYER_DEFS[slot % PLAYER_DEFS.length];
  const ch = makeChar(def); ch.root.visible = true;
  const sp = carSpot(slot);
  return { slot, name, def, bot: kind === 'bot', peer, sid, skill: skill || 1, ch, x: sp.x - 2.2, z: sp.drop[1], y: 0, vx: 0, vz: 0, vy: 0, face: sp.row > 0 ? Math.PI : 0, hold: -1, cart: -1, knock: 0, kspin: 0, dive: 0, freeze: 0, air: 0, ground: true, sprint: false, walk: 0, tx: 0, tz: 0, ty: 0, tface: 0, got: 0, inp: { x: 0, z: 0, sprint: false }, ai: null, helpOf: -1, slip: 0 };
}
function carrySpeed(p) {
  if (p.hold < 0) return 1;
  const it = W.items[p.hold]; if (!it) return 1;
  const d = ITEMS[it.kind]; let w = d.w; if (d.two && it.helper >= 0) w /= 2.4;
  return clamp(1 - w * 0.09, 0.22, 1);
}
// knocked flat: no health, just time lost and loot dropped
function knockBody(p, dx, dz, pow, why) {
  if (why === 'cop') { p.freeze = 1.4; dropHeld(p, 0, 0, 1); return; }
  if (why === 'tug') { p.freeze = 0.45; return; }
  const n = Math.hypot(dx, dz) || 1;
  p.knock = 1.5 + Math.min(pow, 14) * 0.04; p.kspin = (Math.random() < 0.5 ? -1 : 1) * (6 + pow);
  p.vx = dx / n * pow; p.vz = dz / n * pow; p.vy = 4 + pow * 0.45; p.ground = false; p.y = Math.max(p.y, 0.05);
  dropHeld(p, p.vx * 0.6, p.vz * 0.6, 1);
  if (p.cart >= 0) releaseCart(p);
  if (p.helpOf >= 0) { act(p, ['unhelp', p.helpOf]); p.helpOf = -1; }
  bubbleFor(p, KNOCK_LINES());
  SFX.oof(p.x, p.z);
}
function dropHeld(p, vx, vz, vy) {
  if (p.hold < 0) return;
  const it = W.items[p.hold]; p.hold = -1;
  if (!it || it.st !== ST_HELD || it.own !== p.slot) return;
  const hx = p.x + Math.sin(p.face) * 0.6, hz = p.z + Math.cos(p.face) * 0.6;
  act(p, ['drop', it.id, r2(hx), r2(p.y + 1.4), r2(hz), r2(vx), r2(vy), r2(vz)]);
}
const r2 = v => Math.round(v * 100) / 100;
function releaseCart(p) {
  const c = W.carts[p.cart]; p.cart = -1;
  if (c && c.pusher === p.slot) { c.pusher = -1; act(p, ['cfree', c.id, r2(c.x), r2(c.z), r2(c.h)]); }
}

/* ---------- one step of a body that we run (ourselves, or a bot on the host) ---------- */
const _d = new THREE.Vector3();
function stepBody(p, dt) {
  const inp = p.inp;
  if (p.freeze > 0) p.freeze -= dt;
  const soap = onSoap(p.x, p.z), foam = onFoam(p.x, p.z);
  if (p.knock > 0) {
    p.knock -= dt;
    p.vy += GRAV * dt; p.y += p.vy * dt;
    if (p.y <= 0) { p.y = 0; if (p.vy < -3) { p.vy = -p.vy * 0.3; } else p.vy = 0; const f = Math.pow(0.08, dt); p.vx *= f; p.vz *= f; }
    else if (p.slot === W.me || p.bot) p.air += dt;
    p.x += p.vx * dt; p.z += p.vz * dt;
    const h = collideCircle(p, 0.42, p.y);
    if (h && h.b.tag === 'glass' && Math.hypot(p.vx, p.vz) > 5 && h.b.win) { act(p, ['glass', h.b.win.id]); }
    if (h) { const vn = p.vx * h.nx + p.vz * h.nz; if (vn < 0) { p.vx -= vn * 1.6 * h.nx; p.vz -= vn * 1.6 * h.nz; } }
    if (p.knock <= 0) { p.knock = 0; p.vx = p.vz = 0; }
    return;
  }
  let ix = inp.x, iz = inp.z; const im = Math.hypot(ix, iz);
  if (p.freeze > 0) { ix = iz = 0; }
  if (p.cart >= 0) { stepPushing(p, dt, ix, iz, soap); return; }
  let base = (inp.sprint ? 10.6 : 7.5) * carrySpeed(p) * (foam ? 0.5 : 1);
  if (p.helpOf >= 0) {   // helping carry something huge: stick to the far end of it
    const it = W.items[p.helpOf];
    if (!it || it.st !== ST_HELD || it.own === p.slot) { p.helpOf = -1; }
    else { const q = W.players[it.own]; if (q) { const tx = q.x + Math.sin(q.face) * 2.2, tz = q.z + Math.cos(q.face) * 2.2; p.x = lerp(p.x, tx, 1 - Math.pow(0.001, dt)); p.z = lerp(p.z, tz, 1 - Math.pow(0.001, dt)); p.face = q.face + Math.PI; p.walk += dt * 6; } return; }
  }
  if (p.dive > 0) {
    p.dive -= dt;
    p.vy += GRAV * dt; p.y += p.vy * dt; if (p.y <= 0) { p.y = 0; p.vy = 0; const f = Math.pow(0.2, dt); p.vx *= f; p.vz *= f; }
  } else {
    const grip = soap ? 1.2 : 14;
    const tvx = im > 0.05 ? ix * base : 0, tvz = im > 0.05 ? iz * base : 0;
    p.vx += (tvx - p.vx) * Math.min(1, grip * dt); p.vz += (tvz - p.vz) * Math.min(1, grip * dt);
    if (im > 0.05) { const want = Math.atan2(ix, iz); p.face += angDiff(want, p.face) * Math.min(1, 14 * dt); }
    p.vy += GRAV * dt; p.y += p.vy * dt;
    if (p.y <= 0) { if (!p.ground && p.vy < -6) puffAt(p.x, p.z, 0.5); p.y = 0; p.vy = 0; p.ground = true; } else { p.ground = false; if (p.slot === W.me || p.bot) p.air += dt; }
  }
  p.x += p.vx * dt; p.z += p.vz * dt;
  collideCircle(p, 0.42, p.y);
  p.walk += Math.hypot(p.vx, p.vz) * dt * 1.6;
}
function angDiff(a, b) { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }
function jump(p) { if (p.knock > 0 || p.freeze > 0 || p.cart >= 0 || !p.ground || p.dive > 0) return; p.vy = 8.6; p.ground = false; SFX.jump(p.x, p.z); }
function dive(p) {
  if (p.knock > 0 || p.freeze > 0 || p.dive > 0 || p.cart >= 0) return;
  p.dive = 0.75; p.vx = Math.sin(p.face) * 13; p.vz = Math.cos(p.face) * 13; p.vy = 4; p.ground = false; SFX.dive(p.x, p.z);
}

/* ---------- pushing a cart ---------- */
function stepPushing(p, dt, ix, iz, soap) {
  const c = W.carts[p.cart];
  if (!c || c.pusher !== p.slot) { p.cart = -1; return; }
  if (c.tipT > 0) {   // tipped over: it rights itself, you stand there looking at the mess
    c.tipT -= dt; c.v *= Math.pow(0.02, dt); p.vx = p.vz = 0;
    if (c.tipT <= 0) c.tipT = 0;
    return;
  }
  const B = bandFor(c.load), loadF = c.load / 100, im = Math.hypot(ix, iz);
  const wonky = (c.wonk > 0 || wonkyEvent()) ? 1 : 0;
  // steer: the cart's heading swings toward the stick, as fast as its load allows
  let yr = 0, dAng = 0;
  if (im > 0.1) {
    const want = Math.atan2(-iz, ix);   // heading h: forward is (cos h, -sin h)
    dAng = angDiff(want, c.h);
    yr = clamp(dAng * 6, -B.turn, B.turn) * (Math.abs(c.v) < 1.5 ? 1.6 : 1);   // standing still you can swing it round quicker
  }
  const moving = Math.min(1, Math.abs(c.v) / 3);
  if (c.load > 75) { c.wob += dt * (2 + loadF * 3); yr += Math.sin(c.wob * 2.3) * (loadF - 0.75) * 1.4 * moving; }
  if (wonky) { c.wob += dt; yr += (0.9 + Math.sin(c.wob * 5) * 1.2) * moving; }
  c.h += yr * dt;
  const sp = (p.inp.sprint ? 1.08 : 1) * B.sp * (onFoam(c.x, c.z) ? 0.5 : 1) * (wonky ? 0.85 : 1);
  const target = im > 0.1 ? sp * Math.min(1, im) * clamp(Math.cos(dAng), 0, 1) : 0;
  c.v += clamp(target - c.v, -16 * dt, (12 / (1 + loadF)) * dt);
  // velocity follows heading, unless the floor's soapy
  const fx = Math.cos(c.h), fz = -Math.sin(c.h), grip = soap ? 0.9 : 12;
  c.vx += (fx * c.v - c.vx) * Math.min(1, grip * dt); c.vz += (fz * c.v - c.vz) * Math.min(1, grip * dt);
  const ox = c.x, oz = c.z;
  c.x += c.vx * dt; c.z += c.vz * dt;
  const h = collideCircle(c, 0.8, 0);
  if (h) {
    const sp2 = Math.hypot(c.vx, c.vz);
    if (h.b.tag === 'glass' && sp2 > 6 && h.b.win) act(p, ['glass', h.b.win.id]);
    else if (sp2 > 6) { cartCrash(p, c, sp2); }
    c.v *= 0.4; c.vx = (c.x - ox) / dt; c.vz = (c.z - oz) / dt;
  }
  // tipping: whip it round a corner fast with a heavy, tall load and over it goes
  const lat = Math.abs(c.v * yr), thr = 28 / (1 + loadF * 1.6 + c.top + c.com * 0.3) * (c.load < 25 ? 2 : 1);
  c.dbgLat = Math.max(c.dbgLat * 0.9 || 0, lat); c.dbgThr = thr;
  c.over = lat > thr && c.items.length ? c.over + dt : Math.max(0, c.over - dt * 2);
  if (c.over > 0.12) tipCart(p, c, Math.sign(yr));
  // overloaded: things fall off the top now and then
  if (c.load > 100 && c.items.length) {
    c.spillT -= dt * (1 + (c.load - 100) / 50) * (0.3 + Math.abs(c.v) / 5);
    if (c.spillT <= 0) { c.spillT = 1.4; act(p, ['spill', c.id, [c.items[c.items.length - 1].id], 2]); }
  }
  // the pusher walks behind the handle
  p.x = c.x - Math.cos(c.h) * 1.25; p.z = c.z + Math.sin(c.h) * 1.25; p.face = Math.atan2(Math.cos(c.h), -Math.sin(c.h));
  p.vx = c.vx; p.vz = c.vz; p.walk += Math.abs(c.v) * dt * 1.6; p.y = 0;
  collideCircle(p, 0.36, 0);
}
function tipCart(p, c, side) {
  c.tipT = 1.6; c.tipSide = side || 1; c.over = 0; c.v *= 0.3;
  if (c.items.length) act(p, ['spill', c.id, c.items.map(it => it.id), 4.5]);
  bubbleFor(p, TIP_LINES()); SFX.crash(c.x, c.z);
}
function cartCrash(p, c, sp) {
  c.crashCD = c.crashCD || 0; if (W.T - c.crashCD < 0.6) return; c.crashCD = W.T;
  SFX.crash(c.x, c.z);
  const n = Math.min(c.items.length, Math.floor((sp - 5) / 2));
  if (n > 0) act(p, ['spill', c.id, c.items.slice(-n).map(it => it.id), 3]);
}

/* ---------- loose loot in flight (the host's; everyone else runs it too and gets corrected) ---------- */
function stepLoose(it, dt, authoritative) {
  if (it.rest) return;
  const d = ITEMS[it.kind];
  it.vy += GRAV * dt;
  it.x += it.vx * dt; it.y += it.vy * dt; it.z += it.vz * dt; it.ry += it.spin * dt;
  if (d.bird && authoritative && W.T > 0) {   // the parrot does what the parrot wants
    it.vy = Math.max(it.vy, Math.sin(W.T * 3 + it.id) * 3 + 1.2); if (it.y > 4) it.vy = -1;
    if (W.rng() < dt * 0.8) { it.vx = (W.rng() - 0.5) * 8; it.vz = (W.rng() - 0.5) * 8; }
  }
  const h = collideCircle(it, Math.min(0.5, it.r * 0.6 + 0.1), it.y);
  if (h) {
    const vn = it.vx * h.nx + it.vz * h.nz; if (vn < 0) { it.vx -= vn * 1.5 * h.nx; it.vz -= vn * 1.5 * h.nz; }
    if (authoritative && h.b.tag === 'glass' && h.b.win && Math.hypot(it.vx, it.vz) > 6 && d.w >= 0.5) { if (breakWindow(h.b.win.id) && it.touch >= 0 && STATS[it.touch]) STATS[it.touch].damage += 500; HITS.push([++hitSeq, 'glass', h.b.win.id]); }
  }
  // land on shelves too
  let floor = 0;
  for (const b of BOXES) if (b.tag === 'shelf' && !b.off && inBox(it.x, it.z, b) && it.y >= b.h - 0.3) floor = Math.max(floor, b.h);
  if (it.y <= floor) {
    const impact = -it.vy;
    it.y = floor;
    if (authoritative && d.frag && !it.broken && impact > 7) { it.broken = true; if (it.touch >= 0 && STATS[it.touch]) { STATS[it.touch].broke++; STATS[it.touch].damage += ITEMS[it.kind].v; } HITS.push([++hitSeq, 'broke', it.id]); }
    const bounce = d.bouncy ? 0.85 : 0.25;
    if (impact > 2.5) { it.vy = impact * bounce; const f = d.bouncy ? 0.9 : 0.5; it.vx *= f; it.vz *= f; it.spin *= 0.5; }
    else { it.vy = 0; const f = Math.pow(0.02, dt); it.vx *= f; it.vz *= f; it.spin *= f; if (Math.hypot(it.vx, it.vz) < 0.15 && !d.bird) { it.rest = true; it.vx = it.vz = 0; } }
  }
  if (it.y < -5) { it.y = 0; it.rest = true; }
}

/* ---------- where things are drawn ---------- */
const _e = new THREE.Euler();
function placeItems(dt) {
  for (const it of W.items) {
    const m = it.mesh, vis = it.st !== ST_GONE;
    m.visible = vis; if (it.glow) it.glow.visible = vis && it.st !== ST_HELD && it.st !== ST_CART && !it.legendHide;
    if (!vis) continue;
    const d = ITEMS[it.kind];
    if (it.st === ST_SHELF || it.st === ST_LOOSE) {
      m.position.set(it.x, it.y, it.z); m.rotation.set(0, it.ry, it.rest ? 0 : it.ry * 0.7);
      if (it.st === ST_LOOSE && it.rest && d.size >= 1 && !d.tall) m.rotation.z = (it.id % 3 === 0) ? Math.PI / 2 * 0.98 : 0;
    } else if (it.st === ST_HELD) {
      const p = W.players[it.own]; if (!p) { m.visible = false; continue; }
      const big = d.size >= 2.5;
      const f = big ? 1.1 + it.r * 0.5 : 0.45, up = big ? 0.55 : (d.size < 1 ? 1.25 : 1.0);
      m.position.set(p.x + Math.sin(p.face) * f, p.y + up + (p.knock ? 0 : Math.sin(p.walk * 2) * 0.03), p.z + Math.cos(p.face) * f);
      m.rotation.set(0, p.face + (big ? Math.PI / 2 : 0), 0);
    } else if (it.st === ST_CART) {
      const c = W.carts[it.own]; if (!c) { m.visible = false; continue; }
      const lx = it.lx || 0, ly = it.ly || 0.6, lz = it.lz || 0;
      if (c.tipT > 0) { cartWorld(c, lx * 0.5, 0.3, lz + c.tipSide * 0.4, _v); } else cartWorld(c, lx, ly, lz, _v);
      m.position.copy(_v);
      const r = it.lr || [0, 0, 0]; m.rotation.set(r[0], c.h + r[1], r[2]);
    }
    // glowing in the dark when the power's out; gold shimmer when it's worth double
    const mt = m.material; if (mt !== ITEM_GOLD) mt.emissiveIntensity = (DARK.k * 0.55) + (it.dbl ? 0.35 : 0) + (it.broken ? 0 : 0);
    if (mt !== ITEM_GOLD && it.broken) mt.color.setRGB(0.55, 0.5, 0.5); else if (mt !== ITEM_GOLD) mt.color.setRGB(1, 1, 1);
    if (it.glow) { it.glow.position.set(m.position.x, 20, m.position.z); it.glow.material.opacity = 0.16 + Math.sin(W.T * 4) * 0.06 + (d.beacon ? 0.2 : 0); }
    if (d.beacon && it.st !== ST_GONE && it.glow) it.glow.visible = true;
  }
}
function placeCarts(dt) {
  for (const c of W.carts) {
    c.root.position.set(c.x, 0, c.z); c.root.rotation.y = c.h;
    const tipA = c.tipT > 0 ? Math.min(1, (1.6 - c.tipT) * 8) * (Math.PI / 2 - 0.15) : 0;
    c.tilt.rotation.x = lerp(c.tilt.rotation.x, tipA * (c.tipSide || 1), 0.4);
    c.tilt.rotation.z = c.load > 75 && c.pusher >= 0 ? Math.sin(c.wob * 2.3) * Math.min(0.12, (c.load - 75) / 400) : 0;
    const roll = (Math.abs(c.v) || Math.hypot(c.vx, c.vz)) * dt * 10;
    c.wheels.forEach(w => { w.rotation.z -= roll; });
  }
}
