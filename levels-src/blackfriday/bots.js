/* ================= the bots (the host runs them) =================
   Same loop a person runs: park the cart by a store, run in, grab, run out, toss it in the cart, and
   when the cart's full enough (or time's short) push it to the getaway car and bank it. Some of them
   ram people on the way. */
// a store's own coordinates: u along the front, d in from the front
function toLocal(s, x, z) { return s.side === 'W' ? { u: z, d: s.x1 - x } : s.side === 'N' ? { u: x, d: z - s.z0 } : { u: x, d: s.z1 - z }; }
function toWorld(s, u, d) { return s.side === 'W' ? [s.x1 - d, u] : s.side === 'N' ? [u, s.z0 + d] : [u, s.z1 - d]; }
function storeSpan(s) { return s.side === 'W' ? [s.z0, s.z1] : [s.x0, s.x1]; }
const zoneOf = d => d < 4.4 ? 0 : d < 9.0 ? 1 : 2;
const ZONE_D = [2.6, 7.3, 11.6];
// waypoints from (x, z) to (tx, tz), through doors and round shelf ends
function navPath(x, z, tx, tz) {
  const pts = [], a = storeAt(x, z), b = storeAt(tx, tz);
  const inner = (s, fx, fz, gx, gz) => {   // inside one store, between zones
    const A = toLocal(s, fx, fz), Bq = toLocal(s, gx, gz), za = zoneOf(A.d), zb = zoneOf(Bq.d);
    if (za === zb) return;
    const [u0, u1] = storeSpan(s), gu = Math.abs(A.u - (u0 + 1.3)) + Math.abs(Bq.u - (u0 + 1.3)) < Math.abs(A.u - (u1 - 1.3)) + Math.abs(Bq.u - (u1 - 1.3)) ? u0 + 1.3 : u1 - 1.3;
    pts.push(toWorld(s, gu, ZONE_D[za])); pts.push(toWorld(s, gu, ZONE_D[zb]));
  };
  if (a && a !== b) { inner(a, x, z, ...a.inside); pts.push(a.inside, a.door); x = a.door[0]; z = a.door[1]; }
  if (b && a !== b) {
    // across the lot to the door (round the car rows through a gap)
    lotLeg(pts, x, z, b.door[0], b.door[1]);
    pts.push(b.door, b.inside); inner(b, b.inside[0], b.inside[1], tx, tz);
  } else if (a && a === b) inner(a, x, z, tx, tz);
  else lotLeg(pts, x, z, tx, tz);
  pts.push([tx, tz]);
  return pts;
}
function lotLeg(pts, x, z, tx, tz) {
  if (Math.abs(z) < 3.4 && Math.abs(tz) < 3.4) return;
  if ((z > 0) !== (tz > 0) || (Math.abs(z) < 10.5 && Math.abs(tz) < 10.5 && Math.abs(x - tx) > 6)) {
    const gaps = [-25, -15, -5, 5, 15, 25], mid = (x + tx) / 2, gx = gaps.reduce((b, g) => Math.abs(g - mid) < Math.abs(b - mid) ? g : b, gaps[0]);
    if (Math.abs(z) > 3.4) pts.push([gx, Math.sign(z) * 11.5]);
    pts.push([gx, 0]);
    if (Math.abs(tz) > 3.4) pts.push([gx, Math.sign(tz) * 11.5]);
  }
}
const BOT_SKILL = [{ fill: 35, ram: 0.1, think: 0.8 }, { fill: 45, ram: 0.25, think: 0.5 }, { fill: 55, ram: 0.45, think: 0.35 }, { fill: 65, ram: 0.7, think: 0.2 }];
function botThink(p, dt) {
  const A = p.ai || (p.ai = { st: 'cart', path: null, pi: 0, goal: null, tgt: -1, cartAt: null, stuck: 0, lx: p.x, lz: p.z, side: 0, sideT: 0, think: 0, bankT: 0, ramT: 0 });
  const K = BOT_SKILL[clamp(p.skill | 0, 0, 3)];
  p.inp.x = p.inp.z = 0; p.inp.sprint = false;
  if (p.knock > 0 || p.freeze > 0 || W.T < 0) return;
  const left = ROUND_T - W.T;
  const myCart = p.cart >= 0 ? W.carts[p.cart] : W.carts.find(c => c.last === p.slot && c.pusher < 0) || W.carts[p.slot];
  const sp = carSpot(p.slot);
  A.think -= dt;
  // stuck? sidestep for a moment
  const moved = Math.hypot(p.x - A.lx, p.z - A.lz); A.lx = p.x; A.lz = p.z;
  if (A.wantMove && moved < dt * 0.8) A.stuck += dt; else A.stuck = Math.max(0, A.stuck - dt * 2);
  if (A.stuck > 0.5) { A.stuck = 0; A.sideT = 0.7; A.side = Math.random() < 0.5 ? -1 : 1; A.path = null; A.stucks = (A.stucks || 0) + 1; if (p.cart >= 0 && A.stucks > 4) { A.stucks = 0; releaseCart(p); } } else if (moved > dt * 2) A.stucks = Math.max(0, (A.stucks || 0) - dt);
  A.wantMove = false;
  const go = (tx, tz, sprint) => {
    const cc = p.cart >= 0 ? W.carts[p.cart] : null, ox = cc ? cc.x : p.x, oz = cc ? cc.z : p.z;
    if (!A.path || A.goal == null || Math.hypot(A.goal[0] - tx, A.goal[1] - tz) > 1.5) { A.path = navPath(ox, oz, tx, tz); A.pi = 0; A.goal = [tx, tz]; }
    while (A.pi < A.path.length - 1 && Math.hypot(A.path[A.pi][0] - ox, A.path[A.pi][1] - oz) < (cc ? 2.0 : 0.9)) A.pi++;
    const [wx, wz] = A.path[A.pi]; let dx = wx - ox, dz = wz - oz; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
    if (A.sideT > 0) { A.sideT -= dt; const ox = dx; dx = dx * 0.3 - dz * A.side; dz = dz * 0.3 + ox * A.side; }
    p.inp.x = dx; p.inp.z = dz; p.inp.sprint = !!sprint; A.wantMove = true;
    return Math.hypot(tx - ox, tz - oz);
  };
  // holding something: into the cart, or straight to the car if that's closer
  if (p.hold >= 0) {
    const it = W.items[p.hold];
    if (!it || it.st !== ST_HELD || it.own !== p.slot) { p.hold = -1; return; }
    const dCar = Math.hypot(sp.drop[0] - p.x, sp.drop[1] - p.z);
    const c = myCart && !(myCart.pusher >= 0 && myCart.pusher !== p.slot) ? myCart : null;
    const dCart = c ? Math.hypot(c.x - p.x, c.z - p.z) : 1e9;
    if (ITEMS[it.kind].legend || dCar < dCart * 0.8 || !c || dCart > 16 || left < 8) { if (go(sp.drop[0], sp.drop[1], true) < 1.6) act(p, ['bank', it.id]); return; }
    if (dCart < 2.0) { act(p, ['load', it.id, c.id]); A.tgt = -1; return; }
    go(c.x, c.z, true); return;
  }
  // pushing: either heading to the car to bank, or to the next store
  if (p.cart >= 0) {
    const c = W.carts[p.cart];
    const val = c.items.reduce((s, it) => s + ITEMS[it.kind].v, 0);
    const banking = c.items.length && (c.load >= K.fill || left < 16 || (val > 3000 && c.load > 30));
    if (banking) {
      const d = go(sp.drop[0], sp.drop[1], false);
      if (d < 1.8) { p.inp.x = p.inp.z = 0; }   // autoBank does the rest
      if (A.stuck > 0.4 && d < 4) A.stuck = 0;
      return;
    }
    // pick a target and park by its store
    if (A.tgt < 0 || A.think <= 0) { A.tgt = pickTarget(p, c); A.think = K.think + Math.random() * 0.4; }
    const it = W.items[A.tgt]; if (!it) { p.inp.x = p.inp.z = 0; return; }
    const s = storeAt(it.x, it.z), park = s ? [s.door[0] + s.out[0] * 1.2 + (p.slot % 3 - 1) * 1.6 * (s.side === 'W' ? 0 : 1), s.door[1] + s.out[1] * 1.2 + (p.slot % 3 - 1) * 1.6 * (s.side === 'W' ? 1 : 0)] : [it.x - 1.6, it.z];
    if (go(park[0], park[1], false) < 2.0) { releaseCart(p); A.path = null; }
    // ram whoever's in front, if that's the kind of bot this is
    A.ramT -= dt;
    if (A.ramT <= 0 && Math.random() < K.ram * dt * 2) {
      const q = W.players.find(q => q !== p && q.knock <= 0 && Math.hypot(q.x - c.x, q.z - c.z) < 6);
      if (q) { A.ramT = 4; p.inp.x = (q.x - c.x); p.inp.z = (q.z - c.z); const n = Math.hypot(p.inp.x, p.inp.z) || 1; p.inp.x /= n; p.inp.z /= n; }
    }
    return;
  }
  // empty-handed and on foot: grab the next thing, or go back to the cart
  if (A.tgt < 0 || A.think <= 0 || !itemAvailable(W.items[A.tgt], p)) { A.tgt = pickTarget(p, myCart); A.think = K.think + Math.random() * 0.4; A.path = null; }
  const full = myCart && (myCart.load >= K.fill || (left < 16 && myCart.items.length));
  const tIt = W.items[A.tgt], tS = tIt && storeAt(tIt.x, tIt.z), tP = tS ? tS.door : tIt ? [tIt.x, tIt.z] : null;
  const cartFar = myCart && tP && Math.hypot(myCart.x - tP[0], myCart.z - tP[1]) > 9 && left > 14;
  if (myCart && (full || A.tgt < 0 || cartFar) && myCart.pusher < 0) {
    if (go(myCart.x - Math.cos(myCart.h) * 1.2, myCart.z + Math.sin(myCart.h) * 1.2, true) < 1.6) act(p, ['cgrab', myCart.id]), p.cart = myCart.id, myCart.pusher = p.slot, myCart.last = p.slot;
    return;
  }
  const it = W.items[A.tgt]; if (!it) return;
  // a Ruthless bot dives at whoever's carrying something good nearby
  if (K.ram > 0.6 && Math.random() < dt * 0.6) { const q = W.players.find(q => q !== p && q.hold >= 0 && q.knock <= 0 && Math.hypot(q.x - p.x, q.z - p.z) < 2.6); if (q) { p.face = Math.atan2(q.x - p.x, q.z - p.z); dive(p); return; } }
  if (go(it.x, it.z, true) < REACH - 0.3) { act(p, ['grab', it.id]); A.tgt = -1; }
}
function itemAvailable(it, p) {
  if (!it) return false;
  if (it.st === ST_GONE || it.st === ST_HELD || it.st === ST_CART) return false;
  const s = storeAt(it.x, it.z); if (s && (isClosed(s.id) || W.T > closeTime(s.id) - 1)) return false;
  if (it.y > 2.2 && it.st === ST_LOOSE) return false;
  return true;
}
function pickTarget(p, c) {
  const room = c ? CART_CAP * 1.2 - c.items.reduce((s, it) => s + ITEMS[it.kind].size, 0) : 3;
  let best = -1, bs = 0;
  const near = c && c.pusher < 0 ? storeAt(c.x - c.v, c.z) || STORES.find(s => Math.hypot(s.door[0] - c.x, s.door[1] - c.z) < 5) : null;
  for (const it of W.items) {
    if (!itemAvailable(it, p)) continue;
    const d = ITEMS[it.kind]; if (d.size > room + 0.01 && !d.legend) continue;
    if (d.two && !d.legend) continue;
    let dist = Math.hypot(it.x - p.x, it.z - p.z);
    const s0 = storeAt(it.x, it.z); if (s0) { const L = toLocal(s0, it.x, it.z); dist += zoneOf(L.d) * 7; if (storeAt(p.x, p.z) !== s0) dist += 4; }
    let v = (d.random ? 80 : d.v) * (it.dbl || fiveFingerStore() === (it.slot && it.slot.store.id) ? 2 : 1) * (it.broken ? 0.25 : 1);
    if (d.legend) v *= 1.6;
    if (near && s0 === near) v *= 1.8;   // keep working the store the cart's parked at
    const score = v / (dist + 10) / (1 + d.w * 0.15) * (0.8 + ((it.id * 31 + p.slot * 17) % 10) / 25);
    if (score > bs) { bs = score; best = it.id; }
  }
  return best;
}
