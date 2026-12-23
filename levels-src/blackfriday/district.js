/* ================= the shopping district =================
   One parking lot ringed by ten busted-open stores, the getaway cars parked in the middle, an exit road
   to the east. Everything that doesn't move is merged into a few meshes; roofs are separate so they can
   lift away when you go inside. */
const CURB_Y = 0;
const LOT = { x0: -38, x1: 38, z0: -24, z1: 24 };
const WALL_H = 4.5, WALL_T = 0.4, DOOR_W = 6.4;
// collision: axis-aligned boxes in x/z with a height
const BOXES = [];
function solid(x0, x1, z0, z1, h, tag) { const b = { x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), h: h || WALL_H, tag }; BOXES.push(b); return b; }

const STORES = [
  { id: 'bestbye', name: 'Best Bye', side: 'N', a: -38, b: -20, c1: '#1d4fd8', c2: '#ffd23f', floor: 0xdfe6f2, stock: ['tv', 'tv', 'console', 'laptop', 'headphones', 'console', 'laptop'] },
  { id: 'walfart', name: 'Walfart', side: 'N', a: -20, b: 4, c1: '#1a6fd1', c2: '#ffc220', floor: 0xe8e6dc, stock: ['tp', 'tp', 'airfryer', 'microwave', 'bike', 'cereal', 'tp', 'airfryer', 'cereal'], piano: true },
  { id: 'footlooker', name: 'Foot Looker', side: 'N', a: 4, b: 20, c1: '#111111', c2: '#ffffff', floor: 0xd8d2cc, stock: ['sneakers', 'sneakers', 'jersey', 'sneakers', 'jersey'] },
  { id: 'appleish', name: 'Apple-ish', side: 'N', a: 20, b: 38, c1: '#f4f4f6', c2: '#1c1c22', floor: 0xf2f2f4, stock: ['phone', 'tablet', 'phone'], limited: 7 },
  { id: 'homedespot', name: 'The Home Despot', side: 'S', a: -38, b: -18, c1: '#f96302', c2: '#ffffff', floor: 0xd9d2c4, stock: ['fridge', 'drill', 'grill', 'chainsaw', 'drill', 'fridge'] },
  { id: 'bedbath', name: 'Bed Bath & Be Gone', side: 'S', a: -18, b: 2, c1: '#1a3a8a', c2: '#ffffff', floor: 0xe6dfef, stock: ['mattress', 'massage', 'clock', 'lamp', 'lamp', 'mattress'] },
  { id: 'gamestopped', name: 'GameStopped', side: 'S', a: 2, b: 20, c1: '#e8202a', c2: '#111111', floor: 0xe2dde8, stock: ['game', 'figure', 'game', 'figure', 'game'] },
  { id: 'petsmartass', name: 'PetSmartass', side: 'S', a: 20, b: 38, c1: '#d0103a', c2: '#ffffff', floor: 0xe0eef0, stock: ['aquarium', 'cattree', 'parrot', 'dogbed', 'aquarium'] },
  { id: 'victoria', name: "Victoria's Regret", side: 'W', a: -20, b: 0, c1: '#e85a9c', c2: '#111111', floor: 0xf6dce8, stock: ['perfume', 'lingerie', 'perfume', 'lingerie'] },
  { id: 'dollar', name: 'Dollar General Disorder', side: 'W', a: 0, b: 20, c1: '#ffdf00', c2: '#111111', floor: 0xece6c8, stock: ['candle', 'snacks', 'bleach', 'snacks', 'candle'] },
];
const STORE_DEPTH = 14;
// every store as a box: the front faces the lot
STORES.forEach(s => {
  if (s.side === 'N') Object.assign(s, { x0: s.a, x1: s.b, z0: LOT.z1, z1: LOT.z1 + STORE_DEPTH, out: [0, -1] });
  if (s.side === 'S') Object.assign(s, { x0: s.a, x1: s.b, z0: LOT.z0 - STORE_DEPTH, z1: LOT.z0, out: [0, 1] });
  if (s.side === 'W') Object.assign(s, { x0: LOT.x0 - STORE_DEPTH, x1: LOT.x0, z0: s.a, z1: s.b, out: [1, 0] });
  s.cx = (s.x0 + s.x1) / 2; s.cz = (s.z0 + s.z1) / 2;
  // the spot just outside the front, and just inside it: bots walk through these
  const fx = s.side === 'W' ? s.x1 : s.cx, fz = s.side === 'N' ? s.z0 : s.side === 'S' ? s.z1 : s.cz;
  s.door = [fx + s.out[0] * 2.5, fz + s.out[1] * 2.5]; s.inside = [fx - s.out[0] * 2.5, fz - s.out[1] * 2.5];
});
const storeAt = (x, z) => STORES.find(s => x > s.x0 + 0.2 && x < s.x1 - 0.2 && z > s.z0 + 0.2 && z < s.z1 - 0.2) || null;

/* ---------- the merchandise ----------
   value in dollars, size (how much cart it fills: a cart holds 8), weight (how much it slows you),
   fragile ones break when they land hard. */
const ITEMS = {
  tp: { name: 'Toilet paper', v: 12, size: 1, w: 0.4 },
  cereal: { name: 'Cereal', v: 6, size: 0.6, w: 0.3 },
  airfryer: { name: 'Air fryer', v: 89, size: 1.2, w: 1 },
  microwave: { name: 'Microwave', v: 149, size: 1.5, w: 1.5 },
  bike: { name: 'Bike', v: 329, size: 3, w: 2 },
  piano: { name: 'Grand piano', v: 12000, size: 7, w: 8, two: true },
  tv: { name: '75" OLED TV', v: 2999, size: 4, w: 3, frag: true },
  console: { name: 'Game console', v: 599, size: 1, w: 1, frag: true },
  laptop: { name: 'Laptop', v: 1499, size: 1, w: 0.8, frag: true },
  headphones: { name: 'Headphones', v: 349, size: 0.5, w: 0.3 },
  sneakers: { name: 'Designer sneakers', v: 250, size: 0.5, w: 0.3 },
  jersey: { name: 'Jersey', v: 120, size: 0.4, w: 0.2 },
  phone: { name: 'Phone', v: 1099, size: 0.2, w: 0.2, frag: true },
  tablet: { name: 'Tablet', v: 899, size: 0.4, w: 0.3, frag: true },
  fridge: { name: 'Refrigerator', v: 3499, size: 5, w: 6 },
  drill: { name: 'Power drill', v: 199, size: 0.8, w: 1 },
  grill: { name: 'Grill', v: 499, size: 3, w: 3 },
  chainsaw: { name: 'Chainsaw', v: 329, size: 1.2, w: 1.5 },
  mattress: { name: 'Mattress', v: 899, size: 5, w: 3, tall: true },
  massage: { name: 'Massage chair', v: 4999, size: 5, w: 6 },
  clock: { name: 'Grandfather clock', v: 2500, size: 4, w: 4, top: true },
  lamp: { name: 'Lamp', v: 79, size: 0.8, w: 0.5, frag: true },
  game: { name: 'Video game', v: 60, size: 0.2, w: 0.1 },
  figure: { name: 'Collectible figure', v: 20, size: 0.4, w: 0.2, random: true },
  aquarium: { name: 'Aquarium', v: 400, size: 2.5, w: 3, frag: true },
  cattree: { name: 'Cat tree', v: 150, size: 2, w: 1.5 },
  parrot: { name: 'Parrot', v: 1200, size: 0.5, w: 0.2, bird: true },
  dogbed: { name: 'Dog bed', v: 60, size: 1.5, w: 0.5 },
  perfume: { name: 'Perfume', v: 95, size: 0.3, w: 0.2, frag: true },
  lingerie: { name: 'Lingerie', v: 60, size: 0.2, w: 0.1 },
  candle: { name: 'Candle', v: 3, size: 0.3, w: 0.3 },
  snacks: { name: 'Snacks', v: 2, size: 0.3, w: 0.2 },
  bleach: { name: 'Bleach', v: 4, size: 0.3, w: 0.4 },
  // legendary loot: one or two show up in the middle of the lot each round
  goldtoilet: { name: 'The Golden Toilet', v: 15000, size: 4, w: 7, legend: true },
  celebfryer: { name: 'Signed Celebrity Air Fryer', v: 8000, size: 1.2, w: 1, legend: true, wanted: true },
  leconsole: { name: 'Limited Edition Console', v: 10000, size: 1, w: 1, legend: true, beacon: true },
  dino: { name: 'Life-Size Dinosaur Statue', v: 12500, size: 7, w: 7, legend: true },
  gummy: { name: "World's Largest Gummy Bear", v: 7500, size: 3, w: 2, legend: true, bouncy: true },
  goldcart: { name: 'Solid Gold Shopping Cart', v: 20000, size: 6, w: 6, legend: true },
  cards: { name: 'Sealed Trading Cards (maybe)', v: 25000, size: 0.4, w: 0.2, legend: true, fake: true },
};
const LEGENDS = Object.keys(ITEMS).filter(k => ITEMS[k].legend);

/* ---------- what the merchandise looks like ----------
   Each kind is one merged mesh coloured per vertex: a handful of boxes, cylinders and spheres. */
const ITEM_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.05, emissive: 0xffffff, emissiveIntensity: 0 });
const ITEM_GOLD = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.15, metalness: 1, clearcoat: 1, emissive: 0x4a3000, emissiveIntensity: 0.4 });
const GEO_CACHE = {};
function partsGeo(parts) {
  const B = new Batch();
  parts.forEach(([shape, dims, pos, col, rot]) => {
    const g = shape === 'box' ? UNIT_BOX : shape === 'cyl' ? new THREE.CylinderGeometry(0.5, 0.5, 1, 16) : shape === 'sph' ? new THREE.SphereGeometry(0.5, 14, 10) : shape === 'cone' ? new THREE.ConeGeometry(0.5, 1, 12) : new THREE.TorusGeometry(0.5, 0.15, 8, 18);
    _m4.compose(_v.set(pos[0], pos[1], pos[2]), _q.setFromEuler(new THREE.Euler(...(rot || [0, 0, 0]))), _s.set(dims[0], dims[1], dims[2]));
    B.geo(g, _m4, col, true);
  });
  const m = B.mesh(ITEM_MAT); m.geometry.computeBoundingBox(); return m.geometry;
}
const C = { blk: 0x22212a, wht: 0xf6f4f8, chrome: 0xcfd6e2, gold: 0xffc83a, wood: 0xa8754a, red: 0xe8323c, blue: 0x2f6bff, grn: 0x3fbf6a, pink: 0xff74b4, scr: 0x2a3e7a };
const SHAPES = {
  tp: [['cyl', [0.5, 0.42, 0.5], [0, 0.21, 0], C.wht], ['cyl', [0.18, 0.43, 0.18], [0, 0.21, 0], 0xb8b0a8]],
  cereal: [['box', [0.32, 0.45, 0.12], [0, 0.225, 0], 0xffb020], ['box', [0.2, 0.12, 0.13], [0, 0.3, 0], C.red]],
  airfryer: [['cyl', [0.42, 0.45, 0.42], [0, 0.225, 0], C.blk], ['box', [0.22, 0.1, 0.06], [0, 0.32, 0.2], 0x8ad8ff]],
  microwave: [['box', [0.6, 0.36, 0.42], [0, 0.18, 0], C.wht], ['box', [0.36, 0.26, 0.02], [-0.06, 0.18, 0.21], C.scr]],
  bike: [['tor', [0.55, 0.55, 0.55], [-0.45, 0.32, 0], C.blk, [0, 0, 0]], ['tor', [0.55, 0.55, 0.55], [0.45, 0.32, 0], C.blk], ['box', [0.9, 0.06, 0.06], [0, 0.5, 0], C.red, [0, 0, 0.3]], ['box', [0.06, 0.4, 0.06], [-0.2, 0.62, 0], C.red]],
  piano: [['box', [1.5, 0.35, 1.8], [0, 0.95, 0], C.blk], ['box', [1.5, 0.3, 0.7], [0, 1.25, 0.55], C.blk, [-0.5, 0, 0]], ['box', [1.4, 0.06, 0.25], [0, 0.98, -0.95], C.wht], ['cyl', [0.1, 0.8, 0.1], [-0.6, 0.4, -0.7], C.blk], ['cyl', [0.1, 0.8, 0.1], [0.6, 0.4, -0.7], C.blk], ['cyl', [0.1, 0.8, 0.1], [0, 0.4, 0.7], C.blk]],
  tv: [['box', [1.7, 1.0, 0.07], [0, 0.6, 0], C.blk], ['box', [1.6, 0.9, 0.02], [0, 0.6, 0.04], 0x3a5a9a], ['box', [0.5, 0.06, 0.25], [0, 0.05, 0], C.blk]],
  console: [['box', [0.45, 0.12, 0.35], [0, 0.06, 0], C.wht], ['box', [0.46, 0.03, 0.36], [0, 0.13, 0], C.blk]],
  laptop: [['box', [0.45, 0.03, 0.32], [0, 0.015, 0], 0xb8bcc8], ['box', [0.45, 0.3, 0.02], [0, 0.16, -0.15], 0xb8bcc8, [-0.25, 0, 0]]],
  headphones: [['tor', [0.3, 0.3, 0.3], [0, 0.18, 0], C.red, [0, 0, 0]], ['sph', [0.12, 0.14, 0.08], [-0.14, 0.08, 0], C.blk], ['sph', [0.12, 0.14, 0.08], [0.14, 0.08, 0], C.blk]],
  sneakers: [['box', [0.15, 0.1, 0.32], [-0.09, 0.05, 0], C.wht], ['box', [0.15, 0.1, 0.32], [0.09, 0.05, 0], C.wht], ['box', [0.15, 0.04, 0.3], [-0.09, 0.11, -0.03], C.red], ['box', [0.15, 0.04, 0.3], [0.09, 0.11, -0.03], C.red]],
  jersey: [['box', [0.42, 0.06, 0.36], [0, 0.03, 0], C.blue], ['box', [0.12, 0.07, 0.1], [0, 0.04, 0], C.wht]],
  phone: [['box', [0.1, 0.02, 0.2], [0, 0.01, 0], C.blk], ['box', [0.09, 0.005, 0.18], [0, 0.022, 0], 0x6ab0ff]],
  tablet: [['box', [0.26, 0.02, 0.34], [0, 0.01, 0], 0x9aa0ac], ['box', [0.24, 0.005, 0.32], [0, 0.022, 0], 0x6ab0ff]],
  fridge: [['box', [0.85, 1.85, 0.75], [0, 0.925, 0], 0xe8ecf2], ['box', [0.03, 0.5, 0.04], [0.3, 1.3, 0.39], C.chrome], ['box', [0.03, 0.4, 0.04], [0.3, 0.5, 0.39], C.chrome], ['box', [0.86, 0.02, 0.76], [0, 1.2, 0], 0xb8bcc8]],
  drill: [['box', [0.1, 0.12, 0.3], [0, 0.22, 0], 0xffc020], ['box', [0.08, 0.22, 0.1], [0, 0.1, -0.06], C.blk], ['cyl', [0.03, 0.12, 0.03], [0, 0.22, 0.2], C.chrome, [Math.PI / 2, 0, 0]]],
  grill: [['sph', [0.75, 0.5, 0.5], [0, 0.85, 0], C.blk], ['box', [0.06, 0.6, 0.06], [-0.25, 0.3, 0], C.blk], ['box', [0.06, 0.6, 0.06], [0.25, 0.3, 0], C.blk], ['box', [0.7, 0.03, 0.45], [0, 0.4, 0], C.chrome]],
  chainsaw: [['box', [0.22, 0.24, 0.32], [0, 0.12, 0], 0xf96302], ['box', [0.06, 0.06, 0.6], [0, 0.1, 0.42], C.chrome]],
  mattress: [['box', [1.5, 0.28, 2.0], [0, 0.14, 0], C.wht], ['box', [1.52, 0.06, 2.02], [0, 0.26, 0], 0x9bd0ff]],
  massage: [['box', [0.8, 0.5, 0.8], [0, 0.35, 0], C.blk], ['box', [0.8, 0.95, 0.3], [0, 0.95, -0.3], C.blk, [-0.2, 0, 0]], ['box', [0.2, 0.3, 0.8], [-0.45, 0.65, 0], 0x4a4a55], ['box', [0.2, 0.3, 0.8], [0.45, 0.65, 0], 0x4a4a55]],
  clock: [['box', [0.55, 2.0, 0.35], [0, 1.0, 0], C.wood], ['cyl', [0.4, 0.04, 0.4], [0, 1.6, 0.18], C.gold, [Math.PI / 2, 0, 0]], ['box', [0.05, 0.6, 0.02], [0, 0.8, 0.18], C.gold]],
  lamp: [['cyl', [0.25, 0.04, 0.25], [0, 0.02, 0], C.blk], ['cyl', [0.04, 0.7, 0.04], [0, 0.37, 0], C.chrome], ['cone', [0.42, 0.3, 0.42], [0, 0.82, 0], 0xfff0c8]],
  game: [['box', [0.15, 0.02, 0.2], [0, 0.01, 0], C.blue], ['box', [0.13, 0.005, 0.16], [0, 0.022, 0], C.red]],
  figure: [['box', [0.22, 0.32, 0.12], [0, 0.16, 0], 0xff9f2a], ['sph', [0.1, 0.12, 0.08], [0, 0.22, 0.05], 0xffd9a0]],
  aquarium: [['box', [1.0, 0.6, 0.5], [0, 0.3, 0], 0x6ad0ff], ['box', [1.02, 0.06, 0.52], [0, 0.6, 0], C.blk], ['box', [1.02, 0.06, 0.52], [0, 0.03, 0], C.blk], ['sph', [0.12, 0.1, 0.04], [0.2, 0.3, 0], 0xff8a2a]],
  cattree: [['box', [0.6, 0.06, 0.6], [0, 0.03, 0], 0xb59a6e], ['cyl', [0.14, 1.3, 0.14], [0, 0.7, 0], 0xd8c8a8], ['box', [0.45, 0.06, 0.45], [0, 0.8, 0], 0xb59a6e], ['box', [0.5, 0.25, 0.45], [0, 1.4, 0], 0xb59a6e]],
  parrot: [['sph', [0.2, 0.3, 0.2], [0, 0.2, 0], C.red], ['sph', [0.14, 0.14, 0.14], [0, 0.42, 0.03], C.red], ['cone', [0.05, 0.08, 0.05], [0, 0.42, 0.12], 0xffd23f, [Math.PI / 2, 0, 0]], ['box', [0.08, 0.2, 0.04], [0, 0.08, -0.12], C.blue]],
  dogbed: [['cyl', [0.9, 0.2, 0.9], [0, 0.1, 0], 0x8a6a50], ['cyl', [0.7, 0.05, 0.7], [0, 0.2, 0], 0xd8c8a8]],
  perfume: [['box', [0.1, 0.14, 0.06], [0, 0.07, 0], 0xff9fd0], ['cyl', [0.04, 0.05, 0.04], [0, 0.16, 0], C.gold]],
  lingerie: [['sph', [0.16, 0.06, 0.12], [-0.08, 0.03, 0], C.pink], ['sph', [0.16, 0.06, 0.12], [0.08, 0.03, 0], C.pink]],
  candle: [['cyl', [0.12, 0.16, 0.12], [0, 0.08, 0], 0xff9fc6]],
  snacks: [['box', [0.2, 0.26, 0.06], [0, 0.13, 0], 0xff3a3a], ['box', [0.12, 0.06, 0.065], [0, 0.18, 0], C.gold]],
  bleach: [['box', [0.14, 0.26, 0.1], [0, 0.13, 0], C.wht], ['cyl', [0.05, 0.05, 0.05], [0, 0.28, 0], C.blue]],
  goldtoilet: [['cyl', [0.5, 0.42, 0.65], [0, 0.21, 0.08], C.gold], ['tor', [0.5, 0.5, 0.42], [0, 0.44, 0.1], C.gold, [Math.PI / 2, 0, 0]], ['box', [0.5, 0.55, 0.22], [0, 0.6, -0.25], C.gold]],
  celebfryer: [['cyl', [0.45, 0.48, 0.45], [0, 0.24, 0], C.gold], ['box', [0.24, 0.1, 0.06], [0, 0.34, 0.22], 0xff4f9a]],
  leconsole: [['box', [0.5, 0.14, 0.38], [0, 0.07, 0], 0x7c4dff], ['box', [0.51, 0.03, 0.39], [0, 0.15, 0], C.gold]],
  dino: [['sph', [1.0, 0.9, 2.0], [0, 1.2, 0], C.grn], ['sph', [0.5, 0.5, 0.8], [0, 1.9, 1.3], C.grn], ['cone', [0.4, 1.6, 0.4], [0, 1.0, -1.6], C.grn, [-Math.PI / 2 + 0.3, 0, 0]], ['box', [0.25, 0.8, 0.25], [-0.35, 0.4, 0.3], C.grn], ['box', [0.25, 0.8, 0.25], [0.35, 0.4, 0.3], C.grn], ['box', [0.25, 0.8, 0.25], [-0.35, 0.4, -0.5], C.grn], ['box', [0.25, 0.8, 0.25], [0.35, 0.4, -0.5], C.grn]],
  gummy: [['sph', [0.9, 1.0, 0.7], [0, 0.6, 0], 0xff3a4a], ['sph', [0.6, 0.6, 0.5], [0, 1.4, 0], 0xff3a4a], ['sph', [0.22, 0.22, 0.2], [-0.25, 1.68, 0], 0xff3a4a], ['sph', [0.22, 0.22, 0.2], [0.25, 1.68, 0], 0xff3a4a], ['sph', [0.25, 0.4, 0.25], [-0.42, 0.75, 0], 0xff3a4a], ['sph', [0.25, 0.4, 0.25], [0.42, 0.75, 0], 0xff3a4a]],
  goldcart: [['box', [1.3, 0.04, 0.9], [0, 0.45, 0], C.gold], ['box', [1.3, 0.5, 0.04], [0, 0.7, 0.45], C.gold], ['box', [1.3, 0.5, 0.04], [0, 0.7, -0.45], C.gold], ['box', [0.04, 0.5, 0.9], [0.65, 0.7, 0], C.gold], ['box', [0.04, 0.04, 0.9], [-0.85, 1.05, 0], C.gold], ['box', [0.04, 0.5, 0.9], [-0.65, 0.7, 0], C.gold]],
  cards: [['box', [0.2, 0.08, 0.28], [0, 0.04, 0], 0xffd23f], ['box', [0.16, 0.085, 0.2], [0, 0.04, 0], C.blue]],
};
function itemGeo(kind) { return GEO_CACHE[kind] || (GEO_CACHE[kind] = partsGeo(SHAPES[kind])); }
// how tall and wide each kind is, once its mesh is built (for stacking in carts and catching)
function itemDims(kind) { const g = itemGeo(kind), b = g.boundingBox; return { h: b.max.y - b.min.y, r: Math.max(b.max.x - b.min.x, b.max.z - b.min.z) / 2 }; }

/* ---------- signs ---------- */
function signTexture(s) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96; const x = c.getContext('2d');
  x.fillStyle = s.c1; x.fillRect(0, 0, 512, 96);
  x.fillStyle = s.c2; x.font = `bold ${s.name.length > 16 ? 38 : 50}px "Lilita One", "Arial Black", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(s.name.toUpperCase(), 256, 50);
  x.strokeStyle = 'rgba(0,0,0,0.25)'; x.lineWidth = 8; x.strokeRect(4, 4, 504, 88);
  // a crack or two: it's been a night
  x.strokeStyle = 'rgba(0,0,0,0.45)'; x.lineWidth = 3; x.beginPath(); x.moveTo(380, 0); x.lineTo(360, 40); x.lineTo(390, 70); x.stroke();
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}

/* ---------- building it ---------- */
const DISTRICT = { shelves: [], windows: [], fires: [], lamps: [] };
const GLASS_MAT = new THREE.MeshPhysicalMaterial({ color: 0xbfe6ff, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.32, clearcoat: 1, depthWrite: false });
function buildDistrict(seed) {
  const rng = mulberry(seed ^ 0x2545f491);
  const G = new Batch();
  BOXES.length = 0; DISTRICT.shelves.length = 0; DISTRICT.windows.length = 0; DISTRICT.fires.length = 0; DISTRICT.lamps.length = 0;
  // the lot: asphalt, parking lines, a kerbed island in the middle
  G.box(0, -0.06, 0, 220, 0.1, 160, 0x6a6088, 0, false);
  G.box((LOT.x0 + 53) / 2, -0.02, 0, 53 - LOT.x0, 0.06, LOT.z1 - LOT.z0, 0x3a3450, 0, false);   // asphalt: top at 0.01
  for (let x = -34; x <= 34; x += 4) { G.box(x, 0.012, 14, 0.14, 0.02, 5, 0xf4f0fa, 0, false); G.box(x, 0.012, -14, 0.14, 0.02, 5, 0xf4f0fa, 0, false); }
  G.box(0, 0.012, 0, 52, 0.02, 0.16, 0xffd23f, 0, false);
  // exit road east, and the sidewalk round the stores
  G.box(77, -0.02, 0, 48, 0.06, 16, 0x3a3450, 0, false);   // the exit road carries on from the lot's edge
  for (let x = 42; x < 84; x += 6) G.box(x, 0.012, 0, 3, 0.02, 0.2, 0xffd23f, 0, false);
  // the stores
  STORES.forEach(s => buildStore(G, s, rng));
  // corner walls that close the gaps
  [[LOT.x0 - STORE_DEPTH, LOT.x0, LOT.z1, LOT.z1 + STORE_DEPTH], [LOT.x0 - STORE_DEPTH, LOT.x0, LOT.z0 - STORE_DEPTH, LOT.z0]].forEach(([x0, x1, z0, z1]) => {
    G.box((x0 + x1) / 2, (WALL_H + 0.03) / 2, (z0 + z1) / 2, x1 - x0, WALL_H + 0.03, z1 - z0, 0xb8aed0); solid(x0, x1, z0, z1, WALL_H, 'wall');
  });
  [[-20, -24], [20, 24]].forEach(([z0, z1]) => { G.box(LOT.x0 - STORE_DEPTH / 2, (WALL_H + 0.03) / 2, (z0 + z1) / 2, STORE_DEPTH, WALL_H + 0.03, Math.abs(z1 - z0), 0xb8aed0); solid(LOT.x0 - STORE_DEPTH, LOT.x0, z0, z1, WALL_H, 'wall'); });
  // east side: a low wall with the exit gap in the middle
  [[-24, -8], [8, 24]].forEach(([z0, z1]) => { G.box(LOT.x1 + 2, 0.5, (z0 + z1) / 2, 0.6, 1.0, z1 - z0, 0x9a90b0); solid(LOT.x1 + 1.7, LOT.x1 + 2.3, z0, z1, 1.0, 'wall'); });
  solid(LOT.x1 + 2.6, LOT.x1 + 50, -9, -8.4, 1, 'wall'); solid(LOT.x1 + 2.6, LOT.x1 + 50, 8.4, 9, 1, 'wall');
  G.box(LOT.x1 + 26.3, 0.49, -8.7, 47.4, 0.98, 0.6, 0x9a90b0); G.box(LOT.x1 + 26.3, 0.49, 8.7, 47.4, 0.98, 0.6, 0x9a90b0);
  // riot dressing: busted planters, burning trash cans, broken glass
  for (let k = 0; k < 10; k++) {
    const x = -34 + rng() * 68, z = (rng() < 0.5 ? -1 : 1) * (9 + rng() * 12);
    if (Math.abs(z) < 11 && Math.abs(x) < 26) continue;
    G.geo(new THREE.CylinderGeometry(0.36, 0.32, 0.95, 12), _m4.makeTranslation(x, 0.48, z), 0x5d7a62); solid(x - 0.4, x + 0.4, z - 0.4, z + 0.4, 1, 'can');
    DISTRICT.fires.push([x, 1.0, z, 0.6]);
  }
  const city = G.mesh(CITY_MAT); city.receiveShadow = true; city.castShadow = true;
  return city;
}
function buildStore(G, s, rng) {
  const wall = new THREE.Color(0xc8bcdc).lerp(new THREE.Color(s.c1), 0.18).getHex(), trim = new THREE.Color(s.c1).getHex();
  const floorC = new THREE.Color(s.floor).multiplyScalar(0.62).lerp(new THREE.Color(s.c1), 0.12).getHex();
  const { x0, x1, z0, z1 } = s;
  G.box((x0 + x1) / 2, 0.0, (z0 + z1) / 2, x1 - x0 - 0.2, 0.04, z1 - z0 - 0.2, floorC, 0, false);   // floor top at 0.02
  // checkerboard tiles so the floor reads as a store floor
  for (let tx = x0 + 1; tx < x1 - 0.5; tx += 2) for (let tz = z0 + 1; tz < z1 - 0.5; tz += 2) if (((tx - x0) / 2 + (tz - z0) / 2) % 2 < 1) G.box(tx, 0.027, tz, 1.96, 0.006, 1.96, new THREE.Color(floorC).multiplyScalar(0.88).getHex(), 0, false);
  // three solid walls and a front that's mostly smashed open
  const seg = (ax, az, bx, bz, h = WALL_H, t = WALL_T) => { const cx = (ax + bx) / 2, cz = (az + bz) / 2, lx = Math.abs(bx - ax) || t, lz = Math.abs(bz - az) || t; G.box(cx, h / 2, cz, lx, h, lz, wall); solid(cx - lx / 2, cx + lx / 2, cz - lz / 2, cz + lz / 2, WALL_H, 'wall'); };
  const SIDE_H = WALL_H - 0.02;
  const front = s.side === 'N' ? 'z0' : s.side === 'S' ? 'z1' : 'x1';
  // the front: a pillar at each end, a wide doorway in the middle (big enough for a cart),
  // and display windows either side, which break when something big hits them
  const fr = s.side === 'W' ? [z0, z1] : [x0, x1], mid = (fr[0] + fr[1]) / 2, fpos = s[front];
  const frontSeg = (a, b) => s.side === 'W' ? [fpos, a, fpos, b] : [a, fpos, b, fpos];
  const back = s.side === 'N' ? z1 : s.side === 'S' ? z0 : x0;
  // side walls are half thickness and sit just inside the store, so neighbours' walls meet back to back instead of overlapping
  if (s.side === 'W') { seg(back, z0, back, z1); seg(x0 + 0.2, z0 + 0.1, x1 - 0.2, z0 + 0.1, SIDE_H, 0.2); seg(x0 + 0.2, z1 - 0.1, x1 - 0.2, z1 - 0.1, SIDE_H, 0.2); }
  else { seg(x0, back, x1, back); seg(x0 + 0.1, z0 + 0.2, x0 + 0.1, z1 - 0.2, SIDE_H, 0.2); seg(x1 - 0.1, z0 + 0.2, x1 - 0.1, z1 - 0.2, SIDE_H, 0.2); }
  seg(...frontSeg(fr[0], fr[0] + 0.6)); seg(...frontSeg(fr[1] - 0.6, fr[1]));
  s.opening = [mid - DOOR_W / 2, mid + DOOR_W / 2];
  [[fr[0] + 0.6, mid - DOOR_W / 2], [mid + DOOR_W / 2, fr[1] - 0.6]].forEach(([a, b]) => {
    const [ax, az, bx, bz] = frontSeg(a, b), cx = (ax + bx) / 2, cz = (az + bz) / 2, lx = Math.abs(bx - ax) || 0.12, lz = Math.abs(bz - az) || 0.12;
    G.box(cx, 0.3, cz, lx + (lx > 1 ? 0 : 0.3), 0.6, lz + (lz > 1 ? 0 : 0.3), trim);   // the sill
    const pane = new THREE.Mesh(new THREE.BoxGeometry(lx, WALL_H - 1.6, lz), GLASS_MAT); pane.position.set(cx, 0.6 + (WALL_H - 1.6) / 2, cz);
    const box = solid(cx - lx / 2 - 0.08, cx + lx / 2 + 0.08, cz - lz / 2 - 0.08, cz + lz / 2 + 0.08, WALL_H, 'glass');
    const w = { id: DISTRICT.windows.length, mesh: pane, box, store: s, x: cx, z: cz, broken: false }; box.win = w; DISTRICT.windows.push(w);
  });
  const lintel = new THREE.Mesh(s.side === 'W' ? new THREE.BoxGeometry(WALL_T + 0.08, 1.0, z1 - z0 - 1.3) : new THREE.BoxGeometry(x1 - x0 - 1.3, 1.0, WALL_T + 0.08), new THREE.MeshStandardMaterial({ color: wall, roughness: 0.6, transparent: true }));
  lintel.position.set(s.side === 'W' ? fpos : s.cx, WALL_H - 0.51, s.side === 'W' ? s.cz : fpos); s.lintel = lintel;
  // shattered glass on the ground out front
  for (let k = 0; k < 14; k++) {
    const u = rng(), [gx, gz] = s.side === 'W' ? [x1 + 0.3 + rng() * 2.5, z0 + u * (z1 - z0)] : [x0 + u * (x1 - x0), s[front] + s.out[1] * (0.3 + rng() * 2.5)];
    G.box(gx, 0.034, gz, 0.15 + rng() * 0.3, 0.012, 0.1 + rng() * 0.25, 0xbfe6ff, rng() * 3, false);
  }
  // shelves in rows parallel to the front, with aisles between
  s.slots = [];
  const along = s.side === 'W' ? [z0, z1] : [x0, x1], deep = s.side === 'W' ? [x1, x0] : s.side === 'N' ? [z0, z1] : [z1, z0];
  const dir = Math.sign(deep[1] - deep[0]);
  for (const d of [5.0, 9.6]) {
    const dd = deep[0] + dir * d, a0 = along[0] + 2.6, a1 = along[1] - 2.6, L = a1 - a0;
    const [cx, cz] = s.side === 'W' ? [dd, (a0 + a1) / 2] : [(a0 + a1) / 2, dd];
    const sx = s.side === 'W' ? 1.0 : L, sz = s.side === 'W' ? L : 1.0;
    const shelf = { x: cx, z: cz, sx, sz, box: solid(cx - sx / 2, cx + sx / 2, cz - sz / 2, cz + sz / 2, 1.6, 'shelf'), store: s };
    DISTRICT.shelves.push(shelf);
    // spots for stock along the top of each shelf, and big things on the floor in front of it
    for (let u = a0 + 0.9; u < a1 - 0.4; u += 1.9) {
      const p = s.side === 'W' ? [dd, u] : [u, dd];
      s.slots.push({ x: p[0], y: 1.62, z: p[1], shelf, big: false });
      const q = s.side === 'W' ? [dd - dir * 1.35, u] : [u, dd - dir * 1.35];
      if (Math.round((u - a0 - 0.9) / 1.9) % 2 === 0) s.slots.push({ x: q[0], y: 0.025, z: q[1], shelf: null, big: true });
    }
  }
  // the shelves themselves (a separate mesh each, so they can topple)
  DISTRICT.shelves.filter(sh => sh.store === s).forEach(sh => {
    const g = new THREE.Group(); g.position.set(sh.x, 0, sh.z);
    const m = new THREE.Mesh(new THREE.BoxGeometry(sh.sx, 1.6, sh.sz), new THREE.MeshStandardMaterial({ color: new THREE.Color(0x9a92b8).lerp(new THREE.Color(s.c1), 0.25), roughness: 0.5 })); m.position.y = 0.8; m.castShadow = true; m.receiveShadow = true; g.add(m);
    const band = new THREE.Mesh(new THREE.BoxGeometry(sh.sx + 0.02, 0.18, sh.sz + 0.02), new THREE.MeshStandardMaterial({ color: trim, roughness: 0.5 })); band.position.y = 1.45; g.add(band);
    sh.mesh = g;
  });
  // the sign, and the roof (which lifts off when you're inside)
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(14, (s.side === 'W' ? z1 - z0 : x1 - x0) - 2), 2.2), new THREE.MeshStandardMaterial({ map: s.tex = signTexture(s), roughness: 0.5, emissive: 0xffffff, emissiveMap: s.tex, emissiveIntensity: 0.85 }));
  if (s.side === 'N') { sign.position.set(s.cx, WALL_H + 1.2, z0 - 0.25); sign.rotation.y = Math.PI; }
  if (s.side === 'S') { sign.position.set(s.cx, WALL_H + 1.2, z1 + 0.25); }
  if (s.side === 'W') { sign.position.set(x1 + 0.25, WALL_H + 1.2, s.cz); sign.rotation.y = Math.PI / 2; }
  s.sign = sign;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 + 0.4, 0.3, z1 - z0 + 0.4), new THREE.MeshStandardMaterial({ color: 0xa89ec0, roughness: 0.8, transparent: true }));
  roof.position.set(s.cx, WALL_H + 0.18, s.cz); roof.castShadow = true; s.roof = roof;
  // a roll-down shutter for when the store closes later
  const FL = (s.side === 'W' ? z1 - z0 : x1 - x0) - 1.2; const shG = new THREE.BoxGeometry(s.side === 'W' ? 0.15 : FL, 1, s.side === 'W' ? FL : 0.15); shG.translate(0, -0.5, 0);
  const sh = new THREE.Mesh(shG, new THREE.MeshStandardMaterial({ color: 0x9aa0ac, roughness: 0.5, metalness: 0.4 }));
  sh.position.set(s.side === 'W' ? x1 + 0.25 : mid, WALL_H - 1, s.side === 'W' ? mid : s[front] + s.out[1] * 0.25); sh.scale.y = 0.01; sh.visible = false; s.shutter = sh;
  s.shutBox = null;
}
// a player's getaway car spot: car, trunk, and the ring you drop loot in
// cars park nose-in to the middle aisle, trunks toward the stores: the drop ring is behind the trunk
function carSpot(i) {
  const row = i % 2 ? -1 : 1, col = [2, 2, 1, 1, 3, 3, 0, 0, 4, 4][i] - 2;
  const x = col * 10 + (row < 0 ? 0.0 : 0), z = row * 6.5;
  return { x, z, row, ry: row > 0 ? Math.PI / 2 : -Math.PI / 2, drop: [x, z + row * 4.6] };
}
