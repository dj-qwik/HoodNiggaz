/* ================= the plaza (built once) ================= */
setupNight();
const CITY_MESH = buildDistrict(7); scene.add(CITY_MESH);
STORES.forEach(s => { scene.add(s.lintel, s.sign, s.roof, s.shutter); });
DISTRICT.shelves.forEach(sh => scene.add(sh.mesh));
DISTRICT.windows.forEach(w => scene.add(w.mesh));
buildFires();
// the getaway cars: one per seat, painted in that player's colour, trunk to the stores
const RIDES = [];
for (let i = 0; i < MAX_PLAYERS; i++) {
  const sp = carSpot(i), def = PLAYER_DEFS[i];
  const c = makeCar(new THREE.Color(def.css).getHex(), null, i % 3 === 0, { stripe: i % 2 ? 0xfffafe : null });
  c.car.position.set(sp.x, 0, sp.z); c.car.rotation.y = sp.ry; c.car.updateMatrixWorld(true);
  const lidP = new THREE.Group(); lidP.position.set(-1.95, 1.04, 0); c.body.add(lidP);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.07, 1.9), c.paint); lid.position.x = -0.52; lidP.add(lid);
  const b = new THREE.Box3().setFromObject(c.car); const box = solid(b.min.x + 0.15, b.max.x - 0.15, b.min.z + 0.15, b.max.z - 0.15, 2.2, 'car');   // too tall to hop into
  const ringM = new THREE.MeshBasicMaterial({ color: new THREE.Color(def.css), transparent: true, opacity: 0.9 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.09, 8, 40), ringM); ring.rotation.x = Math.PI / 2; ring.position.set(sp.drop[0], 0.06, sp.drop[1]); scene.add(ring);
  const pad = new THREE.Mesh(new THREE.CircleGeometry(2.0, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(def.css), transparent: true, opacity: 0.18, depthWrite: false })); pad.rotation.x = -Math.PI / 2; pad.position.set(sp.drop[0], 0.03, sp.drop[1]); scene.add(pad);
  RIDES.push({ ...c, lidP, box, ring, pad, sp, open: 0 });
}
// my own ride gets a beam of light so you can always find it
const BEAM = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.4, 30, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0x3fdc7c, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
BEAM.visible = false; scene.add(BEAM);
// the lockup, far away, for the end
const JAIL = buildJail();
makeSchedule(1); setupRound(1, MAX_PLAYERS); setupShelves(); placeItems(0); placeCarts(0);
function buildJail() {
  const J = new THREE.Group(); J.position.set(0, 0, -400); scene.add(J);
  const B = new Batch();
  B.box(0, -0.05, 0, 13, 0.1, 7, 0x8a8a96); B.box(0, 2.2, -3.1, 13, 4.4, 0.2, 0xb8b4a8); B.box(-6.1, 2.2, 0, 0.2, 4.4, 6.4, 0xa8a498); B.box(6.1, 2.2, 0, 0.2, 4.4, 6.4, 0xa8a498);
  B.box(0, -0.05, 6, 30, 0.1, 6, 0x3a3644);   // the corridor outside
  B.box(-1.5, 0.25, -2.55, 8, 0.5, 0.8, 0x7a6a5a); B.box(-1.5, 0.48, -2.55, 8.1, 0.06, 0.9, 0x8a7a6a);   // the bench
  B.geo(new THREE.CylinderGeometry(0.3, 0.24, 0.45, 14), _m4.makeTranslation(4.6, 0.22, -2.5), 0xf4f4f8); B.box(4.6, 0.7, -2.85, 0.5, 0.5, 0.22, 0xf4f4f8);   // no-lid toilet
  B.box(5.6, 0.85, -1.2, 0.5, 0.12, 0.6, 0xe8e8f0); B.box(5.6, 0.45, -1.2, 0.12, 0.8, 0.12, 0xb8b8c0);
  B.box(-3.5, 3.5, -3.0, 1.2, 0.7, 0.05, 0x1a1a24);   // the little high window
  const mesh = B.mesh(CITY_MAT); mesh.receiveShadow = true; J.add(mesh);
  const barM = new THREE.MeshStandardMaterial({ color: 0x5a5a66, metalness: 0.8, roughness: 0.35 });
  const barG = new THREE.CylinderGeometry(0.045, 0.045, 4.4, 8);
  for (let x = -6; x <= 6.01; x += 0.42) { const b = new THREE.Mesh(barG, barM); b.position.set(x, 2.2, 3.1); J.add(b); }
  [0.15, 2.0, 4.3].forEach(y => { const h = new THREE.Mesh(new THREE.BoxGeometry(12.4, 0.1, 0.1), barM); h.position.set(0, y, 3.1); J.add(h); });
  for (let x = -3.9; x <= -3.1; x += 0.2) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.7, 6), barM); b.position.set(x, 3.5, -2.96); J.add(b); }
  // the height chart on the back wall
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#d8d4c8'; x.fillRect(0, 0, 512, 256); x.strokeStyle = '#2a2a33'; x.fillStyle = '#2a2a33'; x.font = 'bold 18px Arial';
  for (let k = 0; k <= 8; k++) { const y = 246 - k * 29; x.lineWidth = k % 2 ? 1.5 : 3; x.beginPath(); x.moveTo(0, y); x.lineTo(512, y); x.stroke(); if (k % 2 === 0) { x.fillText(`${4 + k / 2}'`, 8, y - 5); x.fillText(`${4 + k / 2}'`, 474, y - 5); } }
  const chart = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(c), roughness: 0.8 })); chart.position.set(2.2, 1.7, -2.99); J.add(chart);
  // a sign over the bars
  const c2 = document.createElement('canvas'); c2.width = 512; c2.height = 96; const y = c2.getContext('2d');
  y.fillStyle = '#1d2a52'; y.fillRect(0, 0, 512, 96); y.fillStyle = '#ffd23f'; y.font = 'bold 54px "Lilita One", Arial Black, sans-serif'; y.textAlign = 'center'; y.textBaseline = 'middle'; y.fillText('COUNTY LOCKUP', 256, 52);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(5, 0.95), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(c2), emissive: 0xffffff, emissiveMap: null, roughness: 0.6 })); sign.material.emissiveMap = sign.material.map; sign.material.emissiveIntensity = 0.5; sign.position.set(0, 4.95, 3.2); J.add(sign);
  const lamp = new THREE.PointLight(0xfff0d0, 1.6, 18, 1.5); lamp.position.set(0, 4, 1); J.add(lamp);
  const lamp2 = new THREE.PointLight(0xd8e0ff, 0.5, 14, 1.5); lamp2.position.set(0, 3, 6); J.add(lamp2);
  J.visible = false;
  return J;
}
const JAIL_SPOTS = [
  { x: -4.6, z: -2.0, pose: 'sit' }, { x: -1.2, z: 2.3, pose: 'bars' }, { x: -3.2, z: -2.0, pose: 'sit' }, { x: 1.5, z: 2.3, pose: 'bars' },
  { x: -1.8, z: -2.0, pose: 'sit' }, { x: 4.6, z: -2.2, pose: 'toilet' }, { x: 2.4, z: -0.3, pose: 'lie' }, { x: -0.4, z: -2.0, pose: 'sit' }, { x: 5.2, z: 1.2, pose: 'lean' },
];

/* ---------- speech: bubbles, pops, tags ---------- */
const BUBBLES = [];
function bubbleAt(get, text, ring) {
  if (BUBBLES.length >= 5) { const o = BUBBLES.shift(); o.el.remove(); }
  const el = document.createElement('div'); el.className = 'bubble'; el.textContent = text; el.style.setProperty('--tilt', (Math.random() * 6 - 3).toFixed(1) + 'deg'); if (ring) el.style.setProperty('--ring', ring);
  $('#bubbles').appendChild(el); BUBBLES.push({ el, get, t: 0, life: 2.4 });
}
function bubbleFor(p, text) { if (!p || !p.ch) return; bubbleAt(() => _bp.set(p.x, p.y + 2.5, p.z), text, p.def.css); }
function npcBubble(n, text) { bubbleAt(() => _bp.set(n.x, 2.6, n.z), text); }
function toastFor(p, msg) { if (p.slot === W.me) toast(msg); }
const _bp = new THREE.Vector3(), _sp = new THREE.Vector3();
function toScreen(v) { _sp.copy(v).project(camera); return { x: (_sp.x + 1) / 2 * innerWidth, y: (1 - _sp.y) / 2 * innerHeight, ok: _sp.z < 1 && _sp.z > -1 }; }
function popAt(x, y, z, text, cls) {
  const s = toScreen(_bp.set(x, y, z)); if (!s.ok) return;
  const el = document.createElement('div'); el.className = 'pop ' + (cls || ''); el.textContent = text; el.style.left = s.x + 'px'; el.style.top = s.y + 'px';
  $('#pops').appendChild(el); setTimeout(() => el.remove(), 1250);
}
function bubblesTick(dt) {
  for (let i = BUBBLES.length - 1; i >= 0; i--) {
    const b = BUBBLES[i]; b.t += dt;
    const s = toScreen(b.get()); b.el.style.left = s.x + 'px'; b.el.style.top = s.y + 'px'; b.el.style.display = s.ok ? '' : 'none';
    if (b.t > b.life) { b.el.remove(); BUBBLES.splice(i, 1); }
  }
}
const money = v => '$' + Math.round(v).toLocaleString();

/* ---------- quips (shuffled decks: nothing repeats until the deck runs out) ---------- */
const KNOCK_LINES = deck(["My air fryer!", "Who rammed me?!", "I felt that in my wallet", "Somebody get my shoe", "That's assault with a deadly cart", "I'm suing Walfart", "Not the TV!", "I saw my ancestors", "Ow, my everything", "Ten items or less, buddy!", "I'm good, I'm good… I'm not good", "Retail is war", "Bro took me out for a toaster", "That's coming out your paycheck", "I can't feel my coupons", "Worth it", "Mama, I'm on the floor", "I pre-ordered that!", "Where my sneakers go?", "Black Friday, black eye", "Shopping cart to the face, classic", "Somebody call my lawyer", "Okay that one hurt", "Who throws a microwave?!", "I'm calling customer service", "My back went out like the power", "This is why I shop online", "The floor is my home now", "I blacked out for a second", "Respect the cart, man", "Two-for-one on bruises", "Nobody saw that", "I wanted the blender!", "Price check on my spine", "Cleanup on me", "Return policy on my teeth?", "Got clotheslined by a lamp", "That's it, I need a bigger cart", "Floor seats, baby", "Stop, drop and loot"]);
const TIP_LINES = deck(["Not my merch!", "Wrong turn, wrong turn!", "Cart down! Cart down!", "Everybody back, that's mine", "Physics is a scam", "Took that corner like a Prius", "Who designed this wheel?!", "That fridge was holding it all together", "Five second rule!", "Free samples, I guess", "That's a yard sale now", "Okay gravity, chill", "I needed that TV", "It was top heavy, I swear", "Nobody touch my stuff", "Aisle cleanup on me", "Loot explosion!", "Spilled like my momma's tea", "Too much drip, not enough grip", "Speed was a choice", "My cart had a bad day", "I'm a professional", "That's on the wonky wheel", "Carts hate me personally", "Should've stopped at two TVs", "Back it up, back it up", "Hands off my gummy bear", "Driving a building is hard", "Pick it up pick it up pick it up", "Somebody spot me", "Ew, it's all over the floor", "I drift better in go-karts", "I paid for none of this", "Good thing it's free", "Clearance aisle now", "Lost the whole haul", "Who greased the parking lot?", "Starting from scratch, cool cool", "Overloaded? Me?", "The cart has betrayed me"]);
const COP_LINES = deck(["Drop it!", "Put the air fryer down, sir", "Hands where I can see 'em", "Is that a receipt? Didn't think so", "Not on my shift", "Freeze! …okay, carry on", "Ma'am, that's a mattress", "Put the TV down and back away", "Return it to the shelf!", "I've got my eye on you", "Don't make me write a report", "That's a lot of toilet paper", "Sir, that is a piano", "Drop the sneakers!", "Nope", "Not today, Lil Somebody", "I'm counting to three", "Leave the perfume", "We have this on camera", "You got a membership card?", "Put it down, slowly", "That's evidence now", "I'm on overtime for this", "Backup! I need backup!", "Who has the cuffs? Anybody?", "Step away from the console", "It's Friday for everyone, buddy", "Nice try", "Twenty years I've been doing this", "Nobody move! …except you, move", "Third riot today", "Drop the merchandise", "That's not a cart, that's a crime scene", "Easy now", "Release the parrot", "Put the lamp down", "I saw that", "Hands off the merch", "You're done", "Don't run!"]);
const INFLUENCER_LINES = deck(["What's up chat!", "Smash that like button", "Day in my life: looting", "Follow for part two", "This store is SO aesthetic", "Get ready with me… for a riot", "Link in bio for the fridge", "We're live, babe!", "Chat, should I take the TV?", "This is not sponsored", "Tag a bestie who'd loot this", "Rate this haul 1 to 10", "Ugh, you're in my shot", "Can you move? I'm filming", "Chat says you're mid", "Haul video tonight!", "OMG it's a collab", "Use code RIOT for nothing off", "Ring light on, sanity off", "Ooh, content!", "Guys he's so rude", "Stitch this", "No because why is he pushing me", "I'm literally the main character", "Say hi to my 12 followers", "Real ones know", "Duet this!", "POV: you're broke", "We going viral tonight", "Bestie, the lighting in here", "This is a safe space", "Redo that for the vertical?", "Okay but the vibes", "Like and subscribe, peasant", "Sorry, I'm in a livestream", "My manager's gonna love this", "It's giving felony", "Chat, he's the leader, let's block him", "Your cart is literally so ugly", "Excuse me, influencer coming through"]);
const JAIL_LINES = deck(["I just wanted an air fryer", "Worst Black Friday ever", "I want my phone call", "Who's got a cigarette?", "My lawyer's gonna hear about this", "I'm innocent. Mostly", "He left us. He just LEFT us", "Next year I'm shopping online", "At least the bench is free", "Anybody know a bail bondsman?", "Bro got away with the piano", "I'm not even supposed to be here today", "I had a coupon!", "It was like this when I got here", "This toilet has no lid", "Wake me up on Cyber Monday", "My mama's gonna kill me", "Who snitched?", "I can see my car from here", "Tell my boss I'm sick", "The gummy bear was worth it", "I was holding it for a friend", "One star. Would not get arrested again", "Do they have Wi-Fi in here?", "Orange is not my color", "We were a team, man", "Should've drove", "He took my TV too", "Caught by a mall cop. A MALL COP", "Ten items or less, ten years or more", "I want a receipt for this arrest", "Can I return this experience?", "Somebody scratch my nose", "This is false advertising", "Still worth it", "Writing a strongly worded review", "Hey guard! Is the food free?", "Who brought a parrot in here?", "It was the influencer's fault", "Free at last… in about 30 days"]);
const BANK_LINES = deck(["Cha-ching!", "Into the trunk!", "Bag secured", "Retail therapy", "That's a keeper", "Merry Christmas to me", "Tax free", "Five-finger discount", "Ka-ching, baby", "Stacking", "Mama's getting a TV", "Trunk's getting heavy", "That's rent", "Easy money", "Treat yourself", "Haul of fame", "Cash rules everything", "Bank it!", "Shopping spree", "Clearance price: zero", "Holiday shopping done", "Big spender", "Receipts? Never heard of her", "Gifts for the whole hood", "Ching ching", "Ballin' on a budget", "That's a flip", "Profit", "Secured the bag", "Trunk party", "Bless up", "Wrapped and ready", "Nobody touch my trunk", "Black Friday deals", "Doorbuster!", "In the bag", "Cop and go", "Stack it up", "Big haul energy", "Another one"]);

/* ---------- extra sounds for the riot ---------- */
function vol(x, z) { const p = W.players[W.me]; if (!p || x == null) return 1; return clamp(1 - Math.hypot(p.x - x, p.z - z) / 45, 0.05, 1); }
Object.assign(SFX, {
  glass: (x, z) => { const v = vol(x, z); if (!sample('window', v)) { noise(0.4, 0.3 * v, 5000, 'highpass'); [2600, 3300, 4100].forEach((f, i) => tone(f, 0.15, 'triangle', 0.04 * v, f * 0.7, i * 0.03)); } },
  oof: (x, z) => { const v = vol(x, z); tone(260, 0.18, 'sawtooth', 0.06 * v, 120); noise(0.12, 0.2 * v, 500); },
  jump: (x, z) => { if (!sample('jump', vol(x, z))) tone(420, 0.12, 'square', 0.04 * vol(x, z), 760); },
  dive: (x, z) => { if (!sample('dive', vol(x, z))) noise(0.2, 0.15 * vol(x, z), 900); },
  crash: (x, z) => { const v = vol(x, z); noise(0.35, 0.35 * v, 1800); [700, 950, 1300].forEach((f, i) => tone(f, 0.12, 'square', 0.035 * v, f * 0.6, i * 0.04)); },
  grab: () => { if (!sample('grab', 0.8)) tone(600, 0.06, 'triangle', 0.05, 900); },
  steal: () => { if (!sample('steal', 0.8)) tone(300, 0.12, 'square', 0.05, 600); },
  toss: () => noise(0.15, 0.12, 1400, 'bandpass'),
  load: () => { tone(1500, 0.05, 'triangle', 0.04); noise(0.08, 0.1, 2500, 'highpass'); },
  cash: () => { tone(2093, 0.08, 'square', 0.05); tone(2637, 0.25, 'triangle', 0.06, 0, 0.07); noise(0.06, 0.15, 6000, 'highpass', 0.0); tone(330, 0.1, 'square', 0.04, 220, 0.0); },
  whistle: (x, z) => { const v = vol(x, z); tone(2900, 0.35, 'sine', 0.06 * v, 3100); tone(2950, 0.35, 'sine', 0.03 * v, 3050); },
  shutter: (x, z) => { const v = vol(x, z); for (let k = 0; k < 10; k++) noise(0.05, 0.12 * v, 900 + k * 40, 'bandpass', k * 0.28); },
  splat: (x, z) => { if (!sample('splat', vol(x, z))) noise(0.25, 0.25 * vol(x, z), 700); },
  boing: () => { if (!sample('boing')) tone(200, 0.3, 'sine', 0.08, 600); },
  ding: () => { tone(1047, 0.5, 'sine', 0.07); tone(784, 0.7, 'sine', 0.07, 0, 0.35); },
  outage: () => { tone(220, 1.2, 'sawtooth', 0.06, 40); noise(0.4, 0.2, 300); },
  alarm: () => { for (let k = 0; k < 6; k++) tone(k % 2 ? 880 : 660, 0.18, 'square', 0.035, 0, k * 0.2); },
  forfeit: () => { tone(300, 0.5, 'sawtooth', 0.06, 120); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.28, 'triangle', 0.08, 0, i * 0.12)),
  door: () => { if (!sample('slam', 0.7)) tone(160, 0.2, 'square', 0.05, 90); },
  peel: () => { sample('screech', 0.8); sample('engine', 0.9); },
});
// a police siren that wails during the arrest
const SIREN = { o: null, on: false };
function sirenTick(want) {
  if (!on()) return;
  if (!SIREN.o) { const o = AC.createOscillator(), g = AC.createGain(); o.type = 'square'; g.gain.value = 0; o.connect(g); g.connect(master); o.start(); Object.assign(SIREN, { o, g }); }
  const t = AC.currentTime;
  SIREN.o.frequency.setTargetAtTime(Math.sin(t * 5) > 0 ? 960 : 720, t, 0.04);
  SIREN.g.gain.setTargetAtTime(want ? 0.022 : 0, t, 0.2);
}

/* ================= the round: setup and flow ================= */
const G = { state: 'menu', T: 0, overT: 0, sendT: 0, lastCd: -1, evSaid: -1, msSaid: -1, endPhase: '', fin: null, hitSeen: 0, resShown: false };
const OTHERS_ST = {};   // per seat, what each person tells the host about their own round (Walfart time, airtime)
function seatSkill(b) { return [1, 2, 1, 3, 0, 2, 1, 2, 3, 1][b % 10]; }
function beginRound(g) {
  initAudio();
  NET.rid = g.rid; NET.ro = g.ro; NET.fin = null; NET.me = g.ro.findIndex(r => r[0] === 'h' && r[1] === NET.myPeer);
  W.host = isHost(); W.me = NET.me;
  // clear the last round
  W.players.forEach(p => { scene.remove(p.ch.root); }); W.players = [];
  clearEnding();
  BUBBLES.forEach(b => b.el.remove()); BUBBLES.length = 0; $('#pops').innerHTML = ''; $('#tags').innerHTML = ''; TAGS.length = 0;
  BOXES.forEach(b => { if (b.tag === 'shut' || (b.tag === 'shelf' && b.h < 1)) b.off = true; });
  STORES.forEach(s => { if (s.shutBox) { s.shutBox.off = true; s.shutBox = null; } s.rattling = false; });
  DISTRICT.windows.forEach(w => { w.broken = false; w.box.off = false; w.mesh.visible = true; });
  POLICE.cars.forEach(c => { if (c.box) { c.box.off = true; c.box = null; } });
  makeSchedule(g.seed); setupRound(g.seed, g.ro.length); setupShelves(); setupNPCs(g.seed);
  OUT.seq = 0; OUT.list = []; OUT.ack = 0; for (const k in LASTSEQ) delete LASTSEQ[k]; HITS.length = 0; hitSeq = 0; G.hitSeen = 0; W.panic = false; W.ordN = 0;
  STATS.length = 0; for (const k in OTHERS_ST) delete OTHERS_ST[k];
  g.ro.forEach((r, i) => { const p = newPlayer(i, r[2], r[0] === 'c' ? 'bot' : 'h', r[1], r[3], r[4]); W.players.push(p); STATS.push(newStats()); makeTag(p); });
  W.carts.forEach(refreshCart);
  Object.assign(G, { state: 'intro', T: 0, overT: 0, lastCd: -1, evSaid: -1, msSaid: -1, endPhase: '', fin: null, resShown: false, sendT: 0, wSent: 0, bankT: 0, myBankShown: 0 });
  W.T = -CD_T;
  const me = W.players[W.me];
  CAM.yaw = me ? (carSpot(W.me).row > 0 ? Math.PI : 0) : 0; CAM.pitch = 0.78;
  BEAM.visible = !!me; if (me) { const sp = carSpot(W.me); BEAM.position.set(sp.drop[0], 15, sp.drop[1]); BEAM.material.color.set(me.def.css); }
  $('#menu').hidden = true; $('#hud').hidden = false; $('#hud').classList.remove('showres', 'cine'); $('#result').hidden = true; $('#intro').hidden = false; $('#confetti').innerHTML = ''; $('#fade').classList.remove('on');
  bigText(''); banner(''); renderBoard(true); boardBuilt = false;
  BEAT.on = true; BEAT.loud = 0.25; playMusic(null);
  if (EMB) { EMB.ok = true; embPost({ t: 'started' }); }
}
function bigText(t, cls) { const b = $('#big'); b.innerHTML = ''; if (!t) return; const s = document.createElement('span'); s.textContent = t; s.className = cls || ''; b.appendChild(s); }
let bannerT = 0;
function banner(t, sub, cls) {
  const b = $('#banner'); b.innerHTML = ''; clearTimeout(bannerT); if (!t) return;
  b.innerHTML = `<div class="t ${cls || ''}">${esc(t)}</div>${sub ? `<br><div class="s">${esc(sub)}</div>` : ''}`;
  bannerT = setTimeout(() => { b.innerHTML = ''; }, 3200);
}
function roundTick(dt) {
  G.T += dt;
  // the host's clock is the clock
  if (!W.host && NET.hostW && NET.hostW.rid === NET.rid && G.state !== 'over') { const hT = NET.hostW.T + (performance.now() - NET.hostWAt) / 1000; if (Math.abs(hT - W.T) > 0.6) W.T = hT; else W.T += (hT - W.T) * Math.min(1, dt * 2); }
  if (G.state !== 'over') W.T += dt;
  const T = W.T;
  if (G.state === 'intro') {
    const c = Math.ceil(-T);
    if (c !== G.lastCd && c <= 3 && c >= 1) { G.lastCd = c; bigText(String(c)); SFX.tick(); }
    if (T >= 0) { G.state = 'play'; bigText('DOORS OPEN!', 'pink'); SFX.go(); $('#intro').hidden = true; setTimeout(() => { if (G.state === 'play') bigText(''); }, 1000); }
  }
  if (G.state === 'play') {
    // milestones and riot events
    for (let i = MILESTONES.length - 1; i >= 0; i--) if (T >= MILESTONES[i][0]) { if (G.msSaid < i) { G.msSaid = i; if (i > 0) { banner(MILESTONES[i][1], MILESTONES[i][2], i >= 6 ? 'pink' : ''); if (i === 3 || i >= 6) SFX.alarm(); else SFX.ding(); } } break; }
    SCHED.list.forEach((e, i) => {
      if (T >= e.t && G.evSaid < i) {
        G.evSaid = i; const info = EVENT_INFO[e.k];
        let sub = info.sub; if (e.k === 'fivefinger') sub = STORES.find(s => s.id === e.store).name + ' ' + sub; if (e.k === 'influencer') { const l = leaderPlayer(); sub = (l ? l.name : 'Somebody') + ', the influencer ' + sub; }
        banner(info.name, sub, e.k === 'outage' ? 'blue' : 'pink'); SFX.ding();
        if (e.k === 'outage') SFX.outage(); if (e.k === 'stampede') sample('panic', 0.9);
      }
    });
    BEAT.loud = T > 110 ? 1 : T > 90 ? 0.8 : T > 60 ? 0.6 : 0.35;
    if (T >= ROUND_T) endRound();
  }
  const left = Math.max(0, Math.ceil(ROUND_T - Math.max(0, T)));
  const tEl = $('#timer'), txt = String(G.state === 'over' ? 0 : left); if (tEl.textContent !== txt) tEl.textContent = txt; tEl.classList.toggle('low', G.state === 'play' && left <= 10);
}

/* ---------- the people we run: ourselves (and on the host, the bots) ---------- */
function controlMe(dt, inp) {
  const p = W.players[W.me]; if (!p) return;
  const fwx = Math.sin(CAM.yaw), fwz = Math.cos(CAM.yaw), rtx = -Math.cos(CAM.yaw), rtz = Math.sin(CAM.yaw);
  let ix = fwx * inp.my + rtx * inp.mx, iz = fwz * inp.my + rtz * inp.mx; const m = Math.hypot(ix, iz); if (m > 1) { ix /= m; iz /= m; }
  const playing = G.state === 'play';
  if (window.__auto && playing) { botThink(p, dt); return; }
  p.inp.x = playing ? ix : 0; p.inp.z = playing ? iz : 0; p.inp.sprint = inp.sprint;
  if (!playing) return;
  if (inp.jump) jump(p);
  if (inp.dive) dive(p);
  if (inp.grab) doGrab(p);
  if (inp.throw) doThrow(p);
  if (inp.cart) doCart(p);
}
function grabTarget(p) {
  let best = null, bd = 1e9;
  for (const it of W.items) {
    if (it.st === ST_GONE || (it.st === ST_HELD && it.own === p.slot)) continue;
    const d = ITEMS[it.kind];
    let dist;
    if (it.st === ST_CART) {
      const c = W.carts[it.own]; if (!c || (c.pusher === p.slot) || (c.pusher >= 0 && c.load <= 100 && !(W.players[c.pusher] && W.players[c.pusher].knock > 0))) continue;
      if (c.items[c.items.length - 1] !== it) continue;   // off the top only
      dist = Math.hypot(c.x - p.x, c.z - p.z) - 0.6;
    } else if (it.st === ST_HELD) {
      const q = W.players[it.own]; if (!q) continue;
      dist = Math.hypot(q.x - p.x, q.z - p.z) - (d.two ? 1.4 : 0.3);
    } else {
      if (it.y > p.y + 2.8 || it.y < p.y - 1) continue;
      const s = storeAt(it.x, it.z); if (s && isClosed(s.id)) continue;
      dist = Math.hypot(it.x - p.x, it.z - p.z) - Math.min(1, it.r * 0.6);
      // things in front of you count as a bit closer
      const fx = Math.sin(p.face), fz = Math.cos(p.face), dot = ((it.x - p.x) * fx + (it.z - p.z) * fz) / (Math.hypot(it.x - p.x, it.z - p.z) || 1); dist -= dot * 0.25;
    }
    if (dist < REACH && dist < bd) { bd = dist; best = it; }
  }
  return best;
}
function nearCart(p, r) {
  let best = null, bd = r;
  for (const c of W.carts) { if (c.pusher >= 0 && c.pusher !== p.slot && !(W.players[c.pusher] && W.players[c.pusher].knock > 0)) continue; const d = Math.hypot(c.x - p.x, c.z - p.z); if (d < bd) { bd = d; best = c; } }
  return best;
}
const inDrop = (p, r = 2.3) => { const sp = carSpot(p.slot); return Math.hypot(sp.drop[0] - p.x, sp.drop[1] - p.z) < r; };
function doGrab(p) {
  if (p.knock > 0 || p.freeze > 0) return;
  if (p.helpOf >= 0) { act(p, ['unhelp', p.helpOf]); p.helpOf = -1; return; }
  if (p.hold >= 0) {
    const it = W.items[p.hold];
    if (!it || it.st !== ST_HELD) { p.hold = -1; return; }
    if (inDrop(p)) { act(p, ['bank', it.id]); p.hold = -1; openTrunk(p.slot); return; }
    const c = p.cart >= 0 ? W.carts[p.cart] : nearCart(p, 2.4);
    if (c) { act(p, ['load', it.id, c.id]); p.hold = -1; SFX.load(); return; }
    dropHeld(p, Math.sin(p.face) * 1.5, Math.cos(p.face) * 1.5, 1); return;
  }
  const it = grabTarget(p); if (!it) return;
  if (it.st === ST_HELD && ITEMS[it.kind].two && it.own !== p.slot) { act(p, ['help', it.id]); p.helpOf = it.id; toastFor(p, `Helping carry the ${ITEMS[it.kind].name}. Grab again to let go.`); return; }
  if (p.cart >= 0) releaseCart(p);
  const stolen = it.st === ST_HELD || it.st === ST_CART;
  act(p, ['grab', it.id]); p.hold = it.id;
  if (stolen) SFX.steal(); else SFX.grab();
  if (ITEMS[it.kind].legend && p.slot === W.me) toast(ITEMS[it.kind].name + '! Get it to your car!');
}
function doThrow(p) {
  if (p.hold < 0 || p.knock > 0 || p.freeze > 0) return;
  const it = W.items[p.hold]; if (!it) return; const w = ITEMS[it.kind].w;
  const sp = 15 / (1 + w * 0.35), yaw = p.slot === W.me && document.pointerLockElement ? CAM.yaw : p.face;
  if (p.slot === W.me) p.face = yaw;
  dropHeld(p, Math.sin(yaw) * sp, Math.cos(yaw) * sp, 5 + 2 / (1 + w)); SFX.toss();
}
function doCart(p) {
  if (p.knock > 0 || p.freeze > 0) return;
  if (p.cart >= 0) { releaseCart(p); return; }
  const c = nearCart(p, 2.3); if (!c) return;
  if (p.hold >= 0) { act(p, ['load', p.hold, c.id]); p.hold = -1; }
  if (p.helpOf >= 0) { act(p, ['unhelp', p.helpOf]); p.helpOf = -1; }
  act(p, ['cgrab', c.id]); p.cart = c.id; c.pusher = p.slot; c.last = p.slot; c.v = 0; c.tipT = 0;
  if (c.items.length && W.T > 0 && p.slot === W.me && c.last !== p.slot) toast('Cart stolen. Cart Narc!');
}
// a cart sitting in its owner's ring empties itself into the trunk, one thing at a time
function autoBank(p, dt) {
  if (p.cart < 0 || W.T < 0) return;
  const c = W.carts[p.cart]; if (!c || c.pusher !== p.slot || !c.items.length) return;
  const sp = carSpot(p.slot); if (Math.hypot(sp.drop[0] - c.x, sp.drop[1] - c.z) > 2.6) return;
  p.bankT = (p.bankT || 0) - dt; if (p.bankT > 0) return; p.bankT = 0.16;
  const it = c.items[c.items.length - 1]; act(p, ['bank', it.id]); openTrunk(p.slot);
  if (W.host) refreshCart(c); else { c.items = c.items.slice(0, -1); }
}
// rams and body checks by the bodies we run
const RAM_CD = new Map();
function contactsFor(p) {
  const now = W.T;
  const can = (q) => { const k = p.slot + ':' + q; const t = RAM_CD.get(k) || -9; if (now - t < 1.2) return false; RAM_CD.set(k, now); return true; };
  if (p.cart >= 0) {
    const c = W.carts[p.cart]; if (!c || c.tipT > 0) return;
    const sp = Math.hypot(c.vx, c.vz); if (sp < 4.2) return;
    const fx = c.x + c.vx / sp * 0.8, fz = c.z + c.vz / sp * 0.8;
    for (const q of W.players) {
      if (q === p || q.knock > 0) continue;
      if (Math.hypot(q.x - fx, q.z - fz) < 0.95 && can(q.slot)) { act(p, ['hit', q.slot, c.vx, c.vz, sp * 0.9, 'ram']); if (W.host && q.slot !== W.me && !q.bot) {} c.v *= 0.5; SFX.crash(c.x, c.z); rumbleIf(p, 120, 0.4, 0.6); }
    }
    for (const o of W.carts) {
      if (o === c) continue;
      if (Math.hypot(o.x - c.x, o.z - c.z) > 1.5) continue;
      // carts don't overlap
      const dx = c.x - o.x, dz = c.z - o.z, d = Math.hypot(dx, dz) || 1; c.x += dx / d * (1.5 - d) * 0.6; c.z += dz / d * (1.5 - d) * 0.6;
      if (!can(100 + o.id)) continue;
      if (o.pusher >= 0 && o.pusher !== p.slot) act(p, ['hit', o.pusher, c.vx, c.vz, sp * 0.7, 'ram']);
      else if (o.pusher < 0) act(p, ['bump', o.id, r2(c.vx * 0.7), r2(c.vz * 0.7), Math.floor(sp / 3)]);
      c.v *= 0.4; SFX.crash(c.x, c.z); rumbleIf(p, 140, 0.5, 0.8);
    }
  } else if (p.dive > 0.2) {
    for (const q of W.players) {
      if (q === p || q.knock > 0) continue;
      if (Math.hypot(q.x - p.x, q.z - p.z) < 1.0 && can(q.slot)) { act(p, ['hit', q.slot, p.vx, p.vz, 8, 'dive']); p.vx *= 0.3; p.vz *= 0.3; }
    }
  }
  // nobody walks through a cart they're not pushing
  if (p.cart < 0) for (const c of W.carts) {
    if (c.pusher === p.slot) continue;
    const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz);
    if (d < 1.05 && d > 0.001 && p.y < 1.1) { p.x += dx / d * (1.05 - d); p.z += dz / d * (1.05 - d); }
  }
  // bodies push each other apart
  for (const q of W.players) {
    if (q === p || q.knock > 0) continue;
    const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz);
    if (d < 0.8 && d > 0.001 && p.cart < 0) { p.x += dx / d * (0.8 - d) * 0.6; p.z += dz / d * (0.8 - d) * 0.6; }
  }
}
function rumbleIf(p, ms, a, b) { if (p.slot === W.me) rumble(ms, a, b); }
function runBody(p, dt) {
  stepBody(p, dt);
  hazardsOn(p, dt);
  contactsFor(p);
  autoBank(p, dt);
  if (p.hold >= 0 && !p.knock && inDrop(p, 2.0) && W.T > 0) { act(p, ['bank', p.hold]); p.hold = -1; openTrunk(p.slot); }
  // local bits of the awards
  if (regionOf(p.x, p.z) === 'walfart' && W.T > 0) { if (W.host || p.slot === W.me) { (p.wal = (p.wal || 0) + dt); } }
}
function openTrunk(slot) { const R = RIDES[slot]; if (R) R.open = 1.2; }

/* ---------- the host: process everyone's events, run the world, share it ---------- */
function hostTick(dt) {
  // events from the people in the room
  if (NET.room && !NET.solo) {
    for (const pr of NET.room.peers()) {
      if (pr.isMe && pr.sameTab) continue;
      const s = pr.presence && pr.presence.s; if (!s || s.rid !== NET.rid) continue;
      const slot = NET.ro.findIndex(r => r[0] === 'h' && r[1] === pr.peer); if (slot < 0) continue;
      const last = LASTSEQ[slot] || 0;
      (s.ev || []).forEach(ev => { if (ev[0] > last) { applyEvent(slot, ev.slice(1)); LASTSEQ[slot] = ev[0]; } });
      if (s.st) OTHERS_ST[slot] = s.st;
    }
  }
  W.players.forEach(p => { if (p.bot) { botThink(p, dt); runBody(p, dt); if (p.air == null) p.air = 0; } });
  // the hands and carts tables follow what the events did
  W.players.forEach(p => { if (p.bot && p.hold >= 0) { const it = W.items[p.hold]; if (!it || it.st !== ST_HELD || it.own !== p.slot) p.hold = -1; } });
  W.items.forEach(it => { if (it.st === ST_LOOSE) stepLoose(it, dt, true); });
  hazardsOnWorld(dt);
  hostWorldTick(dt);
}
// what the host shares ten times a second
function packWorld() {
  let it = '';
  for (const x of W.items) it += CH(KIX[x.kind]) + CH(x.st) + CH(x.own + 1) + CH((x.broken ? 1 : 0) | (x.dbl ? 2 : 0) | (x.fake ? 4 : 0)) + CH((x.helper != null && x.helper >= 0) ? x.helper + 1 : 0);
  const lp = []; W.items.forEach(x => { if (x.st === ST_LOOSE) lp.push(x.id, Math.round(x.x * 50), Math.round(x.y * 50), Math.round(x.z * 50), Math.round(x.ry * 10), x.rest ? 1 : 0); });
  const ca = W.carts.map(c => { const run = c.pusher < 0 || (W.players[c.pusher] && (W.players[c.pusher].bot || c.pusher === W.me)); return [c.id, c.pusher, c.last, run ? Math.round(c.x * 50) : 0, run ? Math.round(c.z * 50) : 0, run ? Math.round(c.h * 100) : 0, Math.round(c.tipT * 10) * (c.tipSide || 1), run ? 1 : 0]; });
  const bo = W.players.filter(p => p.bot || p.slot === W.me).map(p => [p.slot, ...packBody(p)]);
  const ack = {}; for (const k in LASTSEQ) ack[k] = LASTSEQ[k];
  let win = ''; DISTRICT.windows.forEach(w => { win += w.broken ? '1' : '0'; });
  return { rid: NET.rid, T: +W.T.toFixed(2), it, lp, ca, bo, bk: W.bk.slice(), ack, hits: HITS.slice(-30), win };
}
function packBody(p) {
  const fl = (p.knock > 0 ? 1 : 0) | (p.dive > 0 ? 2 : 0) | (p.freeze > 0 ? 4 : 0) | (p.hold >= 0 ? 8 : 0) | (p.cart >= 0 ? 16 : 0) | (p.helpOf >= 0 ? 32 : 0);
  return [Math.round(p.x * 50), Math.round(p.z * 50), Math.round(p.y * 50), Math.round(p.face * 100), fl, Math.round((p.kspin || 0) * 10)];
}
function unpackBody(p, b) {
  p.tx = b[0] / 50; p.tz = b[1] / 50; p.ty = b[2] / 50; p.tface = b[3] / 100; p.flags = b[4]; p.kspin = b[5] / 10;
  if (!p.got) { p.x = p.tx; p.z = p.tz; p.y = p.ty; p.face = p.tface; p.got = 1; }
  p.knock = p.flags & 1 ? Math.max(p.knock, 0.2) : 0; p.dive = p.flags & 2 ? 0.3 : 0; p.freeze = p.flags & 4 ? 0.3 : 0; p.remoteHold = !!(p.flags & 8); p.remotePush = !!(p.flags & 16);
}
function remoteBodyTick(p, dt) {
  const k = 1 - Math.pow(0.0005, dt);
  if (Math.hypot(p.tx - p.x, p.tz - p.z) > 6) { p.x = p.tx; p.z = p.tz; }
  const ox = p.x, oz = p.z;
  p.x += (p.tx - p.x) * k; p.z += (p.tz - p.z) * k; p.y += (p.ty - p.y) * k; p.face += angDiff(p.tface, p.face) * k;
  p.walk += Math.hypot(p.x - ox, p.z - oz) * 1.6;
}
// a guest takes in the host's world
function applyWorld(w) {
  if (!w || w.rid !== NET.rid) return;
  OUT.ack = (w.ack && w.ack[W.me]) || 0;
  OUT.list = OUT.list.filter(e => e[0] > OUT.ack);
  const s = w.it || '';
  const touched = new Set();
  for (let i = 0; i < W.items.length && i * 5 + 4 < s.length; i++) {
    const x = W.items[i], kind = KINDS[UNCH(s[i * 5])], st = UNCH(s[i * 5 + 1]), own = UNCH(s[i * 5 + 2]) - 1, fl = UNCH(s[i * 5 + 3]), hp = UNCH(s[i * 5 + 4]) - 1;
    if (kind && kind !== x.kind) setKind(x, kind);
    if (x.st === ST_CART) touched.add(x.own); if (st === ST_CART) touched.add(own);
    if (st === ST_SHELF && x.st !== ST_SHELF) shelve(x);
    if (st === ST_LOOSE && x.st !== ST_LOOSE) { x.rest = false; }
    if (x.st === ST_CART && st !== ST_CART) { const c = W.carts[x.own]; if (c) { cartWorld(c, x.lx || 0, x.ly || 0.6, x.lz || 0, _v); x.x = _v.x; x.y = _v.y; x.z = _v.z; } }
    x.st = st; x.own = own; x.broken = !!(fl & 1); x.dbl = !!(fl & 2); x.fake = !!(fl & 4); x.helper = hp;
  }
  // our own events the host hasn't got to yet still count, as far as we can see
  OUT.list.forEach(e => predict(W.me, e.slice(1)));
  const me = W.players[W.me];
  if (me && me.hold >= 0) { const it = W.items[me.hold]; if (!it || it.st !== ST_HELD || it.own !== W.me) me.hold = -1; }
  if (me && me.helpOf >= 0) { const it = W.items[me.helpOf]; if (!it || it.st !== ST_HELD || it.helper !== W.me) { if (!OUT.list.some(e => e[1] === 'help')) me.helpOf = -1; } }
  const lp = w.lp || [];
  for (let k = 0; k + 5 < lp.length; k += 6) {
    const x = W.items[lp[k]]; if (!x || x.st !== ST_LOOSE) continue;
    x.tx = lp[k + 1] / 50; x.ty = lp[k + 2] / 50; x.tz = lp[k + 3] / 50; x.try_ = lp[k + 4] / 10; x.sync = 1;
    if (Math.hypot(x.tx - x.x, x.tz - x.z) > 2.5 || lp[k + 5]) { x.x = x.tx; x.y = x.ty; x.z = x.tz; x.ry = x.try_; x.rest = !!lp[k + 5]; if (x.rest) { x.vx = x.vy = x.vz = 0; } }
  }
  (w.ca || []).forEach(([id, pusher, last, x, z, h, tip, run]) => {
    const c = W.carts[id]; if (!c) return;
    const mine = c.pusher === W.me && OUT.list.some(e => e[1] === 'cgrab' && e[2] === id);
    if (!mine) {
      if (c.pusher === W.me && pusher !== W.me && me && me.cart === id) { me.cart = -1; }
      c.pusher = pusher; c.last = last;
    }
    if (run && c.pusher !== W.me) { c.tx = x / 50; c.tz = z / 50; c.th = h / 100; c.tipT = Math.abs(tip) / 10; c.tipSide = Math.sign(tip) || 1; c.net = 1; }
  });
  W.carts.forEach(refreshCart);
  (w.bo || []).forEach(b => { const p = W.players[b[0]]; if (p && b[0] !== W.me) unpackBody(p, b.slice(1)); });
  if (w.bk) W.bk = w.bk.slice();
  if (w.win) for (let i = 0; i < w.win.length; i++) if (w.win[i] === '1') breakWindow(i);
  HITS.length = 0; (w.hits || []).forEach(h => HITS.push(h));
}
function guestTick(dt) {
  if (NET.hostW && NET.hostW !== G.lastW) { G.lastW = NET.hostW; applyWorld(NET.hostW); }
  // other guests' bodies and the carts they push
  if (NET.room) for (const pr of NET.room.peers()) {
    if (pr.isMe && pr.sameTab) continue;
    const s = pr.presence && pr.presence.s; if (!s || s.rid !== NET.rid) continue;
    const slot = NET.ro.findIndex(r => r[0] === 'h' && r[1] === pr.peer); if (slot < 0 || slot === W.me) continue;
    const p = W.players[slot]; if (p && s.b) unpackBody(p, s.b);
    if (s.c) { const c = W.carts[s.c[0]]; if (c && c.pusher === slot) { c.tx = s.c[1] / 50; c.tz = s.c[2] / 50; c.th = s.c[3] / 100; c.tipT = s.c[4] / 10; c.net = 1; } }
  }
  // everyone else's loose loot keeps flying between updates
  W.items.forEach(it => {
    if (it.st !== ST_LOOSE) return;
    stepLoose(it, dt, false);
    if (it.sync) { const k = 1 - Math.pow(0.02, dt); it.x += (it.tx - it.x) * k; it.z += (it.tz - it.z) * k; if (it.rest) it.y += (it.ty - it.y) * k; }
  });
  W.carts.forEach(c => { if (c.pusher === W.me || !c.net) return; const k = 1 - Math.pow(0.0005, dt); c.vx = (c.tx - c.x) / Math.max(dt, 0.001) * k; c.vz = (c.tz - c.z) / Math.max(dt, 0.001) * k; c.x += (c.tx - c.x) * k; c.z += (c.tz - c.z) * k; c.h += angDiff(c.th, c.h) * k; });
}
// on the host, guests' bodies and carts come straight from their presence
function hostReadGuests(dt) {
  if (!NET.room || NET.solo) return;
  for (const pr of NET.room.peers()) {
    if (pr.isMe && pr.sameTab) continue;
    const s = pr.presence && pr.presence.s; if (!s || s.rid !== NET.rid) continue;
    const slot = NET.ro.findIndex(r => r[0] === 'h' && r[1] === pr.peer); if (slot < 0) continue;
    const p = W.players[slot]; if (p && s.b) unpackBody(p, s.b);
    if (s.c) { const c = W.carts[s.c[0]]; if (c && c.pusher === slot) { c.tx = s.c[1] / 50; c.tz = s.c[2] / 50; c.th = s.c[3] / 100; c.tipT = s.c[4] / 10; c.net = 1; } }
  }
  W.players.forEach(p => { if (!p.bot && p.slot !== W.me) remoteBodyTick(p, dt); });
  W.carts.forEach(c => { if (c.pusher < 0 || !c.net) return; const q = W.players[c.pusher]; if (!q || q.bot || q.slot === W.me) return; const k = 1 - Math.pow(0.0005, dt); c.vx = (c.tx - c.x) / Math.max(dt, 0.001) * k; c.vz = (c.tz - c.z) / Math.max(dt, 0.001) * k; c.x += (c.tx - c.x) * k; c.z += (c.tz - c.z) * k; c.h += angDiff(c.th, c.h) * k; });
}
// knockdowns and bank pops, from the host's list
function hitsTick() {
  for (const h of HITS) {
    if (h[0] <= G.hitSeen) continue;
    G.hitSeen = h[0];
    const [, type] = h;
    if (type === 'hit') {
      const [, , target, dx, dz, pow, from, spilled, why] = h, q = W.players[target];
      if (target === W.me && q) { knockBody(q, dx / 100, dz / 100, pow / 100, why); rumble(why === 'tug' ? 80 : 260, 0.6, 1); if (why === 'tug') toast("Couldn't yank it loose!"); }
      if (from === W.me && spilled) popAt(q.x, 2.4, q.z, `${spilled} knocked loose!`, 'grey');
    } else if (type === 'bank') {
      const [, , slot, id, v, kind, fake] = h, q = W.players[slot], sp = carSpot(slot);
      popAt(sp.drop[0], 2.2, sp.drop[1], fake ? 'COUNTERFEIT! $25' : '+' + money(v), v >= 5000 ? 'big' : fake ? 'neg' : '');
      openTrunk(slot);
      if (slot === W.me) { SFX.cash(); $('#moneyN').classList.remove('bump'); void $('#moneyN').offsetWidth; $('#moneyN').classList.add('bump'); if (v >= 2000 && q) bubbleFor(q, BANK_LINES()); rumble(60, 0.3, 0.1); }
      if (ITEMS[kind] && ITEMS[kind].legend && q) banner(`${q.name.toUpperCase()} BANKED IT`, ITEMS[kind].name + (fake ? '… it was counterfeit. $25.' : ' for ' + money(v) + '!'), fake ? 'pink' : '');
    } else if (type === 'broke') {
      const it = W.items[h[2]]; if (it) { popAt(it.x, it.y + 0.8, it.z, 'BROKEN!', 'neg'); SFX.glass(it.x, it.z); }
    } else if (type === 'glass') breakWindow(h[2]);
  }
}
// what a guest shares fifteen times a second
function sendMine(dt) {
  if (!NET.room || NET.solo) return;
  G.sendT -= dt; if (G.sendT > 0) return;
  const p = W.players[W.me];
  if (W.host) {
    G.sendT = 0.1;
    NET.room.presence({ w: packWorld() }).catch(() => {});
    return;
  }
  G.sendT = 1 / 15;
  if (!p) return;
  const c = p.cart >= 0 ? W.carts[p.cart] : null;
  const s = { rid: NET.rid, b: packBody(p), c: c && c.pusher === W.me ? [c.id, Math.round(c.x * 50), Math.round(c.z * 50), Math.round(c.h * 100), Math.round(c.tipT * 10)] : null, ev: OUT.list.slice(-24), st: [+(p.wal || 0).toFixed(1), +(p.air || 0).toFixed(1)], done: G.state === 'over' ? 1 : 0 };
  NET.room.presence({ s }).catch(() => {});
}

/* ---------- drawing the people ---------- */
function animChar(p, dt) {
  const c = p.ch; if (!c) return;
  c.root.position.set(p.x, p.y, p.z); c.root.rotation.y = p.face;
  const knocked = p.knock > 0, holding = p.slot === W.me || p.bot || W.host && !p.peer ? p.hold >= 0 : p.remoteHold;
  const pushing = p.slot === W.me || p.bot ? p.cart >= 0 : p.remotePush || W.carts.some(q => q.pusher === p.slot);
  c.stars.visible = !!(knocked || p.freeze > 0.5);
  if (knocked) {
    c.tilt.rotation.x = lerp(c.tilt.rotation.x, p.y > 0.2 ? c.tilt.rotation.x + (p.kspin || 6) * dt : -Math.PI / 2 + 0.1, p.y > 0.2 ? 1 : 0.2);
    c.tilt.rotation.z = Math.sin(W.T * 9) * 0.3; c.arms.forEach((a, k) => { a.rotation.z = (k ? -1 : 1) * 2.2; a.rotation.x = 0; }); c.feet.forEach((f, k) => { f.rotation.x = Math.sin(W.T * 14 + k * 3) * 0.6; });
    c.stars.rotation.y += dt * 6; return;
  }
  c.tilt.rotation.z = 0;
  if (p.dive > 0) { c.tilt.rotation.x = lerp(c.tilt.rotation.x, 1.35, 0.3); c.arms.forEach(a => { a.rotation.x = -2.8; a.rotation.z = 0; }); return; }
  c.tilt.rotation.x = lerp(c.tilt.rotation.x, pushing ? 0.28 : holding ? -0.05 : Math.min(0.25, Math.hypot(p.vx || 0, p.vz || 0) * 0.025), 0.25);
  const s = Math.sin(p.walk * 2.2);
  c.feet[0].rotation.x = s * 0.7; c.feet[1].rotation.x = -s * 0.7;
  if (p.freeze > 0) { c.arms[0].rotation.set(0, 0, 2.7); c.arms[1].rotation.set(0, 0, -2.7); c.stars.rotation.y += dt * 4; return; }
  if (pushing) { c.arms.forEach(a => { a.rotation.x = -1.35; a.rotation.z = 0; }); }
  else if (holding) { c.arms.forEach((a, k) => { a.rotation.x = -1.5 + Math.sin(W.T * 3) * 0.05; a.rotation.z = (k ? -1 : 1) * 0.25; }); }
  else { c.arms[0].rotation.set(-s * 0.6, 0, 0.12); c.arms[1].rotation.set(s * 0.6, 0, -0.12); }
  if (p.y > 0.1) c.sq.scale.set(0.94, 1.08, 0.94); else c.sq.scale.lerp(_s.set(1, 1, 1), 0.3);
}
const TAGS = [];
function makeTag(p) { const el = document.createElement('div'); el.className = 'nt' + (p.slot === W.me ? ' me' : ''); el.style.setProperty('--c', p.def.css); el.textContent = p.slot === W.me ? 'YOU' : p.name; $('#tags').appendChild(el); TAGS.push({ el, p }); }
function tagsTick() {
  TAGS.forEach(({ el, p }) => { const s = toScreen(_bp.set(p.x, p.y + 2.25, p.z)); const show = s.ok && G.state !== 'over'; el.style.display = show ? '' : 'none'; if (show) { el.style.left = s.x + 'px'; el.style.top = s.y + 'px'; } });
  // an arrow at the edge of the screen toward my ride, when it's out of view
  const me = W.players[W.me], ar = $('#arrow');
  if (!me || G.state !== 'play') { ar.hidden = true; return; }
  const sp = carSpot(W.me); _bp.set(sp.drop[0], 1, sp.drop[1]); _sp.copy(_bp).project(camera);
  const onScreen = _sp.z < 1 && Math.abs(_sp.x) < 0.9 && Math.abs(_sp.y) < 0.85;
  const atRisk = me.hold >= 0 || (me.cart >= 0 && W.carts[me.cart] && W.carts[me.cart].items.length);
  ar.hidden = onScreen || !atRisk;
  if (!ar.hidden) {
    let x = _sp.x, y = _sp.y; if (_sp.z > 1) { x = -x; y = -y; }
    const a = Math.atan2(x, y), r = 0.82, cx = innerWidth / 2 + Math.sin(a) * innerWidth / 2 * r, cy = innerHeight / 2 - Math.cos(a) * innerHeight / 2 * r;
    ar.style.left = cx + 'px'; ar.style.top = cy + 'px'; ar.style.transform = `rotate(${a}rad)`;
  }
}

/* ---------- the camera: up and behind, steeper when you're inside a store ---------- */
const CAM = { yaw: 0, pitch: 0.78, dist: 12, inside: 0, x: 0, z: 0 };
function playCamera(dt) {
  const p = W.players[W.me];
  const tx = p ? p.x : 0, tz = p ? p.z : 0;
  CAM.x += (tx - CAM.x) * Math.min(1, dt * 10); CAM.z += (tz - CAM.z) * Math.min(1, dt * 10);
  const inStore = p && storeAt(p.x, p.z);
  CAM.inside += ((inStore ? 1 : 0) - CAM.inside) * Math.min(1, dt * 4);
  const pitch = lerp(CAM.pitch, Math.max(CAM.pitch, 1.05), CAM.inside), dist = lerp(13, 10.5, CAM.inside);
  // a mattress stood up in your cart: good luck seeing anything
  // keep the camera out of the buildings behind you: with a wall at your back it comes in closer
  // but rises, so it looks down on you from the same distance instead of zooming in
  const hz = Math.cos(pitch) * dist; let h = hz;
  for (let k = 0; k < 30 && h > 2; k++) {
    if (!camBlocked(CAM.x - Math.sin(CAM.yaw) * h, CAM.z - Math.cos(CAM.yaw) * h, inStore)) break;
    h -= 0.5;
  }
  CAM.h = CAM.h == null ? h : CAM.h + (h - CAM.h) * Math.min(1, dt * (h < CAM.h ? 14 : 3));
  const up = Math.min(15, Math.sqrt(Math.max(0, dist * dist - CAM.h * CAM.h)));
  camera.position.set(CAM.x - Math.sin(CAM.yaw) * CAM.h, 1.2 + up, CAM.z - Math.cos(CAM.yaw) * CAM.h);
  camera.lookAt(CAM.x, 1.0, CAM.z);
  if (SHAKE.t > 0) { camera.position.x += (Math.random() - 0.5) * SHAKE.t; camera.position.y += (Math.random() - 0.5) * SHAKE.t; SHAKE.t = Math.max(0, SHAKE.t - dt * 2); }
}
const SHAKE = { t: 0 };
// is this spot inside a building (other than the store you're standing in)?
function camBlocked(x, z, mine) {
  for (const s of STORES) if (s !== mine && x > s.x0 - 0.6 && x < s.x1 + 0.6 && z > s.z0 - 0.6 && z < s.z1 + 0.6) return true;
  if (mine && !(x > mine.x0 + 0.4 && x < mine.x1 - 0.4 && z > mine.z0 + 0.4 && z < mine.z1 - 0.4)) { if (x < LOT.x0 - 0.5 || Math.abs(z) > LOT.z1 + 0.5) return true; }
  return x < LOT.x0 - 0.6 && Math.abs(z) > 19.4;   // the corner blocks
}
// roofs and the walls over the doorway fade out when you go in
function roofsTick(dt) {
  const p = W.players[W.me];
  STORES.forEach(s => {
    const show = !(p && storeAt(p.x, p.z) === s) && !(camera.position.x > s.x0 && camera.position.x < s.x1 && camera.position.z > s.z0 && camera.position.z < s.z1) && !(G.state === 'over');
    const near = p && Math.hypot(p.x - s.cx, p.z - s.cz) < 14;
    const o = show ? (near ? 0.55 : 1) : 0;
    s.roof.material.opacity += (o - s.roof.material.opacity) * Math.min(1, dt * 6); s.roof.visible = s.roof.material.opacity > 0.03;
    s.lintel.material.opacity = s.roof.material.opacity; s.lintel.visible = s.roof.visible;
  });
}

/* ---------- HUD ---------- */
let boardBuilt = false;
function standings() {
  return W.players.map(p => ({ i: p.slot, name: p.name, sc: (G.fin ? G.fin.bk[p.slot] : W.bk[p.slot]) || 0, me: p.slot === W.me, bot: p.bot })).sort((a, b) => b.sc - a.sc || a.i - b.i);
}
function renderBoard(force) {
  const b = $('#board');
  if (!boardBuilt || force) { b.innerHTML = W.players.map(p => `<div class="r${p.slot === W.me ? ' me' : ''}" data-i="${p.slot}"><span class="p"></span><span class="dot" style="background:${p.def.css}"></span><span class="nm">${esc(p.name)}</span><span class="sc">$0</span></div>`).join(''); boardBuilt = true; }
  const st = standings();
  st.forEach((e, k) => { const r = b.querySelector(`[data-i="${e.i}"]`); if (!r) return; r.style.transform = `translateY(${k * 32}px)`; r.querySelector('.p').textContent = k + 1; const t = money(e.sc); const sc = r.querySelector('.sc'); if (sc.textContent !== t) sc.textContent = t; });
  const me = st.findIndex(e => e.me);
  $('#rankV').innerHTML = `${me + 1}<small>/${st.length}</small>`;
}
let hudT = 0;
function hudTick(dt) {
  hudT -= dt; if (hudT > 0) return; hudT = 0.08;
  const p = W.players[W.me]; if (!p) return;
  const m = money(W.bk[W.me] || 0); if ($('#moneyN').textContent !== m) $('#moneyN').textContent = m;
  const c = p.cart >= 0 ? W.carts[p.cart] : null;
  let risk = 0; if (c) c.items.forEach(it => { risk += itemValueGuess(it); }); if (p.hold >= 0 && W.items[p.hold]) risk += itemValueGuess(W.items[p.hold]);
  $('#atRisk').style.opacity = risk > 0 ? 1 : 0; $('#atRiskN').textContent = money(risk);
  // the cart meter
  const cm = $('#cartMeter'); cm.hidden = !c;
  if (c) {
    const B = bandFor(c.load); $('#cartFill').style.width = Math.min(100, c.load / 1.8) + '%'; $('#cartFill').style.background = B.col;
    $('#cartLbl').firstChild.textContent = c.tipT > 0 ? 'Tipped over!' : B.name; $('#cartPct').textContent = Math.round(c.load) + '%';
    cm.classList.toggle('wild', c.load > 100 || c.tipT > 0);
  }
  // what the buttons do right now
  const K = PAD.used ? { grab: 'X', throw: 'B', cart: 'Y', jump: 'A' } : { grab: 'Click', throw: 'R-Click', cart: 'E', jump: 'Space' };
  const out = [];
  if (G.state === 'play' && !p.knock) {
    if (p.helpOf >= 0) out.push([K.grab, 'Let go of it']);
    else if (p.hold >= 0) {
      const it = W.items[p.hold], nm = it ? ITEMS[it.kind].name : '';
      if (inDrop(p)) out.push([K.grab, 'Bank ' + nm]);
      else if (c || nearCart(p, 2.4)) out.push([K.grab, 'Put in cart']);
      else out.push([K.grab, 'Drop']);
      out.push([K.throw, 'Throw']);
      if (!c && nearCart(p, 2.3)) out.push([K.cart, 'Load & push cart']);
    } else {
      const it = grabTarget(p);
      if (it) {
        const d = ITEMS[it.kind];
        const verb = it.st === ST_HELD ? (d.two ? 'Help carry' : 'Wrestle for') : it.st === ST_CART ? 'Steal' : 'Grab';
        out.push([K.grab, `${verb} ${d.name} ${d.random ? '($??)' : d.fake ? '' : money(d.v * (it.dbl || fiveFingerStore() === (it.slot && it.slot.store.id) && it.st === ST_SHELF ? 2 : 1))}${it.broken ? ' (broken)' : ''}`]);
      }
      if (c) out.push([K.cart, 'Let go of cart']);
      else { const nc = nearCart(p, 2.3); if (nc) out.push([K.cart, nc.last >= 0 && nc.last !== W.me && nc.items.length ? 'Steal this cart' : 'Push cart']); }
    }
    if (c && c.items.length && Math.hypot(carSpot(W.me).drop[0] - c.x, carSpot(W.me).drop[1] - c.z) < 7) out.push(['', 'Push it into your ring to bank']);
  }
  const html = out.map(([k, t]) => `<span>${k ? `<kbd>${k}</kbd>` : ''}${esc(t)}</span>`).join('');
  if ($('#prompt').innerHTML !== html) $('#prompt').innerHTML = html;
  renderBoard();
}
function itemValueGuess(it) { const d = ITEMS[it.kind]; let v = d.random ? 20 : d.v; if (it.broken) v *= 0.25; if (it.dbl) v *= 2; return v; }

/* ---------- the end: one gets away, the cops show up, everyone else gets booked ---------- */
const END = { cars: [], cops: [], winner: -1, curve: null, len: 0, s: 0, v: 0, driver: null, inJail: false };
function clearEnding() {
  END.cops.forEach(c => scene.remove(c.root)); END.cops = [];
  if (END.driver) { END.driver.root.parent && END.driver.root.parent.remove(END.driver.root); END.driver = null; }
  RIDES.forEach((R, i) => { const sp = R.sp; R.car.position.set(sp.x, 0, sp.z); R.car.rotation.y = sp.ry; R.box.off = false; R.car.visible = true; });
  JAIL.visible = false; END.inJail = false; END.winner = -1; END.curve = null;
  POLICE.cars.forEach(c => { c.endT0 = null; });
  CITY_MESH.visible = true;
}
function endRound() {
  G.state = 'over'; G.overT = 0; G.endPhase = 'time'; bigText("TIME'S UP!", 'pink'); SFX.go(); banner('');
  try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) {}
  // whatever's not in a trunk is gone
  const me = W.players[W.me];
  if (me) { let lost = 0; const c = me.cart >= 0 ? W.carts[me.cart] : null; if (c) c.items.forEach(it => { lost += itemValueGuess(it); }); if (me.hold >= 0 && W.items[me.hold]) lost += itemValueGuess(W.items[me.hold]); if (lost > 0) { popAt(me.x, 2.6, me.z, 'FORFEITED ' + money(lost), 'neg'); SFX.forfeit(); } }
  W.players.forEach(p => { p.inp.x = p.inp.z = 0; p.vx = p.vz = 0; });
  $('#hud').classList.add('cine');
  if (NET.room && !NET.solo && !W.host) sendNow();
}
function sendNow() { G.sendT = 0; sendMine(0); }
// the host totals it up once everyone's last word is in
function finalize() {
  W.players.forEach(p => { const S = STATS[p.slot]; if (!S) return; const o = p.bot || p.slot === W.me ? [p.wal || 0, p.air || 0] : (OTHERS_ST[p.slot] || [0, 0]); S.wal = o[0]; S.air = o[1]; });
  const AW = [['emp', 'n'], ['ther', 'banked'], ['asm', 'broke'], ['coup', 'cheap'], ['ins', 'damage'], ['loss', 'knock'], ['narc', 'narc'], ['five', 'ground'], ['ess', 'wal'], ['fla', 'air'], ['org', 'pile']];
  const aw = AW.map(([k, f]) => { let best = -1, bv = 0; STATS.forEach((S, i) => { const v = S[f] || 0; if (v > bv + 1e-9) { bv = v; best = i; } }); return [k, best, Math.round(bv * 10) / 10]; }).filter(a => a[1] >= 0 && a[2] > (a[0] === 'org' ? 1 : 0));
  return { bk: W.bk.slice(), aw };
}
const AWARD_INFO = {
  emp: ['Employee of the Month', v => `${v} items banked`], ther: ['Retail Therapist', v => `${money(v)} banked`], asm: ['Some Assembly Required', v => `${v} things broken`],
  coup: ['Extreme Couponer', v => `${v} items under $10`], ins: ['Insurance Nightmare', v => `${money(v)} in damage`], loss: ['Loss Prevention', v => `${v} knocked out of carts`],
  narc: ['Cart Narc', v => `${v} carts stolen`], five: ['Five Second Rule', v => `${v} grabbed off the floor`], ess: ['Essential Worker', v => `${Math.round(v)}s in Walfart`],
  fla: ['Florida Man', v => `${v.toFixed(1)}s of airtime`], org: ['Community Organizer', v => `${v}-person pileup`],
};
function overTick(dt) {
  G.overT += dt; const t = G.overT;
  // the host waits a beat for everyone's last events, then locks in the result
  if (W.host && !G.fin && t > 1.0) {
    G.fin = finalize(); NET.fin = G.fin;
    if (NET.room) { NET.hostG = Object.assign({}, NET.hostG, { fin: G.fin, ph: 'done' }); NET.room.presence({ g: NET.hostG }).catch(() => {}); }
    if (EMB) { const st = standings(); let place = 0, prev = null; embPost({ t: 'result', places: st.map((e, k) => { if (e.sc !== prev) { place = k + 1; prev = e.sc; } const r = NET.ro[e.i]; return { sid: r[0] === 'h' ? r[3] : null, name: r[2], place }; }) }); }
  }
  if (!W.host && !G.fin && NET.fin && NET.hostG && NET.hostG.rid === NET.rid) G.fin = NET.fin;
  if (!W.host && !G.fin && NET.hostG && NET.hostG.fin && NET.hostG.rid === NET.rid) G.fin = NET.hostG.fin;
  // the getaway
  if (t > 1.6 && G.endPhase === 'time') startGetaway();
  if (G.endPhase === 'getaway') getawayTick(dt);
  if (G.endPhase === 'getaway' && (END.gone || t > 8.5)) startArrest();
  if (G.endPhase === 'arrest') arrestTick(dt);
  const at = END.arrestAt != null ? t - END.arrestAt : -1;
  $('#fade').classList.toggle('on', at > 6.6 && G.endPhase === 'arrest' || (G.endPhase === 'jail' && END.jailT < 0.5));
  if (G.endPhase === 'arrest' && at > 7.2) startJail();
  if (G.endPhase === 'jail') jailTick(dt);
  if (G.endPhase === 'jail' && END.jailT > 1.2 && !G.resShown) showResults();
  if (G.resShown) { $('#backIn').textContent = EMB ? '' : isHost() ? '' : 'Waiting on the host to start another round…'; if (EMB && isHost() && t > 30 && !EMB.done) { EMB.done = true; embPost({ t: 'done' }); } }
  sirenTick(G.endPhase === 'arrest' || (G.endPhase === 'getaway' && t > 5.5));
}
function startGetaway() {
  G.endPhase = 'getaway'; bigText('');
  const st = standings(); END.winner = st[0] ? st[0].i : 0;
  const w = W.players[END.winner], R = RIDES[END.winner], sp = R.sp;
  R.box.off = true;
  // in the car, door slams, and off down the middle aisle to the exit
  if (w) { w.ch.root.visible = false; puffAt(w.x, w.z, 0.8); }
  const drv = makeChar(PLAYER_DEFS[END.winner]); drv.root.visible = true; drv.root.scale.setScalar(0.66); drv.feet.forEach(f => { f.visible = false; }); drv.root.position.set(0.1, 0.24, -0.42); drv.root.rotation.y = Math.PI / 2; R.body.add(drv.root); END.driver = drv;
  const z0 = sp.z, s = Math.sign(z0) || 1;
  END.curve = new THREE.CatmullRomCurve3([new THREE.Vector3(sp.x, 0, z0), new THREE.Vector3(sp.x, 0, z0 * 0.45), new THREE.Vector3(sp.x + 3.5, 0, s * 0.4), new THREE.Vector3(sp.x + 10, 0, 0), new THREE.Vector3(48, 0, 0), new THREE.Vector3(130, 0, 0)]);
  END.len = END.curve.getLength(); END.s = 0; END.v = 0; END.gone = false; END.arrestAt = null;
  SFX.door(); setTimeout(() => SFX.peel(), 350);
  const name = w ? (w.slot === W.me ? 'YOU' : w.name.toUpperCase()) : 'SOMEBODY';
  banner(`${name} GOT AWAY!`, `with ${money(W.bk[END.winner] || 0)} in the trunk`, '');
  // everyone else freezes where they stand
  W.players.forEach(p => { if (p.slot !== END.winner) { p.freeze = 99; p.knock = 0; } });
}
const _gp = new THREE.Vector3(), _gt = new THREE.Vector3();
function getawayTick(dt) {
  const R = RIDES[END.winner]; if (!R || !END.curve) return;
  if (G.overT > 2.0) { END.v = Math.min(20, END.v + dt * 10); END.s = Math.min(END.len, END.s + END.v * dt); }
  const u = END.s / END.len; END.curve.getPointAt(u, _gp); END.curve.getTangentAt(Math.min(0.999, u + 0.001), _gt);
  if (_gp.x > 50 && !END.gone) { END.gone = true; R.car.visible = false; }
  R.car.position.copy(_gp); R.car.rotation.y = Math.atan2(-_gt.z, _gt.x);
  R.body.rotation.x = Math.sin(G.overT * 20) * 0.01; R.wheels.forEach(w => { w.spin.rotation.z -= END.v * dt / 0.46; });
  if (END.v > 3 && Math.random() < 0.5) puffAt(_gp.x - _gt.x * 3, _gp.z - _gt.z * 3, 0.5, 0xd8d0e8);
  // chase cam off the car's back corner
  if (_gp.x < 26) {
    const cx = _gp.x - _gt.x * 10 + _gt.z * 4, cz = _gp.z - _gt.z * 10 - _gt.x * 4;
    camera.position.lerp(_v.set(cx, 4.5, cz), Math.min(1, dt * 3)); camera.lookAt(_gp.x + _gt.x * 4, 1.2, _gp.z + _gt.z * 4);
  } else { camera.position.lerp(_v.set(30, 5, -9), Math.min(1, dt * 2.5)); camera.lookAt(_gp.x, 1.2, _gp.z); }
}
function startArrest() {
  G.endPhase = 'arrest'; banner('EVERYBODY FREEZE!', 'The cops just surrounded the place.', 'blue'); SFX.alarm();
  // the four already here stay put; four more come in down the exit road, one after another
  END.arrestAt = G.overT;
  POLICE.cars.forEach((c, i) => { if (i >= 4) { c.endT0 = G.overT + (i - 4) * 0.55; c.car.visible = false; c.done = false; if (c.box) { c.box.off = true; c.box = null; } } });
  // a cop gets out beside each cruiser, on the side toward the middle of the lot
  const rng = mulberry(W.seed ^ 0x77);
  POLICE.cars.forEach((c, i) => { const [x, z] = c.spot, r = Math.hypot(x, z) || 1, k = (r - 3.2) / r; const n = makeNPC(lookFor('cop', rng)); n.root.visible = false; scene.add(n.root); END.cops.push({ ...n, x: x * k, z: z * k, i, carRef: c }); });
  W.players.forEach(p => { if (p.slot !== END.winner) { if (p.cart >= 0) { const c = W.carts[p.cart]; if (c) c.pusher = -1; p.cart = -1; } } });
}
function arrestTick(dt) {
  const t = G.overT;
  POLICE.cars.forEach((c, i) => { if (i >= 4 && c.endT0 != null) driveRoute(c, t - c.endT0); });
  END.cops.forEach((n, i) => {
    const show = !!(n.carRef && n.carRef.done && n.carRef.car.visible); n.root.visible = show;
    n.root.position.set(n.x, 0, n.z); n.root.rotation.y = Math.atan2(-n.x, -n.z);
    n.arms[1].rotation.x = -1.5; n.arms[0].rotation.x = -1.3 + Math.sin(t * 3 + i) * 0.1;
  });
  if (END.cops.some(n => n.root.visible) && !END.copSaid) { END.copSaid = true; const n = END.cops[0]; if (n) bubbleAt(() => _bp.set(n.x, 2.7, n.z), 'Hands up! All of you!'); const q = W.players.find(p => p.slot !== END.winner && p.slot === W.me) || W.players.find(p => p.slot !== END.winner); if (q) setTimeout(() => bubbleFor(q, "Where'd he go?!"), 700); }
  // everyone else: hands up, facing the nearest cop
  W.players.forEach(p => { if (p.slot === END.winner) return; p.freeze = 99; p.knock = 0; p.y = 0; let best = null, bd = 1e9; END.cops.forEach(n => { const d = Math.hypot(n.x - p.x, n.z - p.z); if (d < bd) { bd = d; best = n; } }); if (best) p.face += angDiff(Math.atan2(best.x - p.x, best.z - p.z), p.face) * Math.min(1, dt * 4); });
  // a slow high orbit over the whole lot
  const a = 0.25 + (t - END.arrestAt) * 0.12; camera.position.lerp(_v.set(Math.cos(a) * 36, 27, Math.sin(a) * 32), Math.min(1, dt * 2)); camera.lookAt(4, 0, 0);
}
function startJail() {
  G.endPhase = 'jail'; END.inJail = true; banner('');
  JAIL.visible = true; CITY_MESH.visible = false;
  BUBBLES.forEach(b => b.el.remove()); BUBBLES.length = 0;
  END.cops.forEach(n => { n.root.visible = false; });
  // the other nine, booked
  const losers = W.players.filter(p => p.slot !== END.winner);
  losers.forEach((p, k) => {
    const S = JAIL_SPOTS[k % JAIL_SPOTS.length], c = p.ch; c.root.visible = true;
    p.jail = S; p.freeze = 0; p.knock = 0; p.hold = -1;
    c.root.position.set(JAIL.position.x + S.x, 0, JAIL.position.z + S.z);
    c.root.rotation.set(0, S.pose === 'lean' ? -Math.PI / 2 : 0, 0); c.tilt.rotation.set(0, 0, 0); c.sq.scale.set(1, 1, 1); c.stars.visible = false;
    c.feet.forEach(f => { f.rotation.x = 0; }); c.arms.forEach(a => a.rotation.set(0, 0, 0));
    if (S.pose === 'sit' || S.pose === 'toilet') { c.root.position.y = 0.02; c.feet.forEach(f => { f.rotation.x = -1.45; }); c.arms.forEach((a, i) => { a.rotation.set(-0.5, 0, (i ? -1 : 1) * 0.2); }); }
    if (S.pose === 'bars') { c.arms.forEach(a => { a.rotation.x = -2.3; }); }
    if (S.pose === 'lie') { c.tilt.rotation.x = -Math.PI / 2 + 0.05; c.root.position.y = 0.25; c.root.rotation.y = 0.9; }
    if (S.pose === 'lean') { c.tilt.rotation.z = 0.15; c.arms.forEach((a, i) => { a.rotation.set(-1.0, 0, (i ? 1 : -1) * 0.6); }); }
  });
  W.players.forEach(p => { if (p.slot === END.winner) p.ch.root.visible = false; });
  RIDES.forEach(R => { R.car.visible = false; });
  POLICE.cars.forEach(c => { c.car.visible = false; }); NPCS.forEach(n => { n.ch.root.visible = false; });
  W.items.forEach(it => { it.mesh.visible = false; if (it.glow) it.glow.visible = false; }); W.carts.forEach(c => { c.root.visible = false; });
  BEAM.visible = false;
  END.jailT = 0; END.lineT = 0.4;
  playMusic(SONG_LOOPS.bf_results ? 'bf_results' : null, true); BEAT.on = false;
}
function jailTick(dt) {
  END.jailT += dt; const t = END.jailT, J = JAIL.position;
  W.players.forEach(p => {
    if (!p.jail) return; const c = p.ch, S = p.jail;
    if (S.pose === 'sit' || S.pose === 'toilet') { c.tilt.rotation.x = 0.25 + Math.sin(t * 1.3 + p.slot) * 0.05; c.tilt.rotation.z = Math.sin(t * 0.9 + p.slot) * 0.04; }
    if (S.pose === 'bars') { c.tilt.rotation.x = Math.sin(t * 2.2 + p.slot) * 0.04; c.arms.forEach((a, i) => { a.rotation.x = -2.3 + Math.sin(t * 6 + i * 2 + p.slot) * 0.12; }); }
  });
  END.lineT -= dt;
  if (END.lineT <= 0) {
    END.lineT = 1.5 + Math.random() * 0.8;
    const ps = W.players.filter(p => p.jail); const p = ps[Math.floor(Math.random() * ps.length)];
    if (p) bubbleAt(() => _bp.set(J.x + p.jail.x, p.jail.pose === 'lie' ? 1.1 : 2.4, J.z + p.jail.z), JAIL_LINES(), p.def.css);
  }
  // through the bars, the cell left of the score card
  const shift = innerWidth > 760 ? 3.4 : 0;
  camera.position.set(J.x + 0.2 + shift * 0.8 + Math.sin(t * 0.25) * 0.4, 2.0, J.z + 8.6 - Math.min(t, 6) * 0.12);
  camera.lookAt(J.x + shift * 0.9, 1.25, J.z - 0.5);
}
function showResults() {
  G.resShown = true;
  const fin = G.fin || finalize(); G.fin = fin;
  const st = standings(), winner = W.players[END.winner] || (st[0] && W.players[st[0].i]);
  const iWon = winner && winner.slot === W.me;
  $('#resTitle').textContent = iWon ? 'You got away!' : `${winner ? winner.name : 'Somebody'} got away!`;
  $('#resTitle').style.setProperty('--c', iWon ? 'var(--sun)' : 'var(--pink)');
  const myPlace = st.findIndex(e => e.me) + 1;
  $('#resSub').textContent = W.me < 0 ? 'Everybody else got booked.' : iWon ? `${money(fin.bk[W.me] || 0)} in the trunk. Everybody else got booked.` : `You banked ${money(fin.bk[W.me] || 0)} (${myPlace}${['th', 'st', 'nd', 'rd'][myPlace % 10 < 4 && Math.floor(myPlace / 10) !== 1 ? myPlace % 10 : 0]}) and got booked anyway.`;
  let place = 0, prev = null;
  $('#places').innerHTML = st.map((e, k) => { if (e.sc !== prev) { place = k + 1; prev = e.sc; } const free = winner && e.i === winner.slot;
    return `<li class="${e.me ? 'me' : ''} ${free ? 'free' : ''}"><span class="n">${place}</span><span class="dot" style="background:${PLAYER_DEFS[e.i].css}"></span><span>${esc(e.name)}${e.me ? ' (you)' : ''} <small>${free ? 'got away' : 'booked'}${e.bot ? ' · bot' : ''}</small></span><span class="s">${money(e.sc)}</span></li>`; }).join('');
  $('#awards').innerHTML = (fin.aw || []).map(([k, i, v]) => { const A = AWARD_INFO[k], p = W.players[i]; if (!A || !p) return ''; return `<div><b>${A[0]}</b><span style="color:${p.def.css}">●</span> <span>${esc(p.name)}${i === W.me ? ' (you)' : ''}</span><br><i>${esc(A[1](v))}</i></div>`; }).join('') || '<div><b>Nobody did anything</b><i>Impressive, honestly.</i></div>';
  $('#result').hidden = false; $('#hud').classList.add('showres');
  $('#againBtn').hidden = !isHost();
  if (iWon) { SFX.win(); confetti(); }
  if (PAD.used) setTimeout(() => padFocus(padUI().find(e => e.classList.contains('primary') && e.offsetParent) || padUI()[0]), 50);
}
function confetti() {
  const box = $('#confetti'); box.innerHTML = ''; const cols = ['#ffd23f', '#ff4f9a', '#7c4dff', '#4ea6ff', '#3fdc7c'];
  for (let k = 0; k < 90; k++) { const i = document.createElement('i'); i.style.left = Math.random() * 100 + 'vw'; i.style.background = cols[k % 5]; i.style.setProperty('--dx', (Math.random() * 30 - 15) + 'vw'); i.style.setProperty('--r', (Math.random() * 900 - 450) + 'deg'); i.style.animationDuration = (2.2 + Math.random() * 2.2) + 's'; i.style.animationDelay = (Math.random() * 0.8) + 's'; box.appendChild(i); }
}
function toMenu() {
  G.state = 'menu'; BEAT.on = false; G.resShown = false; playMusic(EMB ? null : (SONG_LOOPS.bf_menu ? 'bf_menu' : null));
  clearEnding(); W.players.forEach(p => scene.remove(p.ch.root)); W.players = []; W.me = -1;
  $('#menu').hidden = !!EMB; $('#hud').hidden = true; $('#result').hidden = true; $('#confetti').innerHTML = ''; $('#fade').classList.remove('on');
  BUBBLES.forEach(b => b.el.remove()); BUBBLES.length = 0; $('#tags').innerHTML = ''; TAGS.length = 0;
  renderMenu();
}
$('#againBtn').addEventListener('click', () => { if (isHost()) { G.resShown = false; hostStart(); } });
$('#menuBtn').addEventListener('click', () => { if (isHost() && !NET.solo && NET.room) { NET.hostG = Object.assign({}, NET.hostG, { ph: 'lobby' }); NET.room.presence({ g: NET.hostG }).catch(() => {}); } if (NET.solo) leaveRoom(); else toMenu(); });
function hostStart() {
  if (!isHost() || !NET.myPeer) return;
  const hs = humans(), bots = shuffleWith(Math.random, BOT_NAMES);
  let b = 0; const ro = [];
  hs.forEach(p => ro.push(['h', p, nameOf(p), sidOf(p)]));
  while (ro.length < MAX_PLAYERS) { const nm = (EMB && EMB.bots && EMB.bots[b]) || bots[b]; ro.push(['c', '', nm, '', seatSkill(b)]); b++; }
  const g = { ph: 'play', rid: (NET.rid || 0) + 1 + Math.floor(Math.random() * 1000), seed: (Math.random() * 2 ** 31) | 0, ro };
  NET.hostG = g; if (NET.room) NET.room.presence({ g }).catch(() => {});
  beginRound(g);
}
