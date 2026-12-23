/* ================= the crew (same characters as the other levels) ================= */
let WANT_PROPS = false;   // only the winner needs the dance props
function capsuleGeo(r, len, seg = 32) {
  const pts = [], n = 14, V2 = (x, y) => new THREE.Vector2(x, y);
  for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + i / n * Math.PI / 2; pts.push(V2(Math.max(0.0001, Math.cos(a) * r), Math.sin(a) * r - len / 2)); }
  for (let i = 1; i <= n; i++) { const a = i / n * Math.PI / 2; pts.push(V2(Math.max(0.0001, Math.cos(a) * r), Math.sin(a) * r + len / 2)); }
  return new THREE.LatheGeometry(pts, seg);
}
const PLAYER_DEFS = [
  { body: 0x6b4430, pants: 0x3d5f94, shirt: 0xf6f6f6, boxers: 0xbfd6ff, css: '#2f6bff' },
  { body: 0x4a2e22, pants: 0x2b2b33, shirt: 0xf6f6f6, boxers: 0xffc2c6, css: '#e8323c' },
  { body: 0x8a5a3c, pants: 0xb59a6e, shirt: 0x2a2a30, boxers: 0xc8f2cf, css: '#22b358' },
  { body: 0x3b2419, pants: 0x2f4670, shirt: 0xf6f6f6, boxers: 0xe2ccff, css: '#8a3df0' },
  { body: 0x5a3826, pants: 0x4b6fa8, shirt: 0xf6f6f6, boxers: 0xffd9a8, css: '#ff7a1a' },
  { body: 0x7a4e34, pants: 0x26262c, shirt: 0xf6f6f6, boxers: 0xfff1a8, css: '#f2c200' },
  { body: 0x43291d, pants: 0x9c8460, shirt: 0xf6f6f6, boxers: 0xffc9ea, css: '#ff3fa4' },
  { body: 0x654030, pants: 0x355a8c, shirt: 0xf6f6f6, boxers: 0xbff4f6, css: '#14b8cc' },
  { body: 0x352017, pants: 0x3a3a42, shirt: 0xf6f6f6, boxers: 0xe9d3b8, css: '#8a5a2b' },
  { body: 0x80553a, pants: 0x27406a, shirt: 0xf6f6f6, boxers: 0xd8d8de, css: '#3b3b46' },
];
const MAX_PLAYERS = PLAYER_DEFS.length;
const prof = new THREE.SplineCurve([
  [0.001, 0], [0.28, 0.0], [0.42, 0.05], [0.49, 0.17], [0.51, 0.34], [0.5, 0.52], [0.45, 0.7], [0.35, 0.86], [0.19, 0.96], [0.001, 1.0]
].map(a => new THREE.Vector2(a[0], a[1]))).getPoints(48);
prof.forEach(v => { v.x = Math.max(0.001, v.x); v.y = Math.max(0, v.y); });
prof[0].set(0.001, 0); prof[prof.length - 1].set(0.001, 1.0);
const radAt = y => { for (let i = 1; i < prof.length; i++) if (prof[i].y >= y) { const a = prof[i - 1], b = prof[i]; return a.x + (b.x - a.x) * ((y - a.y) / Math.max(1e-6, b.y - a.y)); } return 0.001; };
const BODY_GEO = new THREE.LatheGeometry(prof, 48);
const PANTS_Y = 0.17, LIFT = 0.36, TORSO_SY = 1.08, PIVOT = 0.8, CHAR_SCALE = 1.18;
const pantsPts = [];
for (let i = 0; i < prof.length; i++) {
  const v = prof[i];
  if (v.y <= PANTS_Y) pantsPts.push(new THREE.Vector2(v.x * 1.03 + 0.004, v.y));
  else { pantsPts.push(new THREE.Vector2(radAt(PANTS_Y) * 1.03 + 0.004, PANTS_Y)); break; }
}
const PANTS_GEO = new THREE.LatheGeometry(pantsPts, 48); PANTS_GEO.translate(0, -0.006, 0);  // so its base doesn't sit exactly on the body's
// a band of the profile between two heights, pushed out a little: boxers, shirt, bandana
function bandGeo(y0, y1, push) {
  const pts = [];
  for (let k = 0; k <= 16; k++) { const y = y0 + (y1 - y0) * k / 16; pts.push(new THREE.Vector2(radAt(y) * push + 0.003, y)); }
  return new THREE.LatheGeometry(pts, 48);
}
const BOXERS_GEO = bandGeo(PANTS_Y - 0.01, 0.32, 1.014);
const SHIRT_GEO = (() => {
  const A = 96, V = 18, y0 = 0.3, pos = [], idx = [];
  const top = phi => { const sn = Math.abs(Math.sin(phi)), cs = Math.max(0, Math.cos(phi)), cb = Math.max(0, -Math.cos(phi));
    return 0.62 - 0.17 * Math.pow(sn, 3) - 0.1 * Math.pow(cs, 8) - 0.04 * Math.pow(cb, 8); };   // arm holes, scoop front, lower back
  for (let i = 0; i <= A; i++) {
    const phi = i / A * Math.PI * 2, rib = 1 + 0.012 * Math.sin(phi * 64), t = top(phi);
    for (let j = 0; j <= V; j++) { const y = y0 + (t - y0) * j / V, r = radAt(y) * 1.04 * rib + 0.004; pos.push(Math.sin(phi) * r, y, Math.cos(phi) * r); }
  }
  for (let i = 0; i < A; i++) for (let j = 0; j < V; j++) { const a = i * (V + 1) + j, b = a + V + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
})();
const HEM_GEO = new THREE.TorusGeometry(1, 0.018, 6, 64);
const BANDANA_GEO = bandGeo(0.76, 0.845, 1.06);
const SAG_GEO = new THREE.TorusGeometry(1, 0.06, 10, 40);
// cornrows: braids running front to back over the top of the head
// for the upper half of the head: the height where the body's radius equals R
const yAtR = R => { let lo = 0.56, hi = 1.0; for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if (radAt(m) > R) lo = m; else hi = m; } return (lo + hi) / 2; };
const CORNROW_GEOS = [-0.24, -0.16, -0.08, 0, 0.08, 0.16, 0.24].map(x => {
  const Rb = radAt(0.86), zmax = Math.sqrt(Math.max(0, Rb * Rb - x * x)), pts = [];
  for (let k = 0; k <= 28; k++) {
    const z = -zmax + 2 * zmax * k / 28, R = Math.hypot(x, z), y = yAtR(R), k2 = R > 1e-4 ? (R + 0.016) / R : 1;
    pts.push(new THREE.Vector3(x * k2, y + 0.012, z * k2));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.03, 8, false);
});
const KNOT_GEO = new THREE.SphereGeometry(0.06, 14, 10), TAIL_GEO = new THREE.ConeGeometry(0.05, 0.22, 10);
const EYE_GEO = new THREE.SphereGeometry(0.068, 16, 12), SHINE_GEO = new THREE.SphereGeometry(0.022, 8, 6);
const LIMB_GEO = new THREE.SphereGeometry(0.5, 16, 12);
const LEG_GEO = new THREE.CylinderGeometry(0.1, 0.118, LIFT + 0.05, 16); // baggy jeans legs
const CUFF_GEO = new THREE.TorusGeometry(0.115, 0.03, 8, 24);
const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1d1233, roughness: 0.2 });
const scleraMat = new THREE.MeshPhysicalMaterial({ color: 0xfffaf2, roughness: 0.15, clearcoat: 1 });
const goldMat = new THREE.MeshStandardMaterial({ color: 0xffc83a, metalness: 1, roughness: 0.18, emissive: 0x3a2400, emissiveIntensity: 0.4 });
const diamondMat = new THREE.MeshPhysicalMaterial({ color: 0xeaf6ff, metalness: 0.3, roughness: 0.02, clearcoat: 1, emissive: 0x9ad8ff, emissiveIntensity: 0.25 });
const GRILL_GEO = new THREE.BoxGeometry(0.022, 0.026, 0.014);
const STAR_GEO = new THREE.OctahedronGeometry(0.075, 0);
const hairMat = new THREE.MeshPhysicalMaterial({ color: 0x15100e, roughness: 0.45, clearcoat: 0.4 });
const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
const cheekMat = new THREE.MeshBasicMaterial({ color: 0xd86a6a, transparent: true, opacity: 0.35, depthWrite: false });
const mouthMat = new THREE.MeshBasicMaterial({ color: 0x1a0c0c, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });

function makeChar(def) {
  const root = new THREE.Group(), tilt = new THREE.Group(), sq = new THREE.Group();
  const scaler = new THREE.Group(); scaler.scale.setScalar(CHAR_SCALE);
  tilt.position.y = PIVOT; sq.position.y = -PIVOT; root.add(scaler); scaler.add(tilt); tilt.add(sq);
  const torso = new THREE.Group(); torso.position.y = LIFT; torso.scale.y = TORSO_SY; sq.add(torso);
  const bodyMat = new THREE.MeshPhysicalMaterial({ color: def.body, roughness: 0.34, clearcoat: 0.9, clearcoatRoughness: 0.18, sheen: 0, side: THREE.DoubleSide });
  const pantsMat = new THREE.MeshStandardMaterial({ color: def.pants, roughness: 0.62, side: THREE.DoubleSide });
  const footMat = new THREE.MeshPhysicalMaterial({ color: 0xf4f4f4, roughness: 0.35, clearcoat: 0.6 });  // fresh white kicks
  const body = new THREE.Mesh(BODY_GEO, bodyMat); body.castShadow = true; torso.add(body);
  const pants = new THREE.Mesh(PANTS_GEO, pantsMat); pants.castShadow = true; torso.add(pants);
  // sagging jeans: waistband sits low, boxers showing above it, tee over the top
  const band = new THREE.Mesh(SAG_GEO, pantsMat); band.rotation.x = Math.PI / 2; band.position.y = PANTS_Y; band.scale.set(radAt(PANTS_Y) * 1.04, radAt(PANTS_Y) * 1.04, 1); torso.add(band);
  const boxers = new THREE.Mesh(BOXERS_GEO, new THREE.MeshStandardMaterial({ color: def.boxers, roughness: 0.7, side: THREE.DoubleSide })); torso.add(boxers);
  const tankMat = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.7 });  // white elastic waistband on the boxers
  // shirtless: the boxers' top band finishes the outfit
  const topBand = new THREE.Mesh(HEM_GEO, tankMat); topBand.rotation.x = Math.PI / 2; topBand.position.y = 0.315; topBand.scale.set(radAt(0.315) * 1.032, radAt(0.315) * 1.032, 1.4); torso.add(topBand);
  // boxers: stripes so they read as underwear
  const stripeMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(def.css), roughness: 0.7 });
  [0.215, 0.27].forEach(y => { const st = new THREE.Mesh(HEM_GEO, stripeMat); st.rotation.x = Math.PI / 2; st.position.y = y; st.scale.set(radAt(y) * 1.032, radAt(y) * 1.032, 0.8); torso.add(st); });
  // a pistol tucked in the front of the waistband (just for looks)
  const gun = new THREE.Group(), polymer = new THREE.MeshPhysicalMaterial({ color: 0x1c1c22, roughness: 0.4, clearcoat: 0.5 }), steel = new THREE.MeshStandardMaterial({ color: 0x6a6a74, metalness: 0.85, roughness: 0.25 });
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.13, 0.035), polymer); grip.position.set(0, 0.05, 0); grip.rotation.z = -0.22; gun.add(grip);
  const slide = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.035, 0.05), steel); slide.position.set(0.018, -0.005, 0); gun.add(slide);
  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.006, 6, 12, Math.PI), polymer); guard.position.set(-0.01, -0.012, 0); guard.rotation.z = Math.PI; gun.add(guard);
  gun.position.set(0.17, PANTS_Y + 0.03, radAt(PANTS_Y) * 1.06 + 0.012); gun.rotation.y = 0.35; gun.traverse(o => { o.castShadow = true; }); torso.add(gun);
  // bandana tied round the forehead, knot and tails at the back
  const bMat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(def.css), roughness: 0.5, clearcoat: 0.3, side: THREE.DoubleSide });
  torso.add(new THREE.Mesh(BANDANA_GEO, bMat));
  const kz = -radAt(0.8) * 1.06;
  const knot = new THREE.Mesh(KNOT_GEO, bMat); knot.position.set(0, 0.8, kz - 0.02); torso.add(knot);
  [-1, 1].forEach(s2 => { const t2 = new THREE.Mesh(TAIL_GEO, bMat); t2.position.set(s2 * 0.05, 0.69, kz - 0.06); t2.rotation.set(-0.35, 0, s2 * 0.35 + Math.PI); torso.add(t2); });
  CORNROW_GEOS.forEach(g => { const c = new THREE.Mesh(g, hairMat); c.castShadow = true; torso.add(c); });
  for (const s of [-1, 1]) {
    const ey = 0.64, ex = 0.15, ez = Math.sqrt(radAt(ey) ** 2 - ex * ex);
    const sc = new THREE.Mesh(EYE_GEO, scleraMat); sc.scale.set(1.55, 1.7, 0.5); sc.position.set(s * ex, ey, ez - 0.012); torso.add(sc);
    const e = new THREE.Mesh(EYE_GEO, eyeMat); e.scale.set(1, 1.28, 0.55); e.position.set(s * ex, ey, ez + 0.004); torso.add(e);
    const sh = new THREE.Mesh(SHINE_GEO, shineMat); sh.position.set(s * ex + 0.022, ey + 0.035, ez + 0.03); torso.add(sh);
    const cy = 0.555, cx = 0.28, cz = Math.sqrt(radAt(cy) ** 2 - cx * cx);
    const ch = new THREE.Mesh(new THREE.CircleGeometry(0.06, 16), cheekMat);
    ch.position.set(s * cx * 1.012, cy, cz * 1.012); ch.rotation.y = Math.atan2(s * cx, cz); ch.scale.set(1.25, 0.8, 1); torso.add(ch);
  }
  const mz = radAt(0.51);
  const mouth = new THREE.Mesh(new THREE.CircleGeometry(0.085, 24, Math.PI, Math.PI), mouthMat);
  mouth.position.set(0, 0.53, mz + 0.016); mouth.scale.set(1, 0.85, 1); torso.add(mouth);
  for (let k = 0; k < 6; k++) {
    const tx = -0.0625 + k * 0.025, t = new THREE.Mesh(GRILL_GEO, k === 2 ? diamondMat : goldMat);
    t.position.set(tx, 0.519, Math.sqrt(Math.max(0, mz * mz - tx * tx)) + 0.026); t.rotation.y = Math.atan2(tx, mz); torso.add(t);
  }
  const arms = [], feet = [];
  for (const s of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(s * 0.47, LIFT + 0.46 * TORSO_SY, 0);
    const a = new THREE.Mesh(LIMB_GEO, bodyMat); a.scale.set(0.11, 0.17, 0.11); a.position.set(s * 0.06, -0.09, 0); a.castShadow = true;
    piv.add(a); sq.add(piv); arms.push(piv);
    const hip = new THREE.Group(); hip.position.set(s * 0.17, LIFT + 0.08, 0);
    const leg = new THREE.Mesh(LEG_GEO, pantsMat); leg.position.y = -(LIFT + 0.08) / 2 + 0.02; leg.castShadow = true; hip.add(leg);
    const f = new THREE.Mesh(LIMB_GEO, footMat); f.scale.set(0.18, 0.11, 0.25); f.position.set(0, -(LIFT + 0.08) + 0.05, 0.05); f.castShadow = true;
    [0, 1].forEach(k => { const cf = new THREE.Mesh(CUFF_GEO, pantsMat); cf.rotation.x = Math.PI / 2; cf.position.y = -(LIFT + 0.08) + 0.13 + k * 0.06; cf.scale.setScalar(1 - k * 0.06); hip.add(cf); }); // jeans bunched at the ankle
    hip.add(f); sq.add(hip); feet.push(hip);
  }
  // the same pistol, held out in the hand while shooting
  const handGun = new THREE.Group();
  const hs = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.055), steel); hs.position.set(0, -0.36, 0); handGun.add(hs);
  const hg = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.06, 0.13), polymer); hg.position.set(0, -0.29, -0.07); hg.rotation.x = 0.25; handGun.add(hg);
  handGun.visible = false; arms[0].add(handGun);
  const stars = new THREE.Group(); stars.position.y = LIFT + TORSO_SY + 0.16;
  const starMat = new THREE.MeshBasicMaterial({ color: 0xffe14a });
  for (let k = 0; k < 4; k++) { const st = new THREE.Mesh(STAR_GEO, starMat); const a = k / 4 * Math.PI * 2; st.position.set(Math.cos(a) * 0.36, Math.sin(a * 2) * 0.05, Math.sin(a) * 0.36); stars.add(st); }
  stars.visible = false; sq.add(stars);
  root.visible = false; scene.add(root);
  const props = WANT_PROPS ? makeProps(sq) : null;
  return { root, tilt, sq, arms, feet, gun, handGun, stars, torso, props };
}

/* ================= the victory dance (same routine as the other levels) ================= */
// props, built once per character (called from makeChar)
function makeProps(sq) {
  const P = {};
  // a 40 in a brown paper bag
  const forty = new THREE.Group();
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x6b3a12, roughness: 0.1, transmission: 0.2, clearcoat: 1, transparent: true, opacity: 0.92 });
  const bag = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.26, 16), new THREE.MeshStandardMaterial({ color: 0xb08a5a, roughness: 0.95 })); bag.position.y = 0.0; forty.add(bag);
  const shoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.07, 0.08, 16), glass); shoulder.position.y = 0.17; forty.add(shoulder);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.1, 14), glass); neck.position.y = 0.26; forty.add(neck);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.008, 6, 16), glass); lip.rotation.x = Math.PI / 2; lip.position.y = 0.31; forty.add(lip);
  P.fortyMouth = new THREE.Object3D(); P.fortyMouth.position.y = 0.32; forty.add(P.fortyMouth);
  forty.visible = false; sq.add(forty); P.forty = forty;
  const beer = new THREE.MeshPhysicalMaterial({ color: 0xf2b233, roughness: 0.1, transparent: true, opacity: 0.75, clearcoat: 1 });
  P.stream = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.028, 1, 10), beer); P.stream.visible = false; scene.add(P.stream);
  const pm = beer.clone(); pm.polygonOffset = true; pm.polygonOffsetFactor = -3; pm.polygonOffsetUnits = -3;
  P.puddle = new THREE.Mesh(new THREE.CircleGeometry(1, 24), pm); P.puddle.rotation.x = -Math.PI / 2; P.puddle.visible = false; scene.add(P.puddle);
  // a glass pipe and a lighter
  const pipe = new THREE.Group(), pyrex = new THREE.MeshPhysicalMaterial({ color: 0xe8f6ff, roughness: 0.02, transparent: true, opacity: 0.45, clearcoat: 1 });
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 10), pyrex); tube.rotation.x = Math.PI / 2; tube.position.z = 0.21; pipe.add(tube);
  P.bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 12), new THREE.MeshPhysicalMaterial({ color: 0xe8f6ff, roughness: 0.02, transparent: true, opacity: 0.5, clearcoat: 1, emissive: 0xff6a1a, emissiveIntensity: 0 }));
  P.bulb.position.z = 0.44; pipe.add(P.bulb);
  pipe.visible = false; sq.add(pipe); P.pipe = pipe;
  const lighter = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.11, 0.025), new THREE.MeshPhysicalMaterial({ color: 0xff3b6b, roughness: 0.3, clearcoat: 0.8 })); lighter.add(body);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.025, 0.028), new THREE.MeshStandardMaterial({ color: 0xc8c8d0, metalness: 0.9, roughness: 0.25 })); cap.position.y = 0.068; lighter.add(cap);
  P.flame = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.07, 10), new THREE.MeshBasicMaterial({ color: 0xffa83a })); P.flame.position.y = 0.115; lighter.add(P.flame);
  lighter.visible = false; sq.add(lighter); P.lighter = lighter;
  return P;
}
function hideProps(c) {
  const P = c.props; if (!P) return;
  P.forty.visible = P.pipe.visible = P.lighter.visible = P.stream.visible = P.puddle.visible = false; if (P.wad) P.wad.visible = false;
  c.handGun.visible = false; c.gun.visible = true;
}
const DANCE = [1.4, 2.6, 1.4, 3.2, 1.4, 3.8, 1.4];   // seconds per move
const DANCE_LEN = DANCE.reduce((a, b) => a + b, 0);
const _wp = new THREE.Vector3();
function dance(p, t) {
  const c = p.ch, P = c.props, face = Math.atan2(camera.position.x - p.pos.x, camera.position.z - p.pos.z), PI = Math.PI;
  let tt = t % DANCE_LEN, move = 0; while (tt > DANCE[move]) { tt -= DANCE[move]; move++; }
  const u = tt / DANCE[move];
  let y = 0, yaw = face, sway = 0, lean = 0, aL = -2.2, aR = 2.2, axL = 0, axR = 0, sk = 0, kL = 0, kR = 0;
  hideProps(c);
  if (move === 0) {                       // bounce and clap overhead
    const b = Math.sin(u * PI * 4);
    y = Math.abs(b) * 0.5; sk = -Math.abs(b) * 0.1 + (Math.abs(b) < 0.15 ? 0.12 : 0);
    const clap = Math.sin(u * PI * 8) > 0; aL = clap ? -2.95 : -2.0; aR = -aL; axL = axR = -0.3;
    kL = kR = -0.4 * Math.abs(b);
  } else if (move === 1) {                // gun out, three shots at the sky
    c.handGun.visible = true; c.gun.visible = false;
    axL = -2.95; aL = -0.25; aR = 0.6; axR = -0.2;
    const shots = [0.3, 0.5, 0.7];
    shots.forEach((s, k) => {
      const recoil = Math.max(0, 1 - Math.abs(u - s) * 18);
      axL -= recoil * 0.25; sk -= recoil * 0.05;
      if (p.lastShot !== k && u >= s && u < s + 0.08) {
        p.lastShot = k; c.root.updateMatrixWorld(true); c.handGun.children[0].getWorldPosition(_wp); _wp.y += 0.2;
        _d.set((Math.random() - 0.5) * 0.12, 1, (Math.random() - 0.5) * 0.12).normalize();
        spawnTracer(p, _wp, _d, false); SFX.gun();
      }
    });
    if (u < 0.25) p.lastShot = -1;
    y = Math.abs(Math.sin(u * PI * 6)) * 0.08;
  } else if (move === 2) {                // twirl jump
    y = Math.sin(u * PI) * 1.2; yaw = face + u * PI * 2;
    sk = u < 0.1 ? 0.28 * (1 - u / 0.1) : -0.14 * Math.sin(u * PI);
    aL = -1.5; aR = 1.5; kL = kR = -0.6 * Math.sin(u * PI);
  } else if (move === 3) {                // pull out a 40, raise it, pour some out for the homies
    P.forty.visible = true;
    aL = -0.2; axL = 0.1;
    if (u < 0.3) {                         // raise it up
      const k = Math.sin(u / 0.3 * PI / 2);
      P.forty.position.set(0.62, LIFT + 0.55 + k * 0.6, 0.22); P.forty.rotation.set(0, 0, 0);
      aR = 0.4 + k * 2.2; axR = -0.2;
    } else {                               // tip it over and pour, head bowed
      const k = Math.min(1, (u - 0.3) / 0.12);
      P.forty.position.set(0.7, LIFT + 0.75, 0.3); P.forty.rotation.set(0, 0, -k * 2.4);
      aR = 1.5; axR = -0.5; lean = 0.18 * k;
      if (k >= 1 && u < 0.95) {
        c.root.updateMatrixWorld(true); P.fortyMouth.getWorldPosition(_wp);
        const fy = p.pos.y, len = Math.max(0.05, _wp.y - fy);
        P.stream.visible = true; P.stream.position.set(_wp.x, fy + len / 2, _wp.z); P.stream.scale.set(1, len, 1);
        P.puddle.visible = true; P.puddle.position.set(_wp.x, fy + 0.02, _wp.z); P.puddle.scale.setScalar(Math.min(0.55, 0.05 + (u - 0.42) * 1.1));
        if (Math.random() < 0.03) SFX.pour();
      }
    }
  } else if (move === 4) {                // side sway, waving one arm then the other
    const w = Math.sin(u * PI * 4);
    sway = w * 0.32; y = Math.abs(w) * 0.12;
    aL = w > 0 ? -2.8 + Math.sin(u * PI * 16) * 0.25 : -0.35;
    aR = w > 0 ? 0.35 : 2.8 + Math.sin(u * PI * 16) * 0.25;
    kL = w > 0 ? 0 : -0.5; kR = w > 0 ? -0.5 : 0;
  } else if (move === 5) {                // the glass pipe: up to the lips, light it, hit it, blow it out
    P.pipe.visible = true; P.lighter.visible = true;
    const my = LIFT + 0.53 * TORSO_SY, mz = 0.53;
    P.pipe.position.set(0, my, mz); P.pipe.rotation.set(0.12, -0.3, 0);
    axL = -1.45; aL = 0.55; axR = -1.35; aR = -0.45;
    const lit = u > 0.15 && u < 0.62;
    P.lighter.position.set(0.02, my - 0.13, mz + 0.38); P.lighter.rotation.set(0, 0, 0.1);
    P.flame.visible = lit; if (lit) P.flame.scale.set(1, 0.8 + Math.random() * 0.5, 1);
    P.bulb.material.emissiveIntensity = lit ? 0.6 + Math.random() * 0.5 : Math.max(0, P.bulb.material.emissiveIntensity - 0.05);
    if (lit && Math.random() < 0.25) { c.root.updateMatrixWorld(true); P.bulb.getWorldPosition(_wp); puffSmoke(_wp, 1, 0.1, 0.4, 0.25); }
    if (lit) sk = -0.05 - (u - 0.15) * 0.25;                       // big inhale: stretch tall
    if (u > 0.62 && u < 0.66 && p.lastPuff !== 1) {                 // hold... then blow a cloud
      p.lastPuff = 1; c.root.updateMatrixWorld(true); P.pipe.getWorldPosition(_wp); _wp.y += 0.05;
      const fx = Math.sin(c.root.rotation.y), fz = Math.cos(c.root.rotation.y);
      for (let k = 0; k < 10; k++) { _c2.set(_wp.x + fx * 0.2 * k * 0.15, _wp.y + k * 0.02, _wp.z + fz * 0.2 * k * 0.15); puffSmoke(_c2, 1, 0.5, 0.7, 0.55); }
      SFX.exhale();
    }
    if (u < 0.1) { p.lastPuff = 0; if (p.lastFlick !== 1) { p.lastFlick = 1; SFX.flick(); } }
    if (u > 0.2) p.lastFlick = 0;
    if (u > 0.66) { sk = 0.08 * Math.sin((u - 0.66) * 40) * (1 - u); y = 0; lean = -0.08; }  // a little woozy
  } else {                                // squat down... and pop!
    if (u < 0.45) { const k = Math.sin(u / 0.45 * PI / 2); sk = 0.36 * k; aL = -0.2 - 0.3 * k; aR = 0.2 + 0.3 * k; lean = 0.15 * k; }
    else { const k = (u - 0.45) / 0.55; y = Math.sin(k * PI) * 1.5; sk = -0.26 * Math.sin(k * PI); aL = -3.0; aR = 3.0; kL = kR = -0.7 * Math.sin(k * PI); }
  }
  c.root.position.y = p.pos.y + y; c.root.rotation.y = yaw; p.yaw = p.targetYaw = face;
  c.tilt.rotation.z = sway; c.tilt.rotation.x = lean;
  c.arms[0].rotation.z = aL; c.arms[1].rotation.z = aR; c.arms[0].rotation.x = axL; c.arms[1].rotation.x = axR;
  c.feet[0].rotation.x = kL; c.feet[1].rotation.x = kR;
  c.sq.scale.set(1 + sk * 0.6, 1 - sk, 1 + sk * 0.6); c.sq.position.y = -PIVOT;
}
