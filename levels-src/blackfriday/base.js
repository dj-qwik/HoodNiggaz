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
const camera = new THREE.PerspectiveCamera(70, 1, 0.3, 420);   // near plane well out: keeps depth precise so flat layers don't flicker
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

