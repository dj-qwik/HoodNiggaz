/* ================= street people =================
   Lighter versions of the crew for the crowds: same bean, same face, fewer pieces, shared materials. */
const MATS = new Map();
function mat(col, o = {}) {
  const k = col + JSON.stringify(o);
  if (!MATS.has(k)) MATS.set(k, o.phys ? new THREE.MeshPhysicalMaterial(Object.assign({ color: col, roughness: 0.34, clearcoat: 0.9, clearcoatRoughness: 0.18 }, o.phys)) : new THREE.MeshStandardMaterial(Object.assign({ color: col, roughness: 0.6 }, o)));
  return MATS.get(k);
}
const SKINS = [0x6b4430, 0x4a2e22, 0x8a5a3c, 0x3b2419, 0x5a3826, 0x7a4e34, 0x43291d, 0x654030, 0x80553a, 0xc68a5e, 0xe2b08a, 0xf0c8a0];
const GANG_COL = 0x9b3dff;
const GOLD = new THREE.MeshPhysicalMaterial({ color: 0xffc83a, metalness: 1, roughness: 0.16, clearcoat: 1, emissive: 0x4a3000, emissiveIntensity: 0.5 });
const GUN_M = new THREE.MeshPhysicalMaterial({ color: 0x24232b, roughness: 0.35, metalness: 0.7, clearcoat: 0.4 });
const CAP_GEO = new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
const BRIM_GEO = new THREE.CylinderGeometry(1, 1, 0.04, 20);
const COAT_GEO = bandGeo(0.14, 0.62, 1.13);
const SHIRT_ON = bandGeo(0.26, 0.6, 1.04);
const SMALL_GUN = new THREE.BoxGeometry(0.07, 0.11, 0.34);
// one person: { root, tilt, torso, arms, legs, gun? } with arms/legs on pivots for the walk
function makeNPC(o) {
  const root = new THREE.Group(), scaler = new THREE.Group(), tilt = new THREE.Group(), sq = new THREE.Group();
  scaler.scale.setScalar(CHAR_SCALE * (o.size || 1)); tilt.position.y = PIVOT; sq.position.y = -PIVOT;
  root.add(scaler); scaler.add(tilt); tilt.add(sq);
  const torso = new THREE.Group(); torso.position.y = LIFT; torso.scale.y = TORSO_SY; sq.add(torso);
  const skin = o.gold ? GOLD : mat(o.skin, { phys: {} }), pants = o.gold ? GOLD : mat(o.pants || 0x2f4670);
  const body = new THREE.Mesh(BODY_GEO, skin); body.castShadow = true; torso.add(body);
  torso.add(new THREE.Mesh(PANTS_GEO, pants));
  if (o.shirt != null) torso.add(new THREE.Mesh(o.tank ? SHIRT_GEO : SHIRT_ON, o.gold ? GOLD : mat(o.shirt)));
  if (o.coat != null) torso.add(new THREE.Mesh(COAT_GEO, mat(o.coat, { roughness: 0.95 })));
  if (o.bandana != null) torso.add(new THREE.Mesh(BANDANA_GEO, o.gold ? mat(0xfffafe) : mat(o.bandana, { roughness: 0.5 })));
  if (o.rows) CORNROW_GEOS.forEach((g, k) => { if (k % 2 === 0) torso.add(new THREE.Mesh(g, hairMat)); });
  if (o.cap != null) {
    const c = new THREE.Mesh(CAP_GEO, mat(o.cap)); c.scale.set(radAt(0.86) * 1.1, 0.2, radAt(0.86) * 1.1); c.position.y = 0.84; torso.add(c);
    const br = new THREE.Mesh(BRIM_GEO, mat(o.cap)); br.scale.set(0.22, 1, 0.16); br.position.set(0, 0.85, 0.3); torso.add(br);
  }
  if (o.bun != null) { const b = new THREE.Mesh(LIMB_GEO, mat(o.bun, { roughness: 0.8 })); b.scale.set(0.3, 0.24, 0.3); b.position.set(0, 1.0, -0.06); torso.add(b); }
  if (o.beanie != null) { const b = new THREE.Mesh(CAP_GEO, mat(o.beanie, { roughness: 0.9 })); b.scale.set(radAt(0.84) * 1.08, 0.26, radAt(0.84) * 1.08); b.position.y = 0.8; torso.add(b); }
  if (o.beard) { const b = new THREE.Mesh(LIMB_GEO, mat(0x2a1a12, { roughness: 0.9 })); b.scale.set(0.34, 0.2, 0.16); b.position.set(0, 0.46, radAt(0.46) - 0.02); torso.add(b); }
  for (const s of [-1, 1]) {
    const ey = 0.64, ex = 0.15, ez = Math.sqrt(radAt(ey) ** 2 - ex * ex);
    const sc = new THREE.Mesh(EYE_GEO, scleraMat); sc.scale.set(1.55, 1.7, 0.5); sc.position.set(s * ex, ey, ez - 0.012); torso.add(sc);
    const e = new THREE.Mesh(EYE_GEO, eyeMat); e.scale.set(1, 1.28, 0.55); e.position.set(s * ex, ey, ez + 0.004); torso.add(e);
    if (o.glasses) { const g = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.014, 6, 16), mat(0x2a1650)); g.position.set(s * ex, ey, ez + 0.03); torso.add(g); }
  }
  const mz = radAt(0.51);
  const mouth = new THREE.Mesh(new THREE.CircleGeometry(0.085, 16, Math.PI, Math.PI), mouthMat); mouth.position.set(0, 0.53, mz + 0.016); mouth.scale.set(1, 0.85, 1); torso.add(mouth);
  if (o.chain) { const c = new THREE.Mesh(new THREE.TorusGeometry(radAt(0.5) * 0.9, 0.035, 8, 28), GOLD); c.rotation.x = Math.PI / 2 - 0.5; c.position.set(0, 0.47, 0.06); torso.add(c); }
  if (o.crown) {
    const cr = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.14, 16, 1, true), GOLD); cr.position.y = 1.03; torso.add(cr);
    for (let k = 0; k < 5; k++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 6), GOLD); const a = k / 5 * Math.PI * 2; sp.position.set(Math.sin(a) * 0.23, 1.16, Math.cos(a) * 0.23); torso.add(sp); }
  }
  if (o.copHat) {
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.26, 0.16, 16), mat(0x1d2a52)); h.position.y = 0.95; torso.add(h);
    const br = new THREE.Mesh(BRIM_GEO, mat(0x14151c)); br.scale.set(0.2, 1, 0.14); br.position.set(0, 0.88, 0.26); torso.add(br);
    const bd = new THREE.Mesh(new THREE.OctahedronGeometry(0.05), GOLD); bd.position.set(0, 0.96, 0.29); torso.add(bd);
  }
  const arms = [], legs = [];
  for (const s of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(s * 0.47, LIFT + 0.46 * TORSO_SY, 0);
    const a = new THREE.Mesh(LIMB_GEO, o.sleeve != null ? mat(o.sleeve) : skin); a.scale.set(0.11, 0.17, 0.11); a.position.set(s * 0.06, -0.09, 0); piv.add(a);
    sq.add(piv); arms.push(piv);
    const hip = new THREE.Group(); hip.position.set(s * 0.17, LIFT + 0.08, 0);
    const leg = new THREE.Mesh(LEG_GEO, pants); leg.position.y = -(LIFT + 0.08) / 2 + 0.02; hip.add(leg);
    const f = new THREE.Mesh(LIMB_GEO, mat(o.shoes || 0xf4f4f4)); f.scale.set(0.18, 0.11, 0.25); f.position.set(0, -(LIFT + 0.08) + 0.05, 0.05); hip.add(f);
    sq.add(hip); legs.push(hip);
  }
  let gun = null, flash = null;
  if (o.gun) {
    gun = new THREE.Mesh(SMALL_GUN, o.gold ? GOLD : GUN_M); gun.position.set(0.02, -0.27, 0.12); arms[1].add(gun);
    flash = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), FLASH_M); flash.position.set(0.02, -0.27, 0.36); flash.visible = false; arms[1].add(flash);
  }
  root.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return { root, tilt, sq, torso, arms, legs, gun, flash };
}
const FLASH_M = new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
// what the different kinds of people look like
function lookFor(kind, rng) {
  const skin = pick(rng, SKINS);
  switch (kind) {
    case 'gang': return { skin, pants: pick(rng, [0x2b2b33, 0x2f4670, 0x3a3a42]), shirt: GANG_COL, tank: true, bandana: GANG_COL, rows: true, gun: true };
    case 'golden': return { skin, gold: true, shirt: 0, tank: true, bandana: 0, rows: true, gun: true };
    case 'leader': return { skin, size: 1.45, pants: 0x1a1a22, coat: 0xfffafe, chain: true, crown: true, gun: true, shirt: GANG_COL, tank: true };
    case 'cop': return { skin, pants: 0x1d2a52, shirt: 0x2c4a8c, sleeve: 0x2c4a8c, copHat: true, shoes: 0x14151c };
    case 'grandma': return { skin, size: 0.9, pants: 0x8a7aa8, coat: 0xc7a8e8, bun: 0xd8d8e0, glasses: true, shoes: 0x6b4a8a };
    case 'influencer': return { skin, pants: 0xff9fc6, shirt: 0xff4f9a, bun: 0xffe07a, shoes: 0xfffafe };
    case 'homeless': return { skin, pants: 0x6a5a3a, coat: pick(rng, [0x7a6a4a, 0x5d6a52, 0x8a6a50]), beanie: pick(rng, [0xc0392b, 0x2f6bff, 0x3a3a42]), beard: true, shoes: 0x4a3a2a };
    default: return {
      skin, pants: pick(rng, [0x2f4670, 0x4b6fa8, 0xb59a6e, 0x26262c, 0x6b8a5a, 0x9c8460]),
      shirt: pick(rng, [0xfffafe, 0xff8f45, 0x4ea6ff, 0x4fd59b, 0xffd23f, 0xff74b4, 0xe8323c, 0x9bd0ff]),
      cap: rng() < 0.35 ? pick(rng, [0xe8323c, 0x2f6bff, 0xffd23f, 0x14151c]) : null, bun: rng() < 0.2 ? 0x2a1a12 : null, glasses: rng() < 0.15
    };
  }
}

/* ---------- props for the street scenes ---------- */
function makeGator() {
  const g = new THREE.Group(), m = mat(0x3f9a4a, { phys: { roughness: 0.45 } }), belly = mat(0xc8e07a);
  const body = new THREE.Mesh(LIMB_GEO, m); body.scale.set(0.55, 0.36, 1.6); body.position.y = 0.32; g.add(body);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.8), m); head.position.set(0, 0.32, 1.05); g.add(head);
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.1, 0.72), belly); jaw.position.set(0, 0.17, 1.02); g.add(jaw);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.6, 10), m); tail.rotation.x = -Math.PI / 2; tail.position.set(0, 0.28, -1.5); g.add(tail);
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(EYE_GEO, scleraMat); e.position.set(s * 0.13, 0.48, 0.9); g.add(e);
    const p = new THREE.Mesh(EYE_GEO, eyeMat); p.scale.setScalar(0.6); p.position.set(s * 0.13, 0.5, 0.95); g.add(p);
    [0.6, -0.6].forEach(z => { const l = new THREE.Mesh(LIMB_GEO, m); l.scale.set(0.12, 0.2, 0.14); l.position.set(s * 0.5, 0.14, z); g.add(l); });
  }
  for (let k = 0; k < 5; k++) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.07, 4), mat(0xffffff)); t.rotation.x = Math.PI; t.position.set(-0.14 + k * 0.07, 0.24, 1.38); g.add(t); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return { root: g, tail, jaw };
}
function makeDumpster() {
  const g = new THREE.Group(), m = mat(0x3f8a5a, { phys: { roughness: 0.5 } });
  const box = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.4, 1.5), m); box.position.y = 0.7 + CURB_Y; g.add(box);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.08, 1.6), mat(0x2a2a32)); lid.position.set(0, 1.45 + CURB_Y, 0); lid.rotation.x = -0.25; g.add(lid);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return { root: g };
}
function makeCart() {
  const g = new THREE.Group(), m = mat(0xd8dde8, { metalness: 0.8, roughness: 0.25 });
  const bars = [[0, 0.95, 0.45, 1.3, 0.04, 0.04], [0, 0.95, -0.45, 1.3, 0.04, 0.04], [0.65, 0.95, 0, 0.04, 0.04, 0.9], [-0.65, 0.95, 0, 0.04, 0.04, 0.9],
    [0, 0.45, 0, 1.3, 0.04, 0.9], [-0.85, 1.1, 0, 0.04, 0.04, 0.9]];
  bars.forEach(([x, y, z, a, b, c]) => { const k = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), m); k.position.set(x, y + CURB_Y, z); g.add(k); });
  for (let x = -0.5; x <= 0.6; x += 0.22) { const k = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.5, 0.03), m); k.position.set(x, 0.7 + CURB_Y, 0.45); g.add(k); const k2 = k.clone(); k2.position.z = -0.45; g.add(k2); }
  const stuff = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45, 0), mat(0x7a6a4a)); stuff.position.set(0, 0.95 + CURB_Y, 0); g.add(stuff);
  [[0.55, 0.38], [0.55, -0.38], [-0.55, 0.38], [-0.55, -0.38]].forEach(([x, z]) => { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 10), mat(0x1c1a22)); w.rotation.x = Math.PI / 2; w.position.set(x, 0.1 + CURB_Y, z); g.add(w); });
  return { root: g };
}
function makePotty() {
  const g = new THREE.Group(), m = mat(0x2f6bff, { phys: { roughness: 0.4 } });
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.3, 1.3), m); box.position.y = 1.15 + CURB_Y; g.add(box);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.2, 4), mat(0xfffafe)); roof.rotation.y = Math.PI / 4; roof.position.y = 2.4 + CURB_Y; g.add(roof);
  const hinge = new THREE.Group(); hinge.position.set(-0.6, CURB_Y, 0.66); g.add(hinge);
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.1, 0.06), mat(0x4ea6ff)); door.position.set(0.58, 1.1, 0); hinge.add(door);
  const sign = new THREE.Mesh(new THREE.CircleGeometry(0.12, 12), mat(0x5fe0a5)); sign.position.set(0.95, 1.7, 0.04); hinge.add(sign);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return { root: g, hinge };
}
// the cardboard cop: a flat picture of a cop on a little easel
function makeCutout() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#f2e6d0'; x.fillRect(0, 0, 128, 256);
  x.fillStyle = '#2c4a8c'; x.beginPath(); x.ellipse(64, 160, 46, 70, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#7a4e34'; x.beginPath(); x.ellipse(64, 86, 34, 38, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#1d2a52'; x.fillRect(28, 38, 72, 22); x.fillRect(22, 56, 84, 8);
  x.fillStyle = '#fff'; [50, 78].forEach(e => { x.beginPath(); x.ellipse(e, 86, 9, 11, 0, 0, Math.PI * 2); x.fill(); });
  x.fillStyle = '#111'; [50, 78].forEach(e => { x.beginPath(); x.arc(e + 2, 88, 4, 0, Math.PI * 2); x.fill(); });
  x.fillStyle = '#ffd23f'; x.beginPath(); x.moveTo(64, 130); x.lineTo(72, 146); x.lineTo(64, 156); x.lineTo(56, 146); x.fill();
  x.strokeStyle = '#2a1650'; x.lineWidth = 6; x.strokeRect(3, 3, 122, 250);
  x.fillStyle = '#2a1650'; x.font = 'bold 18px sans-serif'; x.textAlign = 'center'; x.fillText('OFFICER', 64, 232); x.fillText('FRIENDLY', 64, 250);
  const g = new THREE.Group();
  const board = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 2.0), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(c), side: THREE.DoubleSide, roughness: 0.9 }));
  board.position.y = 1.0 + CURB_Y; const pv = new THREE.Group(); pv.position.y = 0; pv.add(board); g.add(pv);
  const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.2, 0.06), mat(0xb07a4a)); leg.position.set(0, 0.6 + CURB_Y, -0.35); leg.rotation.x = 0.35; g.add(leg);
  board.castShadow = true;
  return { root: g, pv };
}
// the hot dog: a sausage in a bun with little legs, running for his life
function makeHotdog() {
  const g = new THREE.Group(), tilt = new THREE.Group(); tilt.position.y = 0.4; g.add(tilt);
  const bun = mat(0xe8b060, { phys: { roughness: 0.6 } }), dog = mat(0xc0502e, { phys: { roughness: 0.3 } });
  [-1, 1].forEach(s => { const b = new THREE.Mesh(capsuleGeo(0.26, 1.2, 14), bun); b.position.set(s * 0.24, 0.95, -0.05); tilt.add(b); });
  const d = new THREE.Mesh(capsuleGeo(0.21, 1.55, 14), dog); d.position.set(0, 1.05, 0.08); tilt.add(d);
  const must = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([...Array(9)].map((_, k) => new THREE.Vector3(Math.sin(k * 1.4) * 0.1, 0.35 + k * 0.18, 0.28))), 40, 0.035, 6), mat(0xffd23f));
  tilt.add(must);
  for (const s of [-1, 1]) {
    const sc = new THREE.Mesh(EYE_GEO, scleraMat); sc.scale.set(1.6, 1.9, 0.6); sc.position.set(s * 0.1, 1.55, 0.26); tilt.add(sc);
    const e = new THREE.Mesh(EYE_GEO, eyeMat); e.scale.set(0.9, 1.0, 0.5); e.position.set(s * 0.1, 1.57, 0.31); tilt.add(e);
  }
  const mouth = new THREE.Mesh(new THREE.CircleGeometry(0.09, 16), mouthMat); mouth.position.set(0, 1.38, 0.29); tilt.add(mouth);
  const arms = [], legs = [];
  for (const s of [-1, 1]) {
    const ap = new THREE.Group(); ap.position.set(s * 0.5, 1.15, 0); const a = new THREE.Mesh(LIMB_GEO, mat(0xfffafe)); a.scale.set(0.09, 0.3, 0.09); a.position.y = -0.2; ap.add(a); tilt.add(ap); arms.push(ap);
    const lp = new THREE.Group(); lp.position.set(s * 0.15, 0.4, 0); const l = new THREE.Mesh(LIMB_GEO, mat(0xc0502e)); l.scale.set(0.08, 0.28, 0.08); l.position.y = -0.2; lp.add(l);
    const f = new THREE.Mesh(LIMB_GEO, mat(0xfffafe)); f.scale.set(0.14, 0.08, 0.2); f.position.set(0, -0.42, 0.05); lp.add(f); tilt.add(lp); legs.push(lp);
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { root: g, tilt, arms, legs, sq: tilt, torso: tilt };
}
function makeBarrel() {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.1, 18), mat(0xe8323c, { phys: { roughness: 0.3 } })); b.position.y = 0.55 + CURB_Y; g.add(b);
  [0.25, 0.85].forEach(y => { const r = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.03, 6, 24), mat(0x8a1a22)); r.rotation.x = Math.PI / 2; r.position.y = y + CURB_Y; g.add(r); });
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.425, 0.425, 0.22, 18, 1, true), mat(0xffd23f)); band.position.y = 0.55 + CURB_Y; g.add(band);
  const sym = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.18, 3), mat(0x1c1a22)); sym.rotation.x = Math.PI / 2; sym.position.set(0, 0.55 + CURB_Y, 0.44); g.add(sym);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { root: g };
}
// the hidden collectible: a little golden pipe that slowly spins and glints
function makeGoldPipe() {
  const g = new THREE.Group(), spin = new THREE.Group(); g.add(spin);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), GOLD); spin.add(bulb);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.55, 10), GOLD); stem.rotation.z = Math.PI / 2; stem.position.x = 0.32; spin.add(stem);
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false })); g.add(glow);
  return { root: g, spin, glow };
}

/* ---------- the rides ---------- */
// a long, low lowrider with tint, wire rims and underglow; ours is black, the rival gang's are purple
function makeCar(paintCol, glowCol, rimGold, opt = {}) {
  const car = new THREE.Group(), body = new THREE.Group(); car.add(body);
  const paint = new THREE.MeshPhysicalMaterial({ color: paintCol, roughness: 0.18, metalness: 0.55, clearcoat: 1, clearcoatRoughness: 0.03 });
  const chrome = new THREE.MeshPhysicalMaterial({ color: 0xe8ecf4, roughness: 0.08, metalness: 1, clearcoat: 1 });
  const rim = rimGold ? GOLD : chrome;
  const tint = new THREE.MeshPhysicalMaterial({ color: 0x0b0a12, roughness: 0.04, metalness: 0.5, clearcoat: 1, transparent: true, opacity: 0.9 });
  const prof = (pts, w) => { const sh = new THREE.Shape(); sh.moveTo(pts[0][0], pts[0][1]); pts.slice(1).forEach(([x, y]) => sh.lineTo(x, y)); sh.closePath(); const g = new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 3 }); g.translate(0, 0, -w / 2); return g; };
  const low = new THREE.Mesh(prof([[-2.85, 0.36], [2.85, 0.36], [3.0, 0.58], [2.9, 0.95], [1.1, 1.03], [-2.2, 1.03], [-2.95, 0.98], [-3.0, 0.6]], 2.0), paint); low.castShadow = true; body.add(low);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 1.74), paint); roof.position.set(-0.5, 1.5, 0); roof.castShadow = true; body.add(roof);
  const inside = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.5, 1.66), new THREE.MeshBasicMaterial({ color: 0x050407 })); inside.position.set(-0.55, 1.25, 0); body.add(inside);
  const seats = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.3, 1.6), new THREE.MeshStandardMaterial({ color: 0x5a2a7a, roughness: 0.8 })); seats.position.set(-0.6, 0.95, 0); body.add(seats);
  const glassPane = (w, h) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), tint);
  const ws = glassPane(1.82, 0.7); ws.position.set(0.95, 1.26, 0); ws.rotation.set(0, Math.PI / 2, 0); ws.rotateX(-0.75); body.add(ws);
  const bw = glassPane(1.8, 0.66); bw.position.set(-1.95, 1.26, 0); bw.rotation.set(0, -Math.PI / 2, 0); bw.rotateX(-0.75); body.add(bw);
  const panes = {};
  [[-1, 'L'], [1, 'R']].forEach(([sd, s]) => {
    const front = glassPane(1.15, 0.44); front.position.set(0.25, 1.26, sd * 0.875); front.rotation.y = sd < 0 ? Math.PI : 0; body.add(front);
    const rear = glassPane(1.15, 0.44); rear.position.set(-1.05, 1.26, sd * 0.875); rear.rotation.y = sd < 0 ? Math.PI : 0; body.add(rear);
    panes[s] = { front, rear };
    [0.95, -0.4, -1.75].forEach(x => { const pl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.48, 0.06), paint); pl.position.set(x, 1.26, sd * 0.88); body.add(pl); });
  });
  [3.02, -3.04].forEach(x => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 2.15), chrome); b.position.set(x, 0.5, 0); body.add(b); });
  [-1, 1].forEach(sd => { const st = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.05, 0.03), chrome); st.position.set(0, 0.74, sd * 1.07); body.add(st); });
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 1.3), chrome); grille.position.set(3.0, 0.78, 0); body.add(grille);
  [-0.78, 0.78].forEach(z => {
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.05, 16), new THREE.MeshStandardMaterial({ color: 0xfffbe0, emissive: 0xfff3b0, emissiveIntensity: 1 })); hl.rotation.z = Math.PI / 2; hl.position.set(3.0, 0.8, z); body.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.42), new THREE.MeshStandardMaterial({ color: 0xff2030, emissive: 0xff1020, emissiveIntensity: 0.9 })); tl.position.set(-3.02, 0.8, z); body.add(tl);
  });
  if (glowCol) { const glow = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.4), new THREE.MeshBasicMaterial({ color: glowCol, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending })); glow.rotation.x = -Math.PI / 2; glow.position.y = 0.03; car.add(glow); }
  const wheels = [];
  const tireG = new THREE.TorusGeometry(0.33, 0.14, 12, 26), rimG = new THREE.CylinderGeometry(0.27, 0.27, 0.2, 20), spokeG = new THREE.BoxGeometry(0.5, 0.025, 0.025);
  const tireM = new THREE.MeshStandardMaterial({ color: 0x18161c, roughness: 0.8 });
  [[1.85, 1], [1.85, -1], [-1.9, 1], [-1.9, -1]].forEach(([x, sd]) => {
    const w = new THREE.Group(); w.position.set(x, 0.46, sd * 1.0); const spin = new THREE.Group(); w.add(spin);
    const tire = new THREE.Mesh(tireG, tireM); tire.castShadow = true; spin.add(tire);
    const r = new THREE.Mesh(rimG, rim); r.rotation.x = Math.PI / 2; spin.add(r);
    for (let k = 0; k < 6; k++) { const sp = new THREE.Mesh(spokeG, rim); sp.rotation.z = k / 6 * Math.PI; sp.position.z = sd * 0.11; spin.add(sp); }
    car.add(w); wheels.push({ w, spin });
  });
  if (opt.convertible) {
    roof.visible = false; inside.visible = false; bw.visible = false;
    Object.values(panes).forEach(p => { p.front.visible = false; p.rear.visible = false; });
    body.children.forEach(m => { if (m.geometry && m.geometry.type === 'BoxGeometry' && m.geometry.parameters.height === 0.48) m.visible = false; });
  }
  if (opt.stripe != null) [-1, 1].forEach(sd => { const st = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.12, 0.02), new THREE.MeshStandardMaterial({ color: opt.stripe, roughness: 0.4 })); st.position.set(0, 0.88, sd * 1.075); body.add(st); });
  if (opt.len) body.scale.x = opt.len;
  scene.add(car);
  return { car, body, wheels, panes, paint, inside };
}
