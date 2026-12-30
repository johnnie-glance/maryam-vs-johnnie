// The 3D room, the two players and Leonie. Built from Tom's Don't Wake The Baby board.
const T3 = window.THREE, INK = '#1b1a4a';
if (!T3) { document.getElementById('load').textContent = 'The 3D part could not load. Check your connection and refresh.'; throw Error('three missing'); }
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const rnd = n => Math.floor(Math.random() * n), pick = a => a[rnd(a.length)];
const TOPICS = { // share = how much of the board each topic covers
  General: { c: '#d9d6f7', share: 0 }, Celebrity: { c: '#ff5fa8', share: 18 }, Culture: { c: '#35c9f0', share: 20 }, Politics: { c: '#ff6a3d', share: 14 },
  Sport: { c: '#6bdc4b', share: 16 }, Art: { c: '#a986ff', share: 16 }, Fashion: { c: '#ffc928', share: 16 } };
const ICON = { // f = filled, s = stroked, on a 24 grid
  General: [['s', 'M7.5 8.5a4.5 4.5 0 1 1 6.6 4c-1.4.8-2.1 1.6-2.1 3.2'], ['f', 'M10.3 18.6h3.4v3.4h-3.4z']],
  Celebrity: [['f', 'M12 1.5l3.1 6.9 7.4.8-5.5 5 1.5 7.4L12 17.8l-6.5 3.8L7 14.2l-5.5-5 7.4-.8z']],
  Culture: [['f', 'M3 11h18v10H3z'], ['f', 'M2.6 9.3L19.7 4.7 18.7 1.2 1.6 5.8z']],
  Sport: [['s', 'M12 2.5a9.5 9.5 0 1 0 .01 0z'], ['f', 'M12 7.5l4.3 3.1-1.6 5H9.3l-1.6-5z'], ['s', 'M12 3v4M20.8 9.5l-4 1.2M17.5 19.5l-2.5-3.5M6.5 19.5L9 16M3.2 9.5l4 1.2']],
  Art: [['s', 'M12 3C6.500 3 2.500 7 2.500 12s4 9 8.500 9c2 0 2.300-1.400 1.600-2.700-.9-1.700.2-3.300 2.200-3.300h2.700c2.400 0 4-1.500 4-4C21.500 6.500 17.500 3 12 3z'], ['f', 'M6 10.500h3v3H6zM8.500 6h3v3h-3zM14 6.500h3v3h-3z']],
  Fashion: [['f', 'M7.500 1.500l1.700 3.800h5.600l1.700-3.800 2.700 1.400-2.500 7L21.500 22.500h-19L7.300 9.900l-2.500-7z']],
  Politics: [['f', 'M2.500 13h19v8.500h-19z'], ['s', 'M7.500 12.500V2.500h9v10M10 6l1.700 1.800L14.500 5']] };
const svg = t => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[t].map(([k, d]) => k == 'f' ? `<path fill="${INK}" d="${d}"/>` : `<path fill="none" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round" d="${d}"/>`).join('')}</svg>`;
const rowsIn = c => c % 2 ? 6 : 7;
const ahead = (c, r) => (c % 2 ? [r, r + 1] : [r - 1, r]).filter(q => q >= 0 && q < rowsIn(c + 1));

/* ---------- helpers ---------- */
const V = (x, y, z) => new T3.Vector3(x, y, z);
const renderer = new T3.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T3.PCFSoftShadowMap;
const scene = new T3.Scene(); scene.background = new T3.Color('#0b0b2b');
const cam = new T3.PerspectiveCamera(33, 1, .5, 140);
const mats = {};
let glow = 0; // people and tiles carry a little light of their own, so they read in the dark
const mat = (c, o) => o ? new T3.MeshLambertMaterial({ color: c, flatShading: true, emissive: c, emissiveIntensity: glow, ...(o.emissive ? { emissiveIntensity: 1 } : {}), ...o }) : mats[c + glow] ??= new T3.MeshLambertMaterial({ color: c, flatShading: true, emissive: c, emissiveIntensity: glow });
function mesh(g, c, p, par, o = {}) {
  const m = new T3.Mesh(g, c.isMaterial ? c : mat(c)); if (p) m.position.set(...p); if (o.r) m.rotation.set(...o.r); if (o.s) m.scale.set(...(o.s.length ? o.s : [o.s, o.s, o.s]));
  m.castShadow = m.receiveShadow = o.shadow !== false; par?.add(m); return m;
}
const box = (x, y, z) => new T3.BoxGeometry(x, y, z), ball = (r, a = 10, b = 8) => new T3.SphereGeometry(r, a, b), cyl = (a, b, h, n = 8) => new T3.CylinderGeometry(a, b, h, n), ico = (r, d = 0) => new T3.IcosahedronGeometry(r, d), tor = (r, t, n = 14, arc = Math.PI * 2) => new T3.TorusGeometry(r, t, 6, n, arc), cone = (r, h, n = 5) => new T3.ConeGeometry(r, h, n);
const dome = (r, end = Math.PI / 2) => new T3.SphereGeometry(r, 14, 8, 0, Math.PI * 2, 0, end);
const flat = (w, h) => new T3.PlaneGeometry(w, h), disc = (r, n = 12) => new T3.CircleGeometry(r, n);
const group = (par, ...p) => { const g = new T3.Group(); if (p.length) g.position.set(...p); par?.add(g); return g; };
function tex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T3.CanvasTexture(c); t.colorSpace = T3.SRGBColorSpace; t.anisotropy = 8; return t; }
const shade = (c, k) => '#' + new T3.Color(c).lerp(new T3.Color(k < 0 ? '#1b1a4a' : '#ffffff'), Math.abs(k)).getHexString();
const words = (x, txt, size, fill, px, py) => { x.fillStyle = fill; x.font = `${size}px "Lilita One",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, px, py); };

/* ---------- the players. LOOKS can be changed from the title screen ---------- */
const P = [{ n: 'Maryam', c: '#ffa27a' }, { n: 'Johnnie', c: '#7cc4ff' }];
const CHOICES = {
  skin: ['#f8d9c0', '#eebf98', '#d9a076', '#b57a50', '#8a5636', '#5c3825'],
  hair: ['long', 'curly', 'bun', 'bob', 'short', 'bald'],
  tint: ['#1f1a1c', '#3a251f', '#6b4128', '#a35a34', '#d9b06a', '#b9b9c4'],
  top: ['#ff6a5a', '#ffd84a', '#3fae8c', '#3f7fe0', '#8a5ad0', '#2b3148'],
  extra: ['none', 'glasses', 'beard', 'both'] };
const LOOKS = [{ skin: 2, hair: 'long', tint: 1, top: 1, extra: 'none' }, { skin: 1, hair: 'short', tint: 1, top: 2, extra: 'none' }];
function hero(i) {
  const L = LOOKS[i], g = group(), lean = group(g), k = CHOICES.skin[L.skin], hc = CHOICES.tint[L.tint], h2 = '#' + new T3.Color(hc).lerp(new T3.Color('#a8683c'), .16).getHexString(), top = CHOICES.top[L.top], shoe = ['#ffffff', '#ff8a5c'][i], small = { shadow: false };
  const legs = [-1, 1].map(s => { const l = group(lean, s * .17, .5, 0); mesh(cyl(.13, .12, .42, 7), ['#5a4a8f', '#39527f'][i], [0, -.2, 0], l); mesh(box(.24, .15, .4), shoe, [0, -.42, .07], l); return l; });
  mesh(cyl(.27, .38, .72, 9), top, [0, .84, 0], lean); mesh(cyl(.2, .27, .1, 9), shade(top, .35), [0, 1.18, 0], lean);
  const arms = [-1, 1].map(s => { const a = group(lean, s * .33, 1.1, 0); mesh(cyl(.1, .12, .46, 7), top, [0, -.2, 0], a); mesh(ico(.13, 1), k, [0, -.47, 0], a); return a; });
  const head = group(lean, 0, 1.2, 0), h = group(head, 0, .5, 0), smile = group(h), grit = group(h, 0, -.2, .525), brows = []; grit.rotation.x = .25; grit.visible = false;
  mesh(box(.27, .12, .03), '#5a2430', [0, 0, -.005], grit, small); mesh(box(.235, .085, .03), mat('#ffffff', { emissive: '#777777' }), [0, 0, .006], grit, small);
  for (const x of [-.07, 0, .07]) mesh(box(.01, .085, .03), '#5a2430', [x, 0, .01], grit, small); mesh(box(.235, .01, .03), '#5a2430', [0, 0, .01], grit, small);
  const sweat = [-1, 1].map(s => mesh(ico(.055), mat('#9fe8ff', { emissive: '#3a90c0' }), [s * .47, .2, .36], h, small));
  mesh(cyl(.13, .15, .2), k, [0, -.52, 0], h); mesh(ball(.56, 16, 12), k, [0, 0, 0], h, { s: [1, 1.04, .96] });
  for (const s of [-1, 1]) {
    mesh(ball(.12, 7, 6), k, [s * .56, -.03, -.02], h, { s: [.5, 1, .8] });
    mesh(ball(.115), '#ffffff', [s * .2, .04, .475], h, { s: [1, 1.12, .5], ...small }); mesh(ball(.07), '#3a2418', [s * .19, .04, .522], h, { s: [1, 1.1, .45], ...small });
    mesh(ball(.022, 6, 5), mat('#fff', { emissive: '#fff' }), [s * .19 + .025, .075, .553], h, small);
    brows.push([s, mesh(box(.2, .045, .05), L.hair == 'bald' ? '#3a251f' : shade(hc, -.15), [s * .21, .235, .49], h, small)]);
    mesh(disc(.09, 8), mat('#ff8f8f', { transparent: true, opacity: .35, flatShading: false }), [s * .34, -.15, .455], h, { r: [.15, s * .6, 0], ...small });
  }
  mesh(ball(.075, 7, 6), shade(k, -.06), [0, -.07, .56], h, small);
  mesh(new T3.CircleGeometry(.17, 12, Math.PI, Math.PI), mat('#ffffff', { side: 2, emissive: '#777777' }), [0, -.17, .53], smile, { r: [.22, 0, 0], ...small });
  mesh(tor(.17, .02, 10, Math.PI), '#b04a52', [0, -.17, .53], smile, { r: [.22, 0, Math.PI], ...small }); mesh(cyl(.018, .018, .34, 5), '#b04a52', [0, -.17, .53], smile, { r: [0, 0, Math.PI / 2], ...small });
  if (L.hair != 'bald') mesh(dome(.625, 1.7), hc, [0, .03, -.06], h, { r: [-.52, 0, 0] });
  if (L.hair == 'short') [[-.3, .5, .2], [-.08, .57, .24], [.16, .56, .22], [.36, .46, .16], [0, .6, -.05]].forEach(([x, y, z], j) => mesh(ico(.17), j % 2 ? hc : h2, [x, y, z], h, { r: [j, j, 0] }));
  if (L.hair == 'curly') for (let a = 0; a < 15; a++) { const t = Math.PI * (.02 + a / 14 * .96); for (let y = 0; y < 3; y++) mesh(ico(.17 + (a + y) % 3 * .025), (a + y) % 4 ? hc : h2, [Math.cos(t) * (.55 + y * .05), .17 - y * .25 + a % 2 * .08, -.08 - Math.sin(t) * (.42 + y * .04)], h, { r: [a, y * 2, 0] }); }
  if (L.hair == 'long' || L.hair == 'bob') {
    const far = L.hair == 'long' ? 4 : 2; for (const s of [-1, 1]) { mesh(ball(.3, 8, 7), h2, [s * .28, .4, .14], h, { s: [1.1, .55, .95], r: [0, 0, s * -.5] }); [[.55, .05, .17], [.57, -.25, .18], [.54, -.55, .17], [.46, -.82, .12]].slice(0, far).forEach(([x, y, r], j) => mesh(ico(r, 1), j % 2 ? h2 : hc, [s * x, y, -.02], h, { s: [.75, 1.25, 1] })); }
    mesh(box(.95, far > 2 ? 1.05 : .62, .28), hc, [0, far > 2 ? -.32 : -.12, -.36], h); if (far > 2) mesh(cyl(.46, .3, .35, 7), h2, [0, -.92, -.33], h, { s: [1, 1, .45] });
  }
  if (L.hair == 'bun') { mesh(ico(.27, 1), h2, [0, .68, -.16], h); mesh(tor(.17, .05, 10), top, [0, .52, -.12], h, { r: [Math.PI / 2 - .2, 0, 0] }); }
  if (L.extra == 'glasses' || L.extra == 'both') { for (const s of [-1, 1]) { mesh(tor(.165, .024, 16), '#1d1a1f', [s * .205, .03, .535], h, { r: [0, s * .16, 0], ...small }); mesh(box(.02, .035, .5), '#1d1a1f', [s * .47, .06, .3], h, { r: [0, s * -.38, 0], ...small }); } mesh(box(.1, .03, .03), '#1d1a1f', [0, .06, .57], h, small); }
  if (L.extra == 'beard' || L.extra == 'both') { const b = shade(L.hair == 'bald' ? '#3a251f' : hc, -.08); for (let a = 0; a < 9; a++) { const t = Math.PI * (a / 8); mesh(ico(.12), b, [Math.cos(t) * .47, -.2 - Math.sin(t) * .25, .16 + Math.sin(t) * .24], h, { r: [a, 0, a] }); } mesh(box(.3, .05, .06), b, [0, -.135, .535], h, small); }
  // pyjama stripes and a ring in the player's colour
  for (const y of [.62, .84, 1.04]) mesh(cyl(.388 - (y - .45) * .153, .397 - (y - .45) * .153, .06, 9), shade(top, .45), [0, y, 0], lean, small);
  mesh(new T3.RingGeometry(.52, .7, 24), new T3.MeshBasicMaterial({ color: P[i].c }), [0, .03, 0], g, { r: [-Math.PI / 2, 0, 0], ...small });
  return Object.assign(g, { lean, legs, arms, head, smile, grit, brows, sweat, busy: false, goal: V(0, 0, 0), off: i * 2.1, mood: 'idle' });
}

/* ---------- Leonie, asleep in a lion hood ---------- */
function cot() {
  const g = group(null, -4.3, 0, 0), wood = '#fff4d6', W = 3.7, D = 5, bl = '#ffb13b', mane = '#e8762c', fur = '#ffc75a', skin = '#f0c09c', small = { shadow: false };
  mesh(box(W, .35, D), wood, [0, .55, 0], g); mesh(box(W - .3, .4, D - .3), '#eef3ff', [0, .9, 0], g);
  for (const x of [-1, 1]) {
    for (const e of [-1, 1]) { mesh(box(.28, e < 0 ? 2.9 : 2.3, .28), wood, [x * W / 2, e < 0 ? 1.45 : 1.15, e * D / 2], g); mesh(ball(.24, 7, 6), mane, [x * W / 2, e < 0 ? 3 : 2.4, e * D / 2], g); }
    mesh(box(.2, .2, D), wood, [x * W / 2, 2.05, 0], g); for (let k = 1; k < 8; k++) mesh(cyl(.07, .07, 1.4, 6), wood, [x * W / 2, 1.35, -D / 2 + k * D / 8], g);
  }
  mesh(box(W, 1.7, .18), wood, [0, 1.85, -D / 2], g); mesh(box(W, 1.3, .18), wood, [0, 1.45, D / 2], g);
  mesh(flat(3.1, .97), new T3.MeshBasicMaterial({ map: tex(512, 160, x => { x.fillStyle = mane; x.fillRect(0, 0, 512, 160); words(x, 'Leonie', 118, '#ffffff', 256, 86); }) }), [0, 1.5, D / 2 + .24], g, { r: [-.18, 0, 0], ...small });
  mesh(box(2.5, .45, 1.2), '#ffffff', [0, 1.25, -1.55], g, { r: [.25, 0, 0] });
  const b = group(g, 0, 1.15, .1), hd = group(b, 0, 1.35, .15);
  mesh(cyl(.5, .65, 1.2, 9), fur, [0, .35, 0], b); mesh(ball(.92, 16, 12), skin, [0, 0, 0], hd, { s: [1.06, .96, .95] });
  // the hood: a cap, a mane of tufts round the face, and two ears
  mesh(dome(1.03, 1.75), fur, [0, .02, -.12], hd, { r: [-.55, 0, 0] });
  for (let a = 0; a < 15; a++) { const t = -1.1 + a / 14 * (Math.PI + 2.2); mesh(cone(.27, .6, 5), a % 2 ? mane : shade(mane, .18), [Math.cos(t) * 1.1, Math.sin(t) * 1.03, .1], hd, { r: [0, 0, t - Math.PI / 2] }); }
  for (const s of [-1, 1]) { mesh(ball(.3, 8, 6), fur, [s * .72, .98, .02], hd, { s: [1, 1, .6] }); mesh(ball(.17, 7, 5), '#ffe3b0', [s * .72, .98, .19], hd, { s: [1, 1, .5], ...small }); mesh(disc(.2, 10), mat('#ff8585', { transparent: true, opacity: .5 }), [s * .52, -.25, .735], hd, { r: [.2, s * .6, 0], ...small }); }
  mesh(ball(.11, 7, 6), shade(skin, -.07), [0, -.1, .9], hd, small);
  const asleep = group(hd), awake = group(hd), eye = group(asleep, .35, .08, .77), lids = []; eye.visible = false;
  mesh(ball(.2), '#ffffff', [0, 0, 0], eye, { s: [1, 1, .5], ...small }); mesh(ball(.11), '#2b2350', [-.05, -.05, .1], eye, { s: [1, 1.1, .4], ...small }); mesh(new T3.SphereGeometry(.225, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), shade(skin, -.08), [0, .02, 0], eye, { s: [1, 1, .62], ...small });
  for (const s of [-1, 1]) {
    lids.push(mesh(tor(.16, .035, 8, Math.PI), '#5b3527', [s * .36, .06, .82], asleep, { r: [0, s * .38, Math.PI], ...small }));
    mesh(ball(.2), '#ffffff', [s * .35, .1, .77], awake, { s: [1, 1.2, .5], ...small }); mesh(ball(.11), '#2b2350', [s * .33, .08, .88], awake, { s: [1, 1.2, .4], ...small }); mesh(box(.32, .07, .07), '#7a4a2c', [s * .37, .42, .77], awake, { r: [0, 0, s * -.45], ...small });
  }
  const dummy = group(asleep, 0, -.4, .84); mesh(cyl(.24, .24, .07, 10), '#63d8c4', [0, 0, 0], dummy, { r: [Math.PI / 2, 0, 0], ...small }); mesh(tor(.13, .04, 10), '#ffffff', [0, 0, .09], dummy, small);
  mesh(ball(.32, 12, 8), '#7c1f38', [0, -.42, .7], awake, { s: [1.1, .95, .5], ...small }); mesh(ball(.18, 8, 6), '#ff7d8c', [0, -.55, .8], awake, { s: [1.1, .6, .5], ...small });
  const tears = [-1, 1].map(s => [0, 1, 2].map(() => mesh(ico(.1), mat('#7fe0ff', { emissive: '#2a7fb0' }), [s * .5, 0, .8], awake, small))).flat();
  const hands = [-1, 1].map(s => mesh(ico(.24, 1), fur, [s * .85, .55, .4], b));
  const bk = group(g, 0, 1.2, .95); mesh(new T3.SphereGeometry(1.5, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), bl, [0, -.15, 0], bk, { s: [1.05, .62, .98] }); mesh(box(3.1, .22, .6), shade(bl, .6), [0, .2, -1.18], bk);
  for (let k = 0; k < 9; k++) { const a = k * 2.4, r = .35 + k * .1; mesh(disc(.12, 5), new T3.MeshBasicMaterial({ color: '#fff0c4' }), [Math.cos(a) * r, .8 * Math.sqrt(1 - (r / 1.6) ** 2) - .02, Math.sin(a) * r], bk, { r: [-Math.PI / 2 + Math.sin(a) * r * .4, -Math.cos(a) * r * .4, 0], ...small }); }
  const zt = tex(96, 96, x => { x.lineWidth = 14; x.lineJoin = 'round'; x.strokeStyle = INK; x.font = '88px "Lilita One",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.strokeText('Z', 48, 50); x.fillStyle = '#fff'; x.fillText('Z', 48, 50); });
  const zs = [0, 1, 2].map(() => { const s = new T3.Sprite(new T3.SpriteMaterial({ map: zt, transparent: true, depthTest: false })); g.add(s); return s; });
  return Object.assign(g, { b, hd, asleep, awake, eye, lids, peek: false, held: false, tears, hands, bk, zs, dummy, wake: 0, wakeGoal: 0 });
}

/* ---------- the room and the board ---------- */
const HX = c => c * 1.5 * 1.06, HZ = (c, r) => (r - (c % 2 ? 2.5 : 3)) * Math.sqrt(3) * 1.06;
const START = [2, 4];
let world, mobile, roomL = 0, leo, heroes, faces = [];
const hexGeo = cyl(1, 1, .3, 6), bevel = cyl(.93, 1, .08, 6); hexGeo.rotateY(Math.PI / 6); bevel.rotateY(Math.PI / 6);
const faceTex = {}, drawIcon = (x, t) => { x.lineWidth = 2.6; x.lineJoin = 'round'; for (const [k, d] of ICON[t]) k == 'f' ? x.fill(new Path2D(d)) : x.stroke(new Path2D(d)); };
const tileFace = t => faceTex[t] ??= tex(256, 256, x => { x.fillStyle = TOPICS[t].c; x.fillRect(0, 0, 256, 256); x.save(); x.translate(73, 34); x.scale(4.6, 4.6); x.strokeStyle = x.fillStyle = INK; drawIcon(x, t); x.restore(); words(x, t, 44, INK, 128, 180); });
function buildWorld(len, board) {
  if (world) scene.remove(world); world = group(scene); roomL = len;
  const R = HX(len) + 5.2, X0 = -8.4, Z0 = -10.5, Z1 = 11, W = R - X0, mx = (R + X0) / 2, small = { shadow: false }, floor = [-Math.PI / 2, 0, 0], basic = o => new T3.MeshBasicMaterial(o);
  const rep = (t, x, y) => { t.wrapS = t.wrapT = T3.RepeatWrapping; t.repeat.set(x, y); return t; };
  const carpet = rep(tex(128, 128, x => { x.fillStyle = '#3a3a94'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#4141a3'; x.fillRect(0, 0, 64, 64); x.fillRect(64, 64, 64, 64); x.fillStyle = '#5252ba'; for (let i = 0; i < 60; i++) x.fillRect(Math.random() * 128, Math.random() * 128, 3, 3); }), W / 5, (Z1 - Z0) / 5);
  mesh(flat(W, Z1 - Z0), new T3.MeshLambertMaterial({ map: carpet }), [mx, 0, (Z0 + Z1) / 2], world, { r: floor }).castShadow = false;
  const stars = x => { for (const [a, b, s] of [[32, 30, 1.1], [96, 92, 1.1], [96, 26, .5], [30, 98, .5]]) { x.save(); x.translate(a - 12 * s, b - 12 * s); x.scale(s, s); x.fill(new Path2D(ICON.Celebrity[0][1])); x.restore(); } };
  const wall = (w, p, r) => mesh(flat(w, 8), new T3.MeshLambertMaterial({ emissive: '#ffffff', emissiveIntensity: .75,
    map: rep(tex(128, 128, x => { x.fillStyle = '#7a4fb8'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#8558c4'; x.fillRect(0, 0, 64, 128); x.fillStyle = '#ffe27a'; stars(x); }), w / 4, 2),
    emissiveMap: rep(tex(128, 128, x => { x.fillStyle = '#000'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#d8c060'; stars(x); }), w / 4, 2) }), p, world, { r }).castShadow = false;
  const dz = 3.1; wall(W, [mx, 4, Z0], [0, 0, 0]); wall(Z1 - Z0, [X0, 4, (Z0 + Z1) / 2], [0, Math.PI / 2, 0]);
  mesh(box(W, .7, .25), '#ffffff', [mx, .35, Z0 + .1], world); mesh(box(.25, .7, Z1 - Z0), '#ffffff', [X0 + .1, .35, (Z0 + Z1) / 2], world);
  for (const [a, b] of [[Z0, -dz], [dz, Z1]]) { wall(b - a, [R, 4, (a + b) / 2], [0, -Math.PI / 2, 0]); mesh(box(.25, .7, b - a), '#ffffff', [R - .1, .35, (a + b) / 2], world); }
  for (let c = 1; c < len; c++) for (let r = 0; r < rowsIn(c); r++) {
    const t = board[c + ',' + r], g = group(world, HX(c), 0, HZ(c, r)), col = TOPICS[t].c;
    glow = .32; mesh(hexGeo, shade(col, -.25), [0, .15, 0], g); mesh(bevel, col, [0, .34, 0], g); glow = 0;
    mesh(disc(.92, 6), new T3.MeshLambertMaterial({ map: tileFace(t), emissive: '#ffffff', emissiveMap: tileFace(t), emissiveIntensity: .42 }), [0, .385, 0], g, { r: floor }).castShadow = false;
  }
  START.forEach((r, i) => mesh(cyl(.92, .98, .14, 18), P[i].c, [HX(0), .07, HZ(0, r)], world));
  // the way out
  const fx = HX(len), door = group(world, R, 0, 0);
  const fin = tex(512, 1024, x => { x.fillStyle = '#ffffff'; x.fillRect(0, 0, 512, 1024); x.fillStyle = INK; for (let a = 0; a < 2; a++) for (let b = 0; b < 16; b++) if ((a + b) % 2) x.fillRect(a * 64, b * 64, 64, 64); x.fillStyle = '#ffc928'; x.fillRect(128, 0, 384, 1024); x.translate(330, 512); x.rotate(-Math.PI / 2); words(x, 'FREEDOM', 170, INK, 0, 0); });
  mesh(box(4.6, .12, 8.2), '#e0a800', [fx + 1.7, .06, 0], world); mesh(flat(4.6, 8.2), new T3.MeshLambertMaterial({ map: fin }), [fx + 1.7, .13, 0], world, { r: floor }).castShadow = false;
  mesh(flat(dz * 2, 7), basic({ color: '#fff3c0' }), [.6, 3.5, 0], door, { r: [0, -Math.PI / 2, 0], ...small });
  for (const s of [-1, 1]) mesh(box(.6, 7.2, .5), '#ffffff', [-.1, 3.6, s * (dz + .2)], door); mesh(box(.6, .6, dz * 2 + .9), '#ffffff', [-.1, 7.3, 0], door);
  const leaf = group(door, -.3, 0, -dz); leaf.rotation.y = -.18; mesh(box(5.6, 6.8, .25), '#22a88e', [-2.8, 3.4, -.2], leaf); for (const y of [1.9, 5]) mesh(box(3.8, 2.2, .1), '#45c4aa', [-2.8, y, 0], leaf); mesh(ball(.28, 8, 6), '#ffd84a', [-5.1, 3.3, .15], leaf);
  const beam = tex(128, 128, x => { const g = x.createLinearGradient(128, 0, 0, 0); g.addColorStop(0, 'rgba(255,240,170,.85)'); g.addColorStop(1, 'rgba(255,220,120,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(128, 34); x.lineTo(0, 0); x.lineTo(0, 128); x.lineTo(128, 94); x.fill(); });
  const light = o => basic({ transparent: true, depthWrite: false, blending: T3.AdditiveBlending, ...o });
  mesh(flat(13, 15), light({ map: beam, opacity: .4 }), [R - 6.5, .45, 0], world, { r: floor, ...small });
  const lampAt = (c, a, b, d, x, y, z) => { const l = new T3.PointLight(c, a, b, d); l.position.set(x, y, z); world.add(l); };
  lampAt('#ffce7a', 150, 17, 1.6, R - 1.5, 4, 0);
  const pane = tex(256, 256, x => { const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, 'rgba(170,200,255,1)'); g.addColorStop(1, 'rgba(170,200,255,.25)'); x.fillStyle = g; for (const a of [0, 1]) for (const b of [0, 1]) { const y = 12 + b * 122, q = y / 256 * -40; x.beginPath(); x.moveTo(60 + a * 92 + q, y); x.lineTo(142 + a * 92 + q, y); x.lineTo(124 + a * 92 + q, y + 110); x.lineTo(42 + a * 92 + q, y + 110); x.fill(); } });
  mesh(flat(11, 15), light({ map: pane, opacity: .3 }), [mx, .47, -1.5], world, { r: floor, ...small });
  const ml = group(world, -5.6, 0, 4.6); mesh(cyl(.3, .42, .9, 8), mat('#fff3dc', { emissive: '#c98a50' }), [0, .45, 0], ml); mesh(dome(.8), mat('#ff7a5c', { emissive: '#e0502c' }), [0, .85, 0], ml, { s: [1, .85, 1] });
  lampAt('#ff9a4a', 46, 14, 1.4, -4.4, 3.4, 4.2); world.add(leo);
  // toys
  const block = (ch, col, x, z, ry, s) => mesh(box(s, s, s), new T3.MeshLambertMaterial({ map: tex(128, 128, q => { q.fillStyle = col; q.fillRect(0, 0, 128, 128); q.fillStyle = '#fff'; q.fillRect(14, 14, 100, 100); words(q, ch, 92, col, 64, 68); }) }), [x, s / 2, z], world, { r: [0, ry, 0] });
  const by = mx + .5; [['2', '#ff5fa8'], ['0', '#ffb400'], ['2', '#22b8e0'], ['6', '#4fc433']].forEach(([c, k], i) => block(c, k, by - 3 + i * 2.05, -8.5, [.12, -.1, .06, -.16][i], 1.8));
  block('M', '#ff6a3d', -6.9, 8.6, .4, 1.5); block('J', '#22b8e0', R - 1.9, 8.6, .3, 1.7); block('L', '#ffb400', R - 3.8, 9.1, -.2, 1.5);
  const lion = group(world, 2.2, 0, -8.6), tb = '#ffc04a', tl = '#ffe6b0'; lion.rotation.y = .12;
  mesh(ball(1.15, 10, 8), tb, [0, 1.1, 0], lion); mesh(ball(.8, 9, 7), tl, [0, 1, .5], lion, { s: [1, 1, .8] }); mesh(ball(.95, 10, 8), tb, [0, 2.75, .1], lion);
  for (let a = 0; a < 14; a++) { const t = a / 14 * Math.PI * 2; mesh(cone(.34, .8, 5), a % 2 ? '#e8762c' : '#c95a1c', [Math.cos(t) * 1.05, 2.75 + Math.sin(t) * 1.05, -.05], lion, { r: [0, 0, t - Math.PI / 2] }); }
  for (const s of [-1, 1]) { mesh(ball(.42, 8, 6), tb, [s * .85, .4, .95], lion); mesh(ball(.4, 8, 6), tb, [s * 1.15, 1.55, .35], lion); mesh(ball(.11, 6, 5), '#2a1c18', [s * .33, 2.95, .95], lion); } mesh(ball(.38, 8, 6), tl, [0, 2.55, .85], lion); mesh(ball(.14, 6, 5), '#2a1c18', [0, 2.7, 1.2], lion);
  const st = group(world, R - 3.2, 0, -8.4);['#ff5a5a', '#ff9d3c', '#ffd84a', '#5fd35a', '#3fb6f0'].forEach((c, i) => mesh(tor(1.05 - i * .14, .3, 12), c, [0, .3 + i * .5, 0], st, { r: [Math.PI / 2, 0, 0] })); mesh(ball(.42, 8, 6), '#ff5fa8', [0, 2.85, 0], st);
  const bb = group(world, -.6, 1.1, -8.9);['#ff5a5a', '#ffffff', '#3fb6f0', '#ffffff', '#ffd84a', '#ffffff'].forEach((c, i) => mesh(new T3.SphereGeometry(1.1, 4, 8, i * Math.PI / 3, Math.PI / 3), c, [0, 0, 0], bb)); bb.rotation.set(.5, 0, .4);
  ['#ff6a3d', '#35c9f0', '#ffd84a'].forEach((c, i) => mesh(box(2.6 - i * .2, .45, 1.9), c, [2.6, .23 + i * .45, 9], world, { r: [0, .2 - i * .25, 0] }));
  const win = group(world, mx + 1, 5, Z0 + .1); mesh(box(5, 4.4, .2), '#ffffff', [0, 0, 0], win); for (const x of [-1.15, 1.15]) mesh(flat(2.1, 3.8), basic({ color: '#1c2a8a' }), [x, 0, .12], win, small); mesh(disc(.75, 14), basic({ color: '#fff2b8' }), [1.2, .7, .14], win, small);
  mobile = group(world, -6.6, 6, -.4);['#ffd84a', '#ff5fa8', '#35c9f0', '#6bdc4b'].forEach((c, i) => { const a = i * Math.PI / 2; mesh(cyl(.04, .04, 1.1, 5), '#ffffff', [Math.cos(a), -.6, Math.sin(a)], mobile); mesh(ico(.32), c, [Math.cos(a), -1.3, Math.sin(a)], mobile); mesh(cyl(.05, .05, 1, 5), '#ffffff', [Math.cos(a) / 2, 0, Math.sin(a) / 2], mobile, { r: [0, -a, Math.PI / 2] }); });
}
const sky = new T3.HemisphereLight('#6f86ff', '#33208a', 1); scene.add(sky);
const sun = new T3.DirectionalLight('#8fa8ff', 1.1); sun.position.set(-4, 24, 14); sun.target.position.set(8, 0, 0); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 60 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; scene.add(sun, sun.target);
const lamp = new T3.SpotLight('#ffd9a0', 0, 40, .3, .7, 1); scene.add(lamp, lamp.target);
const NIGHT = { sky: new T3.Color('#6f86ff'), sun: new T3.Color('#8fa8ff') }, DAY = { sky: new T3.Color('#fff4e0'), sun: new T3.Color('#ffe9c0') };
function portraits() {
  const r = new T3.WebGLRenderer({ antialias: true, alpha: true }); r.setSize(160, 160); const s = new T3.Scene(), c = new T3.PerspectiveCamera(26, 1, .1, 20); s.add(new T3.HemisphereLight('#fff', '#b9a4e0', 2.6)); const d = new T3.DirectionalLight('#fff', 2); d.position.set(-2, 4, 5); s.add(d); c.position.set(.5, 1.95, 4); c.lookAt(0, 1.62, 0);
  faces = [0, 1].map(i => { glow = .1; const h = hero(i); glow = 0; s.add(h); r.render(s, c); s.remove(h); return r.domElement.toDataURL(); }); r.dispose(); r.forceContextLoss();
}
function makeHeroes() { const old = heroes; glow = .42; heroes = [0, 1].map(hero); glow = 0; heroes.forEach((h, i) => { if (old) { h.position.copy(old[i].position); h.goal.copy(old[i].goal); h.rotation.copy(old[i].rotation); h.yawGoal = old[i].yawGoal; scene.remove(old[i]); } scene.add(h); }); portraits(); }
