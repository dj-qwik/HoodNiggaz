const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const pick = (rng, a) => a[Math.floor(rng() * a.length) % a.length];
function shuffleWith(rng, a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
// speech decks: shuffled, nothing repeats until the deck runs out
function deck(list) { let d = []; return () => { if (!d.length) d = shuffleWith(Math.random, list); return d.pop(); }; }
let toastT = 0;
function toast(msg, ms) { const t = $('#toast'); t.textContent = msg; t.classList.remove('off'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('off'), ms || 2600); }

/* ================= collection embed =================
   Inside the Hood Niggaz menu this level is loaded in a frame with #hn=<settings>. Then it has no
   menu of its own: the menu owns the room and passes it through, the host starts as soon as every
   seated player has loaded in, and the finishing order goes back up. */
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
  addEventListener('error', e => { if (!EMB.ok) { EMB.ok = true; embPost({ t: 'fail', msg: String(e.message || 'error') }); } });
}
function embPost(msg) { try { window.parent.postMessage(Object.assign({ hnl: 1, run: EMB && EMB.run }, msg), '*'); } catch (e) {} }

/* ================= renderer & scene ================= */
const renderer = new THREE.WebGLRenderer({ canvas: $('#game'), antialias: true, powerPreference: 'high-performance' });
const LOW = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.hardwareConcurrency || 8) <= 4;
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, LOW ? 1.25 : 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
(function sky() {
  const c = document.createElement('canvas'); c.width = 4; c.height = 256;
  const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#3aa6ff'); gr.addColorStop(0.5, '#a8dcff'); gr.addColorStop(0.82, '#e3f3ff'); gr.addColorStop(1, '#ffe6f3');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
  scene.background = new THREE.CanvasTexture(c);
})();
scene.fog = new THREE.Fog(0xd8ecff, 70, 190);
const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 400);
scene.add(camera);
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h;
  camera.fov = w / h < 1 ? 82 : 70; camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize); resize();
scene.add(new THREE.HemisphereLight(0xeaf6ff, 0xf3b6d4, 0.5));
const rimLight = new THREE.DirectionalLight(0xbfe2ff, 0.35); rimLight.position.set(-20, 18, -26); scene.add(rimLight);
const sun = new THREE.DirectionalLight(0xfff0dc, 0.85);
sun.castShadow = true; sun.shadow.mapSize.set(LOW ? 1024 : 2048, LOW ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 140 });
sun.shadow.camera.updateProjectionMatrix(); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
scene.add(sun); scene.add(sun.target);
// a dim studio environment so glossy things (the car, gold) have something to shine with
(function env() {
  const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene();
  es.background = new THREE.Color(0x8a93a8);
  const l1 = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })); l1.position.set(0, 6, 0); l1.rotation.x = Math.PI / 2; es.add(l1);
  const l2 = new THREE.Mesh(new THREE.PlaneGeometry(8, 3), new THREE.MeshBasicMaterial({ color: 0xffd9ef, side: THREE.DoubleSide })); l2.position.set(-6, 2, 0); l2.rotation.y = Math.PI / 2; es.add(l2);
  scene.environment = pm.fromScene(es, 0.04).texture;
})();

/* ================= merged static geometry =================
   Everything that never moves (streets, buildings, props) goes into a few big meshes, coloured per
   vertex: the whole city draws in a handful of calls. */
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
class Batch {
  constructor() { this.p = []; this.n = []; this.c = []; }
  // any geometry, placed by a matrix, in one colour (faces facing up a little brighter, down a little darker)
  geo(g, m, col, shade = true) {
    const ng = g.index ? g.toNonIndexed() : g.clone(); ng.applyMatrix4(m); ng.computeVertexNormals();
    const P = ng.attributes.position.array, N = ng.attributes.normal.array;
    _c.set(col);
    for (let i = 0; i < P.length; i += 3) {
      this.p.push(P[i], P[i + 1], P[i + 2]); this.n.push(N[i], N[i + 1], N[i + 2]);
      const k = shade ? (N[i + 1] > 0.5 ? 1.08 : N[i + 1] < -0.5 ? 0.6 : 0.86) : 1;
      this.c.push(Math.min(1, _c.r * k), Math.min(1, _c.g * k), Math.min(1, _c.b * k));
    }
    ng.dispose();
  }
  box(x, y, z, sx, sy, sz, col, ry = 0, shade = true) {
    _m4.compose(_v.set(x, y, z), _q.setFromAxisAngle(Y_AXIS, ry), _s.set(sx, sy, sz));
    this.geo(UNIT_BOX, _m4, col, shade);
  }
  mesh(mat) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); this.p = this.n = this.c = null; return m;
  }
}
const Y_AXIS = new THREE.Vector3(0, 1, 0);
const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const CITY_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.02 });
const GLOSS_MAT = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.15 });

/* ================= the route =================
   The city is a grid of blocks. The driver starts on a straight and at each corner picks straight,
   left or right; the round's seed decides, so every player in the room gets the same streets. */
let B = 76;                     // street to street (each round picks its own block size)
const ROAD = 7.6, SIDE = 12, DEPTH = 9, LANE = 2.4, PARK = 6.3, CURB_Y = 0.18;
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const nkey = (i, j) => i + ',' + j;
const ROUTE = { nodes: [], px: null, pz: null, ph: null, n: 0, ds: 0.5, seg: null, su: null, len: 0 };
function buildRoute(rng, want) {
  // every round is its own neighbourhood: block size, which way you set off, and how twisty the driver
  // is all come from the round's seed (a fresh random one each time the host rolls out)
  B = 64 + Math.floor(rng() * 6) * 5;
  let d = Math.floor(rng() * 4), len = B;
  const straight = 0.25 + rng() * 0.4, rightShare = 0.4 + rng() * 0.2;
  const nodes = [[-DIRS[d][0], -DIRS[d][1]], [0, 0]], seen = new Set([nkey(nodes[0][0], nodes[0][1]), nkey(0, 0)]);
  while (len < want + B * 2) {
    const [i, j] = nodes[nodes.length - 1];
    const r = rng(), turn = (1 - straight) * rightShare, opts = r < straight ? [0, 1, 3] : r < straight + turn ? [1, 0, 3] : [3, 0, 1];   // straight, right, left
    let ok = false;
    for (const t of opts) {
      const nd = (d + t) % 4, ni = i + DIRS[nd][0], nj = j + DIRS[nd][1];
      // no going back over our own streets, and no turning twice in one block when it's early
      if (seen.has(nkey(ni, nj))) continue;
      if (nodes.length < 3 && t !== 0 && rng() < 0.5) continue;   // sometimes the first turn comes right away
      d = nd; nodes.push([ni, nj]); seen.add(nkey(ni, nj)); ok = true; break;
    }
    if (!ok) { const nd = d, ni = i + DIRS[nd][0], nj = j + DIRS[nd][1]; nodes.push([ni, nj]); seen.add(nkey(ni, nj)); }
    len += B;
  }
  ROUTE.nodes = nodes;
  // the centreline: straights, with rounded corners where the driver turns
  const R = 10, pts = [], segOf = [];
  const W = n => new THREE.Vector2(n[0] * B, n[1] * B);
  pts.push(W(nodes[0])); segOf.push(0);
  for (let k = 1; k < nodes.length; k++) {
    const P = W(nodes[k]), prev = W(nodes[k - 1]), din = P.clone().sub(prev).normalize();
    const next = nodes[k + 1] ? W(nodes[k + 1]) : null;
    const dout = next ? next.clone().sub(P).normalize() : din;
    if (next && din.dot(dout) < 0.5) {
      const a = P.clone().addScaledVector(din, -R), c = P.clone().addScaledVector(dout, R);
      pts.push(a); segOf.push(k - 1);
      for (let s = 1; s <= 16; s++) {
        const t = s / 16, u = 1 - t;
        pts.push(new THREE.Vector2(u * u * a.x + 2 * u * t * P.x + t * t * c.x, u * u * a.y + 2 * u * t * P.y + t * t * c.y)); segOf.push(t < 0.5 ? k - 1 : k);
      }
    } else { pts.push(P); segOf.push(k - 1); }
  }
  // resample evenly by distance
  const ds = ROUTE.ds, out = [[pts[0].x, pts[0].y, segOf[0]]];
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], L = a.distanceTo(b);
    let t = ds - acc;
    while (t <= L) { const f = t / L; out.push([a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, segOf[i]]); t += ds; }
    acc = L - (t - ds);
  }
  const n = out.length;
  ROUTE.n = n; ROUTE.len = (n - 1) * ds;
  ROUTE.px = new Float32Array(n); ROUTE.pz = new Float32Array(n); ROUTE.ph = new Float32Array(n); ROUTE.seg = new Int16Array(n); ROUTE.su = new Float32Array(n);
  for (let i = 0; i < n; i++) { ROUTE.px[i] = out[i][0]; ROUTE.pz[i] = out[i][1]; ROUTE.seg[i] = out[i][2]; }
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 2), b = Math.min(n - 1, i + 2);
    ROUTE.ph[i] = Math.atan2(ROUTE.pz[b] - ROUTE.pz[a], ROUTE.px[b] - ROUTE.px[a]);
    const k = ROUTE.seg[i], A = nodes[k], Bn = nodes[k + 1] || nodes[k];
    const dx = Math.sign(Bn[0] - A[0]), dz = Math.sign(Bn[1] - A[1]);
    ROUTE.su[i] = (ROUTE.px[i] - A[0] * B) * dx + (ROUTE.pz[i] - A[1] * B) * dz;   // distance from the segment's first corner
  }
}
// a point on the route: centreline position, heading, and the route's right-hand side
function routeAt(s, out) {
  const f = clamp(s / ROUTE.ds, 0, ROUTE.n - 1.001), i = Math.floor(f), t = f - i;
  out.x = lerp(ROUTE.px[i], ROUTE.px[i + 1], t); out.z = lerp(ROUTE.pz[i], ROUTE.pz[i + 1], t);
  let h0 = ROUTE.ph[i], h1 = ROUTE.ph[i + 1]; if (h1 - h0 > Math.PI) h1 -= Math.PI * 2; if (h0 - h1 > Math.PI) h1 += Math.PI * 2;
  out.h = lerp(h0, h1, t); out.i = i; out.rx = -Math.sin(out.h); out.rz = Math.cos(out.h); out.fx = Math.cos(out.h); out.fz = Math.sin(out.h);
  return out;
}

/* ================= the city ================= */
// every street the route uses, and every street off its corners, gets built (both sides);
// each street side is a row of buildings between two corner buildings, with the odd alley between
const CITY = { segs: new Map(), nodes: new Set(), boxes: [], root: null, winIdx: null, winMesh: null, frameMesh: null };
const FACADES = [0xffc6a8, 0xc7b2ff, 0x9be6c8, 0xffd98a, 0xff9fc6, 0xb7e0ff, 0xffb3a1, 0xd2b6ff, 0xa8e6ff, 0xfff0a0, 0xffc0dc, 0xbaf0d0];
const TRIMS = [0xfffafe, 0x7c4dff, 0xff4f9a, 0x2a1650, 0x4ea6ff];
function segKey(a, b) { return a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]) ? nkey(a[0], a[1]) + '|' + nkey(b[0], b[1]) : nkey(b[0], b[1]) + '|' + nkey(a[0], a[1]); }
function canonSeg(a, b) {   // from the lower node towards the higher one
  const lo = a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]) ? a : b, hi = lo === a ? b : a;
  const dx = Math.sign(hi[0] - lo[0]), dz = Math.sign(hi[1] - lo[1]);
  return { a: lo, b: hi, dx, dz, rx: -dz, rz: dx, key: segKey(a, b), sides: { '1': null, '-1': null } };
}
// a point by street coordinates: u along the street from its first corner, lat out to one side
function segPoint(S, side, u, lat) { return [S.a[0] * B + S.dx * u + S.rx * side * lat, S.a[1] * B + S.dz * u + S.rz * side * lat]; }
function buildCity(rng) {
  if (CITY.root) { scene.remove(CITY.root); CITY.root.traverse(o => { if (o.geometry && o.geometry !== UNIT_BOX) o.geometry.dispose(); }); }
  CITY.segs = new Map(); CITY.nodes = new Set(); CITY.boxes = []; CITY.parked = [];
  const root = new THREE.Group(); CITY.root = root; scene.add(root);
  const G = new Batch(), WIN = [], FRM = [];
  ROUTE.nodes.forEach(n => {
    DIRS.forEach(d => {
      const m = [n[0] + d[0], n[1] + d[1]], k = segKey(n, m);
      if (!CITY.segs.has(k)) CITY.segs.set(k, canonSeg(n, m));
    });
  });
  CITY.segs.forEach(S => { CITY.nodes.add(nkey(S.a[0], S.a[1])); CITY.nodes.add(nkey(S.b[0], S.b[1])); });
  // ground under it all
  let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
  CITY.nodes.forEach(k => { const [i, j] = k.split(',').map(Number); minX = Math.min(minX, i * B); maxX = Math.max(maxX, i * B); minZ = Math.min(minZ, j * B); maxZ = Math.max(maxZ, j * B); });
  G.box((minX + maxX) / 2, -0.06, (minZ + maxZ) / 2, maxX - minX + 300, 0.1, maxZ - minZ + 300, 0xd9cfe6, 0, false);
  const asphalt = 0x4d4858, walk = 0xe4dcef, kerb = 0xbcb2cc;
  // intersections: road square, corner sidewalks, crosswalks
  CITY.nodes.forEach(k => {
    const [i, j] = k.split(',').map(Number), x = i * B, z = j * B;
    G.box(x, -0.02, z, ROAD * 2, 0.06, ROAD * 2, asphalt, 0, false);
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz]) => {
      G.box(x + sx * (ROAD + SIDE) / 2, CURB_Y / 2, z + sz * (ROAD + SIDE) / 2, SIDE - ROAD, CURB_Y, SIDE - ROAD, walk);
      cornerBuilding(G, WIN, FRM, rng, x + sx * (SIDE + DEPTH / 2), z + sz * (SIDE + DEPTH / 2), sx, sz);
    });
    for (let s = -2; s <= 2; s++) {
      [[0, ROAD + 1.6], [0, -ROAD - 1.6]].forEach(([a, b]) => { G.box(x + s * 2.2, 0.012, z + b, 1.1, 0.02, 2.6, 0xf6f2fb, 0, false); G.box(x + b, 0.012, z + s * 2.2, 2.6, 0.02, 1.1, 0xf6f2fb, 0, false); });
    }
  });
  // streets
  CITY.segs.forEach(S => {
    const ux = S.dx, uz = S.dz, L = B - ROAD * 2;
    const cx = S.a[0] * B + ux * B / 2, cz = S.a[1] * B + uz * B / 2, ry = ux ? 0 : Math.PI / 2;
    G.box(cx, -0.02, cz, L + 0.02, 0.06, ROAD * 2, asphalt, ry, false);
    for (let u = ROAD + 4; u < B - ROAD - 3; u += 6) { const [px, pz] = segPoint(S, 1, u, 0); G.box(px, 0.012, pz, 3, 0.02, 0.22, 0xffd23f, ry, false); }
    [-1, 1].forEach(side => {
      const [px, pz] = segPoint(S, side, B / 2, (ROAD + SIDE) / 2);
      G.box(px, CURB_Y / 2, pz, B - SIDE * 2, CURB_Y, SIDE - ROAD, walk, ry);
      const [kx, kz] = segPoint(S, side, B / 2, ROAD + 0.1);
      G.box(kx, CURB_Y / 2 + 0.005, kz, B - SIDE * 2, CURB_Y + 0.01, 0.22, kerb, ry);
      const [lx, lz] = segPoint(S, side, B / 2, ROAD - 2.1);
      G.box(lx, 0.012, lz, L - 4, 0.02, 0.12, 0xf4f0fa, ry, false);
      S.sides[side] = buildRow(G, WIN, FRM, rng, S, side);
      streetProps(G, rng, S, side);
    });
  });
  const city = G.mesh(CITY_MAT); city.receiveShadow = true; city.castShadow = true; root.add(city);
  // windows: one instanced mesh for the glass and one for the frames
  const glassM = new THREE.MeshPhysicalMaterial({ color: 0x33456e, roughness: 0.08, metalness: 0.2, clearcoat: 1, emissive: 0x0c1430, emissiveIntensity: 0.6 });
  const frameM = new THREE.MeshStandardMaterial({ color: 0xfffafe, roughness: 0.5 });
  const gm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), glassM, WIN.length);
  const fm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), frameM, FRM.length);
  WIN.forEach((w, i) => { gm.setMatrixAt(i, w.m); w.idx = i; });
  FRM.forEach((m, i) => fm.setMatrixAt(i, m));
  root.add(gm); root.add(fm); CITY.winMesh = gm; CITY.wins = WIN;
}
// a window: frame and glass on a facade. Returns its record so actors can open it and lean out.
function addWindow(WIN, FRM, cx, cy, cz, ry, w, h, out) {
  const ox = Math.sin(ry), oz = Math.cos(ry);   // outward normal of the facade
  FRM.push(new THREE.Matrix4().compose(new THREE.Vector3(cx + ox * 0.03, cy, cz + oz * 0.03), new THREE.Quaternion().setFromAxisAngle(Y_AXIS, ry), new THREE.Vector3(w + 0.3, h + 0.3, 0.08)));
  const m = new THREE.Matrix4().compose(new THREE.Vector3(cx + ox * 0.07, cy, cz + oz * 0.07), new THREE.Quaternion().setFromAxisAngle(Y_AXIS, ry), new THREE.Vector3(w, h, 0.06));
  const rec = { x: cx, y: cy, z: cz, ry, m, idx: -1, w, h };
  WIN.push(rec); return rec;
}
function cornerBuilding(G, WIN, FRM, rng, x, z, sx, sz) {
  const h = 7 + Math.floor(rng() * 4) * 3, col = pick(rng, FACADES);
  G.box(x, h / 2, z, DEPTH, h, DEPTH, col);
  G.box(x, h + 0.25, z, DEPTH + 0.3, 0.5, DEPTH + 0.3, pick(rng, TRIMS));
  CITY.boxes.push({ x0: x - DEPTH / 2, x1: x + DEPTH / 2, z0: z - DEPTH / 2, z1: z + DEPTH / 2, h });
  for (let y = 4.4; y < h - 1.2; y += 3) {
    [-2.2, 2.2].forEach(o => {
      addWindow(WIN, FRM, x + o, y, z - sz * DEPTH / 2, sz < 0 ? 0 : Math.PI, 1.3, 1.6);
      addWindow(WIN, FRM, x - sx * DEPTH / 2, y, z + o, sx < 0 ? Math.PI / 2 : -Math.PI / 2, 1.3, 1.6);
    });
  }
}
// one side of a street: buildings from corner to corner, alleys between some of them
function buildRow(G, WIN, FRM, rng, S, side) {
  const row = { blds: [], alleys: [] };
  let u = SIDE + DEPTH, end = B - SIDE - DEPTH;
  const ry0 = Math.atan2(-S.rx * side, -S.rz * side);   // the facade faces the street
  const ox = -S.rx * side, oz = -S.rz * side;
  while (u < end - 3) {
    let w = 7 + rng() * 7; if (end - (u + w) < 6) w = end - u;
    const floors = 2 + Math.floor(rng() * 4), h = 4.2 + floors * 3 - 1.2 + (rng() < 0.3 ? 0.8 : 0);
    const col = pick(rng, FACADES), trim = pick(rng, TRIMS);
    const [cx, cz] = segPoint(S, side, u + w / 2, SIDE + DEPTH / 2);
    const ry = S.dx ? 0 : Math.PI / 2;
    G.box(cx, h / 2, cz, w, h, DEPTH, col, ry);
    G.box(cx, h + 0.22, cz, w + 0.25, 0.44, DEPTH + 0.25, trim, ry);   // parapet
    const [fx, fz] = segPoint(S, side, u + w / 2, SIDE);
    // shop front: a big window, a door and an awning
    const shop = rng() < 0.75;
    const b = { u0: u, u1: u + w, h, wins: [], bals: [], door: u + w * (rng() < 0.5 ? 0.25 : 0.75), roof: h, side, S };
    if (shop) {
      const [sx, sz] = segPoint(S, side, u + w * 0.45, SIDE);
      addWindow(WIN, FRM, sx, 1.6, sz, ry0, Math.min(4.2, w * 0.5), 2.0);
      const [ax, az] = segPoint(S, side, u + w / 2, SIDE - 0.7);
      G.box(ax, 3.25, az, w - 0.6, 0.18, 1.4, pick(rng, [0xff4f9a, 0x7c4dff, 0x4ea6ff, 0x5fe0a5, 0xffd23f]), ry);
    }
    const [dx, dz] = segPoint(S, side, b.door, SIDE - 0.04);
    G.box(dx, 1.15, dz, 1.3, 2.3, 0.12, 0x6b4a8a, ry);
    // upper floors: a grid of windows, some with a little balcony
    for (let f = 0; f < floors; f++) {
      const y = 4.6 + f * 3;
      for (let wu = u + 1.8; wu < u + w - 1.4; wu += 2.6) {
        const [wx, wz] = segPoint(S, side, wu, SIDE);
        const rec = addWindow(WIN, FRM, wx, y, wz, ry0, 1.3, 1.6); rec.u = wu; rec.b = b;
        b.wins.push(rec);
        if (f < floors - 1 && rng() < 0.12) {
          const [bx, bz] = segPoint(S, side, wu, SIDE - 0.75);
          G.box(bx, y - 1.0, bz, 2.2, 0.16, 1.5, 0xfffafe, ry);
          const [rx, rz] = segPoint(S, side, wu, SIDE - 1.45);
          G.box(rx, y - 0.45, rz, 2.2, 0.9, 0.06, trim, ry);
          b.bals.push({ u: wu, y: y - 0.92, win: rec });
        }
      }
    }
    // roof clutter
    if (rng() < 0.5) { const [rx, rz] = segPoint(S, side, u + w * 0.6, SIDE + 5); G.box(rx, h + 0.6, rz, 1.6, 1.2, 1.2, 0xcfd6e2, ry); }
    if (rng() < 0.18) {
      const [tx, tz] = segPoint(S, side, u + w * 0.3, SIDE + 5.5);
      const leg = new THREE.CylinderGeometry(0.1, 0.1, 2, 6);
      [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]].forEach(([a, c]) => G.geo(leg, _m4.makeTranslation(tx + a, h + 1, tz + c), 0x8a6a50));
      G.geo(new THREE.CylinderGeometry(1.3, 1.3, 2.4, 14), _m4.makeTranslation(tx, h + 3.2, tz), 0xa87a56);
      G.geo(new THREE.ConeGeometry(1.45, 0.9, 14), _m4.makeTranslation(tx, h + 4.85, tz), 0x7a5a42);
    }
    const [c0x, c0z] = segPoint(S, side, u, SIDE), [c1x, c1z] = segPoint(S, side, u + w, SIDE + DEPTH);
    CITY.boxes.push({ x0: Math.min(c0x, c1x), x1: Math.max(c0x, c1x), z0: Math.min(c0z, c1z), z1: Math.max(c0z, c1z), h });
    row.blds.push(b);
    u += w;
    if (u < end - 8 && rng() < 0.4) { row.alleys.push({ u0: u, u1: u + 3 }); const [ax, az] = segPoint(S, side, u + 1.5, SIDE + DEPTH / 2); G.box(ax, 0.03, az, 3, 0.06, DEPTH, 0xb3a8c4, S.dx ? 0 : Math.PI / 2, false); u += 3; }
  }
  return row;
}
const PROP_SPOTS = [];
function streetProps(G, rng, S, side) {
  const ry = S.dx ? 0 : Math.PI / 2;
  for (let u = SIDE + 4; u < B - SIDE - 2; u += 4) {
    const r = rng();
    if (Math.round(u) % 20 < 4) {   // streetlight
      const [x, z] = segPoint(S, side, u, ROAD + 0.6);
      G.geo(new THREE.CylinderGeometry(0.09, 0.13, 6.2, 8), _m4.makeTranslation(x, 3.1, z), 0x6d6880);
      const [ax, az] = segPoint(S, side, u, ROAD - 0.5);
      G.box((x + ax) / 2, 6.15, (z + az) / 2, ry ? 0.1 : 0.1, 0.1, 2.3, 0x6d6880, ry + Math.PI / 2);
      G.box(ax, 6.05, az, 0.5, 0.16, 0.8, 0xfff5c8, ry);
    } else if (r < 0.25) {   // tree in a planter
      const [x, z] = segPoint(S, side, u, ROAD + 1.4);
      G.box(x, CURB_Y + 0.15, z, 1.4, 0.3, 1.4, 0xb7aec4);
      G.geo(new THREE.CylinderGeometry(0.14, 0.2, 2.6, 8), _m4.makeTranslation(x, 1.5, z), 0x9a6a46);
      G.geo(new THREE.IcosahedronGeometry(1.5, 1), _m4.makeTranslation(x, 3.6, z), pick(rng, [0x4fd59b, 0x3fbf6a, 0x7ad65a]));
    } else if (r < 0.32) {   // hydrant
      const [x, z] = segPoint(S, side, u, ROAD + 0.8);
      G.geo(new THREE.CylinderGeometry(0.2, 0.24, 0.75, 12), _m4.makeTranslation(x, CURB_Y + 0.37, z), 0xe8323c);
      G.geo(new THREE.SphereGeometry(0.21, 12, 8), _m4.makeTranslation(x, CURB_Y + 0.75, z), 0xe8323c);
    } else if (r < 0.4) {   // trash can
      const [x, z] = segPoint(S, side, u, ROAD + 0.9);
      G.geo(new THREE.CylinderGeometry(0.36, 0.32, 0.95, 14), _m4.makeTranslation(x, CURB_Y + 0.48, z), 0x5d7a62);
    } else if (r < 0.46) {   // bench
      const [x, z] = segPoint(S, side, u, SIDE - 1.2);
      G.box(x, CURB_Y + 0.45, z, 2.0, 0.1, 0.5, 0xb07a4a, ry);
      const [bx, bz] = segPoint(S, side, u, SIDE - 0.95);
      G.box(bx, CURB_Y + 0.8, bz, 2.0, 0.5, 0.08, 0xb07a4a, ry);
    } else if (r < 0.56) {   // a parked car
      const [x, z] = segPoint(S, side, u + 1, PARK);
      parkedCar(G, x, z, ry, pick(rng, CAR_COLS), rng);
      u += 4;
    }
  }
}
// parked cars come in a few body styles and a lot of colours: sedans, hatchbacks, pickups, vans,
// SUVs, the odd taxi and a beat-up two-tone, so no two blocks look alike
const CAR_COLS = [0xff74b4, 0x4ea6ff, 0xffc63a, 0xa760f0, 0x4fd59b, 0xff8f45, 0xf4f0fa, 0xe8323c, 0x2f6bff, 0x9bd0ff, 0x6b8a5a, 0xb59a6e, 0x3a3a48, 0xffe07a];
function parkedCar(G, x, z, ry, col, rng) {
  rng = rng || Math.random;
  if (CITY.parked) CITY.parked.push([x, z, ry]);
  const c = Math.cos(ry), s = Math.sin(ry), at = (a, b) => [x + a * c + b * s, z - a * s + b * c];
  const glass = 0x33456e, tire = 0x1c1a22, trim = rng() < 0.5 ? 0xe8ecf4 : 0x2a2a32;
  const box = (a, y, b, sx, sy, sz, k) => { const [px, pz] = at(a, b); G.box(px, y, pz, sx, sy, sz, k, ry); };
  const style = pick(rng, ['sedan', 'sedan', 'hatch', 'pickup', 'van', 'suv', 'taxi', 'twotone']);
  if (style === 'taxi') col = 0xffd23f;
  let wheelR = 0.33, wx = 1.3, ww = 0.85;
  if (style === 'sedan' || style === 'taxi' || style === 'twotone') {
    box(0, 0.62, 0, 4.4, 0.7, 1.9, col);
    box(-0.3, 1.22, 0, 2.2, 0.55, 1.7, glass); box(-0.3, 1.52, 0, 2.1, 0.08, 1.72, style === 'twotone' ? 0xf4f0fa : col);
    if (style === 'twotone') { box(1.5, 0.98, 0, 1.4, 0.06, 1.9, pick(rng, CAR_COLS)); box(0, 0.5, 0, 4.42, 0.12, 1.92, 0xf4f0fa); }
    if (style === 'taxi') { box(-0.3, 1.68, 0, 0.7, 0.24, 0.5, 0xfffafe); box(0, 0.72, 0, 4.42, 0.1, 1.92, 0x2a1650); }
  } else if (style === 'hatch') {
    box(0, 0.6, 0, 3.6, 0.66, 1.8, col); box(-0.45, 1.18, 0, 1.9, 0.52, 1.62, glass); box(-0.45, 1.46, 0, 1.85, 0.08, 1.64, col);
    wx = 1.1; wheelR = 0.3;
  } else if (style === 'pickup') {
    box(0.3, 0.68, 0, 5.0, 0.76, 2.0, col); box(1.0, 1.32, 0, 1.5, 0.6, 1.8, glass); box(1.0, 1.64, 0, 1.5, 0.08, 1.82, col);
    box(-1.2, 1.2, 0.95, 2.4, 0.3, 0.1, col); box(-1.2, 1.2, -0.95, 2.4, 0.3, 0.1, col); box(-2.35, 1.2, 0, 0.1, 0.3, 2.0, col);
    wx = 1.6; wheelR = 0.38;
  } else if (style === 'van') {
    box(0, 1.15, 0, 4.8, 1.75, 2.0, col); box(1.6, 1.45, 0, 1.0, 0.7, 2.02, glass); box(-0.6, 1.5, 0, 2.6, 0.5, 2.03, glass);
    box(0, 0.42, 0, 4.85, 0.18, 2.05, trim); wx = 1.6; wheelR = 0.36;
  } else {   // suv
    box(0, 0.78, 0, 4.6, 0.9, 2.0, col); box(-0.3, 1.55, 0, 2.9, 0.7, 1.84, glass); box(-0.3, 1.95, 0, 2.9, 0.1, 1.86, col);
    box(-0.3, 2.04, 0.7, 2.4, 0.06, 0.06, trim); box(-0.3, 2.04, -0.7, 2.4, 0.06, 0.06, trim); wheelR = 0.42; wx = 1.45;
  }
  [[wx, ww + 0.1], [wx, -ww - 0.1], [-wx, ww + 0.1], [-wx, -ww - 0.1]].forEach(([a, b]) => { box(a, wheelR, b, wheelR * 2, wheelR * 2, 0.3, tire); box(a, wheelR, b * 1.06, wheelR * 1.1, wheelR * 1.1, 0.05, trim); });
}
// first building face a bullet hits, for impacts and so walls stop shots
const _bh = { t: 0, n: 0 };
function rayBoxes(o, d, maxT) {
  let best = maxT, hitN = -1;
  for (const b of CITY.boxes) {
    let t0 = 0, t1 = best, n = -1;
    const ax = [[o.x, d.x, b.x0, b.x1], [o.y, d.y, 0, b.h], [o.z, d.z, b.z0, b.z1]];
    let ok = true;
    for (let k = 0; k < 3; k++) {
      const [p, v, lo, hi] = ax[k];
      if (Math.abs(v) < 1e-8) { if (p < lo || p > hi) { ok = false; break; } continue; }
      let a = (lo - p) / v, c = (hi - p) / v; if (a > c) [a, c] = [c, a];
      if (a > t0) { t0 = a; n = k; } if (c < t1) t1 = c; if (t0 > t1) { ok = false; break; }
    }
    if (ok && t0 > 0.01 && t0 < best) { best = t0; hitN = n; }
  }
  _bh.t = best; _bh.n = hitN; return hitN >= 0 ? _bh : null;
}
