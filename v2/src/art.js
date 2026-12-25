// ===== 모델·재질·상품 포장. 그림 파일 없이 전부 코드로 만듦 =====
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// 색 역할: 초록=내 가게, 주황=길 건너, 빨강=결품·문제, 노랑=돈. 나머지는 차분한 바탕색
export const COL = { green: 0x2fa866, greenD: 0x1c7a48, orange: 0xf0823a, orangeD: 0xb9571d, red: 0xe5484d, yellow: 0xf6c445, cream: 0xf4ede1, wall: 0xe9e1d3, dark: 0x2b2a30, steel: 0xb9bec6, wood: 0xc79a6b, box: 0xc99f6e };

const mats = {};
export function mat(color, rough = 0.75, metal = 0, extra) {
  const k = color + ':' + rough + ':' + metal + (extra ? JSON.stringify(extra) : '');
  if (mats[k]) return mats[k]; const m = mats[k] = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: rough, metalness: metal }, extra)); if (!extra) m.userData.flat = rough + ':' + metal; return m;
}
// 움직이지 않는 조각들을 재질별로 한 덩어리로 합침(그리기 명령을 줄여 폰에서도 부드럽게).
// 단색 재질은 색을 꼭짓점에 옮겨 담아 거칠기가 같으면 색이 달라도 합쳐짐. keep에 든 것과 안 보이는 것은 그대로 둠
const flats = {};
export function bake(root, keep = []) {
  const no = new Set(keep), B = new Map(), dead = []; root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), M = new THREE.Matrix4();
  const add = (o, m, from, count) => {
    const g0 = o.geometry, fl = m.userData.flat, key = (fl ? 'f' + fl : m.uuid) + o.castShadow + o.receiveShadow; let b = B.get(key); if (!b) B.set(key, b = { m: fl ? flats[fl] || (flats[fl] = new THREE.MeshStandardMaterial({ roughness: m.roughness, metalness: m.metalness, vertexColors: true })) : m, c: o.castShadow, r: o.receiveShadow, g: [] });
    const g = new THREE.BufferGeometry(), src = g0.index ? g0.index.array.subarray(from, from + count) : null, map = new Map(), idx = [], P0 = g0.attributes.position, N0 = g0.attributes.normal, U0 = g0.attributes.uv, pos = [], nor = [], uv = [], col = [];
    for (let k = 0; k < count; k++) { const v = src ? src[k] : from + k; let n = map.get(v); if (n === undefined) { map.set(v, n = map.size); pos.push(P0.getX(v), P0.getY(v), P0.getZ(v)); nor.push(N0.getX(v), N0.getY(v), N0.getZ(v)); if (fl) col.push(m.color.r, m.color.g, m.color.b); else uv.push(U0 ? U0.getX(v) : 0, U0 ? U0.getY(v) : 0); } idx.push(n); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute(fl ? 'color' : 'uv', new THREE.Float32BufferAttribute(fl ? col : uv, fl ? 3 : 2)); g.setIndex(idx);
    M.multiplyMatrices(inv, o.matrixWorld); g.applyMatrix4(M); b.g.push(g);
  };
  (function walk(o) {
    if (no.has(o) || !o.visible) return; o.children.slice().forEach(walk);
    if (o === root || !o.isMesh || o.isInstancedMesh || o.children.length) return; const A = Array.isArray(o.material) ? o.material : null; if (A ? A.some(m => !m.visible) : !o.material.visible) return;
    const n = (o.geometry.index || o.geometry.attributes.position).count; if (A) o.geometry.groups.forEach(q => add(o, A[q.materialIndex], q.start, Math.min(q.count, n - q.start))); else add(o, o.material, 0, n); dead.push(o);
  })(root);
  dead.forEach(o => o.parent.remove(o));
  for (const b of B.values()) { const g = b.g.length > 1 ? mergeGeometries(b.g) : b.g[0], e = new THREE.Mesh(g, b.m); g.userData.own = true; e.castShadow = b.c; e.receiveShadow = b.r; root.add(e); }
  return root;
}
export function drop(g) { if (g.parent) g.parent.remove(g); g.traverse(o => { if (o.isMesh && o.geometry.userData.own) o.geometry.dispose(); }); }
const geos = {};
const G = (k, f) => geos[k] || (geos[k] = f());
export const rbox = (w, h, d, r = 0.04, s = 2) => G(`rb${w},${h},${d},${r}`, () => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2, h / 2, d / 2)));
export const boxG = (w, h, d) => G(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d));
export const cyl = (a, b, h, n = 20) => G(`c${a},${b},${h},${n}`, () => new THREE.CylinderGeometry(a, b, h, n));
export const sph = (r, a = 20, b = 14) => G(`s${r},${a}`, () => new THREE.SphereGeometry(r, a, b));
export const cap = (r, l) => G(`cp${r},${l}`, () => new THREE.CapsuleGeometry(r, l, 5, 12));
export function mesh(g, m, x = 0, y = 0, z = 0, o = {}) { const e = new THREE.Mesh(g, m); e.position.set(x, y, z); e.castShadow = o.cast !== false; e.receiveShadow = o.recv !== false; if (o.ry) e.rotation.y = o.ry; if (o.rx) e.rotation.x = o.rx; if (o.rz) e.rotation.z = o.rz; return e; }

export function canvasTex(w, h, draw, o = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = o.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = 8;
  if (o.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(o.repeat[0], o.repeat[1]); } return t;
}
const F = (s, b = 1) => `${b ? '700 ' : ''}${s}px Pretendard, sans-serif`;

// ---------- 상품 ----------
// c1 바탕, c2 띠, c3 글자. 빨강은 결품 신호 전용이라 포장엔 안 씀
export const SKU = {
  cola:   { c1: '#274b8f', c2: '#7fd0e8', c3: '#fff', t: 'COOL' },
  coffee: { c1: '#5a3a28', c2: '#e6c48f', c3: '#fff3dc', t: 'CAFE' },
  beer:   { c1: '#e9c15a', c2: '#fffaf0', c3: '#6a4a12', t: 'LAGER' },
  milk:   { c1: '#f7f8fb', c2: '#6fb4e8', c3: '#2d6ca6', t: '우유' },
  bento:  { c1: '#2f2a2c', c2: '#c9a24e', c3: '#fff', t: '도시락' },
  rice:   { c1: '#fbfaf5', c2: '#27553b', c3: '#27553b', t: '참치' },
  sand:   { c1: '#f6e7c4', c2: '#8fbf5a', c3: '#5b4524', t: 'EGG' },
  ramen:  { c1: '#f3e3c8', c2: '#c06a2c', c3: '#8a4212', t: '라면' },
  snack:  { c1: '#8c6bc0', c2: '#f7d774', c3: '#fff', t: 'CHIP' },
  ice:    { c1: '#bfe6f2', c2: '#f49ac1', c3: '#a8437a', t: 'ICE' },
  umb:    { c1: '#3c5a9a', c2: '#dfe6f5', c3: '#fff', t: '' }
};
function label(id) {
  const s = SKU[id];
  return canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = s.c1; x.fillRect(0, 0, w, h);
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,255,255,.22)'); g.addColorStop(.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.18)');
    if (id === 'bento') {   // 뚜껑으로 보이는 반찬 네 칸
      x.fillStyle = '#1f1b1d'; x.fillRect(10, 10, 236, 236);
      x.fillStyle = '#fbf8ef'; x.fillRect(20, 20, 118, 216); x.fillStyle = '#2b2a28'; for (let k = 0; k < 14; k++) x.fillRect(60 + (k * 37) % 40, 90 + (k * 53) % 70, 5, 3);
      x.fillStyle = '#a8602f'; x.fillRect(150, 20, 86, 96); x.fillStyle = '#c98447'; for (let k = 0; k < 4; k++) x.fillRect(156, 28 + k * 22, 74, 12);
      x.fillStyle = '#e8b93c'; x.fillRect(150, 126, 86, 48); x.fillStyle = '#6fa04a'; x.fillRect(150, 184, 86, 52);
      x.fillStyle = s.c2; x.fillRect(0, 104, w, 44); x.fillStyle = '#2b2219'; x.font = F(34); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s.t, w / 2, 128);
    } else if (id === 'rice') {
      x.fillStyle = s.c1; x.fillRect(0, 0, w, h); x.fillStyle = s.c2; x.fillRect(0, h * .62, w, h * .38);
      x.fillStyle = '#e9b64a'; x.beginPath(); x.arc(w / 2, h * .42, 44, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = F(38); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s.t, w / 2, h * .43);
    } else if (id === 'umb') {
      for (let k = 0; k < 4; k++) { x.fillStyle = k % 2 ? s.c1 : '#4a6db4'; x.fillRect(k * 64, 0, 64, h); }
    } else {
      x.fillStyle = s.c2;
      if (id === 'snack') { x.beginPath(); x.ellipse(w / 2, h * .62, 84, 56, -.2, 0, 7); x.fill(); x.fillStyle = '#e0a93f'; for (let k = 0; k < 5; k++) { x.beginPath(); x.ellipse(70 + k * 30, 170 + (k % 2) * 16, 24, 15, k, 0, 7); x.fill(); } }
      else if (id === 'milk') { x.beginPath(); x.moveTo(0, 170); x.bezierCurveTo(70, 120, 150, 210, w, 150); x.lineTo(w, h); x.lineTo(0, h); x.fill(); }
      else if (id === 'cola') { x.beginPath(); x.moveTo(0, 150); x.bezierCurveTo(80, 90, 170, 200, w, 130); x.lineTo(w, 180); x.bezierCurveTo(170, 240, 80, 140, 0, 200); x.fill(); }
      else { x.fillRect(0, h * .58, w, h * .2); }
      x.fillStyle = s.c3; x.font = F(s.t.length > 4 ? 46 : 56); x.textAlign = 'center'; x.textBaseline = 'middle';
      // 원통은 앞뒤로 두 번 감김
      if (['cola', 'coffee', 'beer', 'ramen'].includes(id)) { x.font = F(s.t.length > 4 ? 32 : 40); x.fillText(s.t, w * .25, h * .4); x.fillText(s.t, w * .75, h * .4); } else x.fillText(s.t, w / 2, h * .36);
    }
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  });
}
function lathe(pts, n = 16) { return new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n); }
function prism(w, h, d) { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.quadraticCurveTo(w / 2 + .01, h * .1, w * .06, h); s.lineTo(-w * .06, h); s.quadraticCurveTo(-w / 2 - .01, h * .1, -w / 2, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 2, curveSegments: 4 }); g.translate(0, 0, -d / 2);
  const u = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i) / w + .5, p.getY(i) / h); return g; }
function pillow(w, h, d) { const g = new RoundedBoxGeometry(w, h, d, 3, .05), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = p.getY(i) / (h / 2), k = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(v), 3))); p.setZ(i, p.getZ(i) * (.18 + .82 * k)); p.setX(i, p.getX(i) * (1 - .05 * k)); } g.computeVertexNormals(); g.translate(0, h / 2, 0); return g; }
const SHAPES = {
  cola: () => lathe([[0, 0], [.088, 0], [.095, .02], [.095, .26], [.08, .32], [.035, .40], [.035, .44], [0, .44]]),
  coffee: () => lathe([[0, 0], [.07, 0], [.085, .02], [.085, .25], [.07, .275], [0, .275]]),
  beer: () => lathe([[0, 0], [.075, 0], [.092, .02], [.092, .32], [.075, .35], [0, .35]]),
  milk: () => { const a = new THREE.BoxGeometry(.18, .3, .18); a.translate(0, .15, 0); const s = prism(.18, .1, .16); s.rotateY(Math.PI / 2); s.translate(0, .3, 0); s.deleteAttribute('normal'); s.computeVertexNormals(); return mergeGeometries([a.toNonIndexed(), s.index ? s.toNonIndexed() : s]); },
  bento: () => { const g = new RoundedBoxGeometry(.36, .09, .3, 2, .02); g.translate(0, .045, 0); return g; },
  rice: () => prism(.27, .25, .12),
  sand: () => { const g = prism(.3, .24, .14); return g; },
  ramen: () => lathe([[0, 0], [.095, 0], [.13, .22], [.142, .225], [.142, .245], [0, .25]], 18),
  snack: () => pillow(.29, .38, .15),
  ice: () => pillow(.2, .34, .09),
  umb: () => { const a = new THREE.ConeGeometry(.07, .72, 10); a.rotateX(Math.PI); a.translate(0, .42, 0); const b = new THREE.CylinderGeometry(.014, .014, .22, 6); b.translate(0, .86, 0); const c = new THREE.TorusGeometry(.045, .014, 6, 10, Math.PI); c.translate(.045, .97, 0); return mergeGeometries([a, b, c]); }
};
const skuCache = {};
export function sku(id) {
  if (skuCache[id]) return skuCache[id];
  const map = label(id), shiny = { cola: .18, coffee: .28, beer: .25, snack: .3, ice: .35, bento: .3 }[id] || .55;
  const g = SHAPES[id](); if (id === 'bento') { const u = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i) / .36 + .5, .5 - p.getZ(i) / .3); }
  return (skuCache[id] = { geo: g, mat: new THREE.MeshStandardMaterial({ map, roughness: shiny, metalness: ['coffee', 'beer'].includes(id) ? .45 : 0 }), map });
}
// 화면 UI에도 같은 상품 그림을 씀(발주서 아이콘과 매대가 같은 물건으로 읽히게)
export function skuIcons(size = 128) {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(size, size); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.25;
  const s = new THREE.Scene(); s.add(new THREE.HemisphereLight(0xffffff, 0xb9b0a4, 2.4)); const d = new THREE.DirectionalLight(0xffffff, 2.6); d.position.set(-2, 4, 5); s.add(d);
  const cam = new THREE.PerspectiveCamera(22, 1, .1, 10), out = {};
  for (const id in SKU) {
    const k = sku(id), m = new THREE.Mesh(k.geo, k.mat); k.geo.computeBoundingSphere(); const b = k.geo.boundingSphere;
    if (id === 'umb') m.rotation.z = -.5; else if (id === 'bento') m.rotation.x = .25; m.rotation.y = -.4 + (['cola', 'coffee', 'beer', 'ramen'].includes(id) ? 1.9 : 0);
    s.add(m); m.updateMatrixWorld(); const c = b.center.clone().applyMatrix4(m.matrixWorld); cam.position.set(c.x, c.y + b.radius * 2.6, c.z + b.radius * 5.2); cam.lookAt(c); r.render(s, cam); out[id] = r.domElement.toDataURL(); s.remove(m);
  }
  r.dispose(); r.forceContextLoss(); return out;
}

// ---------- 사람 ----------
const SKINS = [0xf6d3b8, 0xefc3a0, 0xe0aa84, 0xf8dcc6], HAIRS = [0x2d2326, 0x4a332a, 0x6b4a36, 0x1f2026, 0x8a5a3a];
const TOPS = [0x6f8fae, 0xc7a27c, 0x8c7fa8, 0xd8d2c6, 0x55606e, 0x9fb08b, 0xb7848c, 0x3f4a63, 0xe3c9a6], BOTS = [0x3a4152, 0x4d4a50, 0x6e6254, 0x2f3138, 0x7d8794];
const hairG = () => G('hairTop', () => { const g = new THREE.SphereGeometry(.292, 22, 14, 0, Math.PI * 2, 0, Math.PI * .56); g.rotateX(-.38); return g; });
export function person(o) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const skin = mat(o.skin, .65), top = mat(o.top, .85), bot = mat(o.bot, .85), hair = mat(o.hair, .6), shoe = mat(o.shoe || 0xf3f0ea, .7);
  const torso = mesh(G('torso', () => { const t = new THREE.CapsuleGeometry(.185, .2, 6, 16); t.scale(1, 1, .82); return t; }), top, 0, .56, 0); body.add(torso);
  if (o.apron) { body.add(mesh(rbox(.3, .32, .05, .02), mat(COL.green, .8), 0, .53, .145)); body.add(mesh(rbox(.1, .055, .02, .008), mat(0xfffaf0, .6), .07, .63, .175, { cast: false })); }
  if (o.orange) body.add(mesh(rbox(.3, .32, .05, .02), mat(COL.orange, .8), 0, .53, .145));
  const head = new THREE.Group(); head.position.y = 1.02; body.add(head);
  head.add(mesh(G('head', () => { const h = new THREE.SphereGeometry(.28, 24, 18); h.scale(1, .95, .96); return h; }), skin));
  head.add(mesh(hairG(), hair, 0, .015, -.012));
  if (o.style === 1) head.add(mesh(G('bun', () => { const b = new THREE.SphereGeometry(.12, 14, 10); return b; }), hair, 0, .2, -.24));
  if (o.style === 2) { const l = mesh(G('long', () => { const b = new THREE.CapsuleGeometry(.2, .2, 5, 14); b.scale(1.18, 1, .55); return b; }), hair, 0, -.12, -.16); head.add(l); }
  const eyeM = mat(0x26222a, .3), eye = G('eye', () => { const e = new THREE.SphereGeometry(.033, 10, 8); e.scale(1, 1.35, .5); return e; });
  const eyes = [mesh(eye, eyeM, -.095, -.015, .262, { cast: false }), mesh(eye, eyeM, .095, -.015, .262, { cast: false })]; head.add(...eyes);
  const ch = G('cheek', () => { const e = new THREE.SphereGeometry(.036, 8, 6); e.scale(1.2, .7, .3); return e; }), cm = mat(0xf0a08e, .9); head.add(mesh(ch, cm, -.155, -.085, .225, { cast: false }), mesh(ch, cm, .155, -.085, .225, { cast: false }));
  if (o.cap) { const c = mat(COL.green, .75); head.add(mesh(G('capTop', () => new THREE.SphereGeometry(.302, 22, 12, 0, Math.PI * 2, 0, Math.PI * .44)), c, 0, .035, -.01)); head.add(mesh(G('brim', () => { const b = new THREE.CylinderGeometry(.21, .21, .025, 20); b.scale(1, 1, .8); return b; }), mat(COL.greenD, .75), 0, .105, .23, { rx: .18 })); }
  if (o.glasses) { const t = G('gl', () => new THREE.TorusGeometry(.06, .01, 6, 16)); head.add(mesh(t, eyeM, -.095, -.015, .28, { cast: false }), mesh(t, eyeM, .095, -.015, .28, { cast: false })); }
  if (o.scarf != null) body.add(mesh(G('scarf', () => { const t = new THREE.TorusGeometry(.17, .06, 8, 18); t.rotateX(Math.PI / 2); return t; }), mat(o.scarf, .95), 0, .79, 0));
  if (o.bag != null) body.add(mesh(rbox(.24, .3, .12, .05), mat(o.bag, .8), 0, .58, -.2));
  const limb = (m, r, l, x, y, end, endM) => { const p = new THREE.Group(); p.position.set(x, y, 0); p.add(mesh(cap(r, l), m, 0, -l / 2, 0)); const e = mesh(end, endM, 0, -l - r * .3, end === shoeG() ? .025 : 0); p.add(e); body.add(p); return p; };
  const hand = sph(.055, 12, 8);
  const aL = limb(top, .055, .2, -.225, .7, hand, skin), aR = limb(top, .055, .2, .225, .7, hand, skin); aL.rotation.z = -.16; aR.rotation.z = .16;
  const lL = limb(bot, .072, .16, -.09, .32, shoeG(), shoe), lR = limb(bot, .072, .16, .09, .32, shoeG(), shoe);
  const hold = new THREE.Group(); hold.position.set(0, .56, .33); body.add(hold);
  const E = new THREE.Group(); E.position.set(0, -.015, 0); eyes.forEach(e => { e.position.y = 0; E.add(e); }); head.add(E);
  [aL, aR, lL, lR, E].forEach(q => bake(q)); bake(head, [E]); bake(body, [head, aL, aR, lL, lR, hold]);
  g.userData = { body, head, aL, aR, lL, lR, hold, eyes: E, ph: Math.random() * 6, look: o };
  return g;
}
function shoeG() { return G('shoe', () => { const s = new THREE.SphereGeometry(.08, 12, 8); s.scale(.9, .6, 1.35); return s; }); }
export function customerLook(n) { const p = (a, k) => a[(n >> k) % a.length]; return { skin: p(SKINS, 0), hair: p(HAIRS, 2), top: p(TOPS, 1), bot: p(BOTS, 3), style: n % 3, glasses: n % 7 === 0, bag: n % 4 === 0 ? TOPS[(n + 3) % TOPS.length] : null }; }
export const MANAGER = { skin: SKINS[0], hair: 0x4a332a, top: 0xf7f3ea, bot: 0x33363f, apron: true, cap: true, style: 0 };
export const ALBA = { skin: SKINS[1], hair: 0x6b4a36, top: 0xf7f3ea, bot: 0x4d4a50, apron: true, style: 1 };
export function robot() {   // 길 건너 AI 점장
  const g = new THREE.Group(), w = mat(0xf0eee9, .35, .1), o = mat(COL.orange, .5), k = mat(0x23242a, .2);
  g.add(mesh(cyl(.2, .27, .45), w, 0, .42, 0), mesh(cyl(.272, .272, .07), o, 0, .3, 0), mesh(rbox(.62, .46, .42, .15, 4), w, 0, .95, 0), mesh(rbox(.5, .3, .06, .06, 3), k, 0, .95, .2));
  const e = new THREE.MeshStandardMaterial({ color: 0, emissive: COL.orange, emissiveIntensity: 3 });
  g.add(mesh(sph(.045), e, -.11, .96, .235, { cast: false }), mesh(sph(.045), e, .11, .96, .235, { cast: false }), mesh(cyl(.012, .012, .2, 6), k, 0, 1.26, 0), mesh(sph(.045), e, 0, 1.38, 0, { cast: false }));
  g.add(mesh(cap(.05, .2), w, -.33, .5, .02, { rz: -.25 }), mesh(cap(.05, .2), w, .33, .5, .02, { rz: .25 }), mesh(cyl(.24, .24, .1), k, 0, .1, 0)); return bake(g);
}
export function animate(g, dt, s) {   // s: moving, pose('idle'|'fill'|'count'|'scan'|'carry'|'sad'|'happy'), speed
  const u = g.userData; u.ph += dt * (s.moving ? 11 * (s.speed || 1) : 2.4); const a = Math.sin(u.ph), k = 1 - Math.exp(-dt * 14);
  const to = (o, p, v) => { o[p] += (v - o[p]) * k; };
  const sw = s.moving ? .85 : 0; to(u.lL.rotation, 'x', a * sw); to(u.lR.rotation, 'x', -a * sw);
  u.body.position.y = s.moving ? Math.abs(Math.cos(u.ph)) * .05 : 0; to(u.body.rotation, 'x', s.moving ? .09 : 0); to(u.body.rotation, 'z', s.moving ? a * .035 : 0);
  let l = -a * sw * .8, r = a * sw * .8, hx = s.moving ? 0 : a * .02;
  if (s.pose === 'carry') { l = r = -1.25; } else if (s.pose === 'fill') { l = -1.5 + Math.sin(u.ph * 5) * .5; r = -1.5 - Math.sin(u.ph * 5) * .5; }
  else if (s.pose === 'count') { l = -1.1; r = -1.3 + Math.sin(u.ph * 6) * .2; hx = .25; } else if (s.pose === 'scan') { l = -.9 + Math.sin(u.ph * 5) * .35; r = -.9 - Math.sin(u.ph * 5) * .35; hx = .12; }
  else if (s.pose === 'happy') { l = r = -2.7 + a * .3; u.body.position.y = Math.abs(Math.sin(u.ph * 3)) * .1; } else if (s.pose === 'sad') hx = .35;
  to(u.aL.rotation, 'x', l); to(u.aR.rotation, 'x', r); to(u.head.rotation, 'x', hx);
  const bl = (u.ph * .4) % 3.2 < .09 ? .1 : 1; u.eyes.scale.y = bl;
}
const boxes = {};
export function boxMesh(id, s = 1) {   // 상품 그림이 붙은 종이 상자
  const o = boxes[id]; if (o) { const c = o.clone(); c.scale.setScalar(s); return c; }
  const g = new THREE.Group(); g.add(mesh(rbox(.46, .32, .36, .015), mat(COL.box, .9), 0, .16, 0)); g.add(mesh(boxG(.09, .005, .362), mat(0xe8d9bd, .9), 0, .322, 0));
  if (id) { const l = new THREE.Mesh(G('lab', () => new THREE.PlaneGeometry(.2, .2)), new THREE.MeshStandardMaterial({ map: sku(id).map, roughness: .7 })); l.position.set(0, .165, .1815); g.add(l); const t = l.clone(); t.position.set(-.13, .3245, 0); t.rotation.x = -Math.PI / 2; t.scale.setScalar(.8); g.add(t); }
  boxes[id] = bake(g); return boxMesh(id, s);
}
