// ===== 3D 세계: 매장·거리·길 건너 가게·빛·날씨. Sim의 상태를 읽어서 그리기만 함 =====
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { P, CAP, LAYOUT as L, OPEN } from './sim.js';
import { COL, mat, mesh, rbox, boxG, cyl, sph, canvasTex, sku, person, animate, customerLook, MANAGER, robot, boxMesh, bake, drop } from './art.js';

const X0 = L.x0, X1 = L.x1, Z0 = L.z0, Z1 = L.z1, W = X1 - X0, D = Z1 - Z0, CX = (X0 + X1) / 2, CZ = (Z0 + Z1) / 2, DX = L.door.x;   // 매장 크기
const V = (x, y, z) => new THREE.Vector3(x, y, z), lerp = (a, b, k) => a + (b - a) * k, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

// 하루의 빛. [시각, 하늘위, 하늘아래, 해색, 해세기, 해방향(x,y,z), 바탕빛, 가게등(0~1)]
const SKY = [
  [0,    '#0a1026', '#24304f', '#8fa8e0', .5, [-5, 9, 6],  .26, 1],
  [5.2,  '#1d2748', '#5b5677', '#9fb0e0', .55,  [-6, 8, 6],  .34, 1],
  [6.3,  '#5f7fb5', '#f3b78f', '#ffbf8c', 1.7, [-9, 5, 6],  .5, .7],
  [8,    '#7fb4e6', '#dcebf5', '#ffe0b8', 2.3, [-8, 9, 6],  .62, .15],
  [12.5, '#6fb0ea', '#e4f1fa', '#fff0da', 2.5, [-4, 11, 6], .68, .05],
  [16,   '#79addf', '#f3e4cf', '#ffdaa4', 2.4, [5, 9, 7],   .6, .12],
  [18,   '#6a7fb8', '#f6b27c', '#ffa468', 2.0, [8, 5, 7],   .5, .55],
  [19.3, '#343a70', '#a8628a', '#c39ad0', .8, [7, 7, 7],   .36, .95],
  [21,   '#0f1735', '#33406a', '#8fa8e0', .5,  [-5, 9, 6],  .26, 1],
  [24,   '#0a1026', '#24304f', '#8fa8e0', .5, [-5, 9, 6],  .26, 1]
].map(k => [k[0], new THREE.Color(k[1]), new THREE.Color(k[2]), new THREE.Color(k[3]), k[4], k[5], k[6], k[7]]);
const TINT = { sun: [1, 1, '#ffffff'], cloud: [.55, 1.05, '#dfe5ec'], rain: [.32, .95, '#aebccd'], heat: [1.12, 1.05, '#ffe9c0'], cold: [.8, 1.05, '#dbe8fa'] };

// 마지막 색 보정: 대비를 살짝 올리고, 어두운 곳은 푸르게 밝은 곳은 따뜻하게
const GRADE = { uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 u; void main(){ vec3 c=texture2D(tDiffuse,u).rgb; float l=dot(c,vec3(.299,.587,.114));
    c=mix(vec3(l),c,1.2); c=mix(c,c*c*(3.-2.*c),.32); c+=mix(vec3(-.012,.0,.022),vec3(.018,.006,-.016),smoothstep(.15,.85,l));
    vec2 q=u-.5; c*=1.-dot(q,q)*.42; gl_FragColor=vec4(clamp(c,0.,1.),1.); }` };
const WET = { name: 'Wet', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, k: { value: 0 }, t: { value: 0 } },
  vertexShader: 'uniform mat4 textureMatrix; varying vec4 u; varying vec3 w; void main(){ u=textureMatrix*vec4(position,1.); vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float k,t; varying vec4 u; varying vec3 w;
    float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); }
    float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
    void main(){ vec3 v=normalize(cameraPosition-w); float fr=.12+.88*pow(1.-clamp(v.y,0.,1.),3.); float pd=smoothstep(.42,.66,n(w.xz*.7)*.7+n(w.xz*2.3)*.3);
      vec2 r=(vec2(n(w.xz*9.+t*3.),n(w.xz*9.-t*3.+40.))-.5); vec2 uv=u.xy/u.w+r*mix(.02,.006,pd); vec3 c=vec3(0.); float s=mix(.016,.003,pd); for(int i=-3;i<=3;i++) c+=texture2D(tDiffuse,uv+vec2(0.,float(i)*s)).rgb; c/=7.;
      gl_FragColor=vec4(min(c,vec3(3.))*fr*mix(.45,1.,pd)*k,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` };

const FIX = {   // 단마다 [높이, 앞뒤]. 아래 단이 앞으로 나와 위에서 봐도 다 보임
  cooler: { rows: [[1.42, -.16], [.86, -.02], [.3, .12]], cols: 4 },
  open: { rows: [[1.24, -.24], [.8, -.02], [.4, .2]], cols: 4 },
  gondola: { rows: [[1.0, -.2], [.62, .02], [.22, .22]], cols: 4 },
  low: { rows: [[.76, -.2], [.48, .02], [.2, .22]], cols: 4 },   // 앞줄은 낮게: 뒷줄 아래 단이 가려지지 않게
  chest: { rows: [[.65, .02], [.65, -.15], [.65, -.32]], cols: 4 },
  stand: { rows: [[.1, -.18], [.1, 0], [.1, .18]], cols: 4 }
};
const TURN = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2);
const turn = (b, x, y, z) => { const c = Math.cos(b.th), n = Math.sin(b.th); return [b.x + x * c + z * n, y, b.z - x * n + z * c]; };   // 매대 기준 자리 → 매장 자리
// 진열: 한 묶음을 여러 개로 그림(재고 계산과는 무관). 앞면부터, 모든 단에 고르게, 왼쪽부터 참.
// c 가로 칸, l 앞뒤 겹(또는 쌓기), dz 겹 간격, dy 쌓는 높이, s 크기. 묶음당 개수 = 단 × c × l ÷ CAP
const FACE = {
  cola: { c: 6, l: 2, dz: .19, s: 1.02 }, coffee: { c: 6, l: 2, dz: .18, s: 1.12 }, beer: { c: 6, l: 2, dz: .19, s: 1.05 },
  milk: { c: 6, l: 2, dz: .19, s: 1.02 }, sand: { c: 4, l: 3, dz: .125, s: .88 }, rice: { c: 4, l: 3, dz: .12, s: .98 }, bento: { c: 4, l: 3, dy: .076, s: .82 },
  snack: { c: 8, l: 2, dz: .13, s: .8 }, ramen: { c: 8, l: 1, s: .84 }, ice: { c: 8, l: 1, s: .95 }, umb: { c: 4, l: 2, dz: .09, s: 1 }
};
const fixOf = b => FIX[b.low ? 'low' : b.kind], perPack = id => fixOf(L.bays[id]).rows.length * FACE[id].c * FACE[id].l / CAP;
export function slotPos(id, m) {   // m번째 상품의 자리
  const b = L.bays[id], f = fixOf(b), F = FACE[id], R = f.rows.length, l = Math.floor(m / (R * F.c)), c = Math.floor(m % (R * F.c) / R), q = f.rows[m % R], sp = b.kind === 'stand' ? .16 : (b.w - (b.kind === 'chest' ? .24 : .14)) / F.c;
  return turn(b, (c - (F.c - 1) / 2) * sp, q[0] + l * (F.dy || 0), q[1] + (F.dz ? ((F.l - 1) / 2 - l) * F.dz : 0));
}

export class World {
  constructor(canvas, q) {
    this.q = q; this.time = 0; this.mode = 'title'; this.sim = null; this.w = 'sun'; this.hour = 20.5; this.targetHour = 20.5;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: q === 'low', powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.02;
    const s = this.s = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(26, 1, .5, 160);
    this.env(); s.environmentIntensity = .35;
    s.fog = new THREE.Fog(0xffffff, 40, 110);
    this.buildLights(); this.buildSky(); this.buildStreet(); this.buildWet(); this.buildStore(); this.buildFixtures(); this.buildRival(); this.buildVehicles(); this.buildWeather(); this.buildFx(); this.bakeAll();
    this.people = new Map(); this.pass = [];
    // 바닥 얼룩: 물기(푸른빛)와 흘린 것(갈색)
    this.dirt = [0, 1, 2, 3].map(() => { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x6f8fae, roughness: .15, transparent: true, opacity: .55, depthWrite: false }); for (const [x, z, r] of [[0, 0, .3], [.26, .1, .17], [-.2, .18, .14], [.05, -.27, .12]]) g.add(mesh(new THREE.CircleGeometry(r, 20), m, x, .012, z, { rx: -Math.PI / 2, cast: false })); g.userData.m = m; g.visible = false; s.add(g); return g; });
    this.manager = person(MANAGER); s.add(this.manager);
    this.camPos = V(-5, 2.4, 19); this.camAt = V(5, 2.2, 2); this.camFov = 34; this.zoom = 1; this.pan = V(0, 0, 0); this.shake = 0; this.lift = 0; this.liftT = 0;
    this.cam.position.copy(this.camPos); this.setQuality(q);
  }
  bakeAll() {   // 다 지은 뒤 한 번만: 움직이는 것만 남기고 합침
    const buy = [this.neon, this.kiosk, this.cctv, this.cof, this.fryer, ...this.hotP], deco = [this.wave, this.pot]; deco.forEach(v => bake(v)); buy.forEach(v => { v.visible = true; bake(v); }); this.doors.forEach(d => bake(d)); bake(this.gate); bake(this.roof); bake(this.cart); this.cars.forEach(c => bake(c.m)); bake(this.truck); this.leaves.forEach(t => bake(t));
    // AI 가게 진열: 한 번에 그리고, 남은 수만큼만 보이게 함
    { const N = this.rBox.length, im = this.rIm = new THREE.InstancedMesh(boxG(.17, .2, .16), new THREE.MeshStandardMaterial({ roughness: .6 }), N), at = this.rBox.map((b, k) => [b, k * 11 % N]).sort((a, b) => a[1] - b[1]); at.forEach(([b], k) => { b.updateMatrix(); im.setMatrixAt(k, b.matrix); im.setColorAt(k, b.material.color); this.rival.remove(b); }); im.receiveShadow = true; this.rival.add(im); }
    const keep = Object.values(this.bay).flatMap(b => [b.im, b.ring, b.disc, b.ev]); bake(this.store, [...buy, ...deco, ...this.doors, this.gate, ...this.backBox, ...keep]); buy.forEach(v => { v.visible = false; }); bake(this.street, this.leaves); bake(this.rival, [this.bot, this.rIm]);
    // 가까운 가게부터 그리고 거리·하늘은 나중에: 가려질 곳을 두 번 칠하지 않음
    this.street.children.forEach(m => { m.renderOrder = 2; }); this.leaves.forEach(t => t.children.forEach(m => { m.renderOrder = 0; })); this.rival.children.forEach(m => { if (m.material && !m.material.transparent) m.renderOrder = 1; }); this.store.children.forEach(m => { if (m.material && m.material.map && !m.material.transparent) m.renderOrder = 1; }); this.skyE.renderOrder = 3;
  }
  setQuality(q) {
    this.q = q; const r = this.r; this.sun.shadow.mapSize.setScalar(q === 'high' ? 2048 : 1024); if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    this.lampLights.forEach((l, k) => { l.visible = q !== 'low' || k < 1; });
    this.comp = null; this.s.environment = q === 'low' ? null : this.envT.texture;   // 가장 낮은 화질은 반사 대신 바탕빛을 올림(applyLight)
    if (q !== 'low') {
      const c = this.comp = new EffectComposer(r, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: q === 'high' ? 4 : 2 }));
      c.addPass(new RenderPass(this.s, this.cam));
      if (q === 'high') { const g = this.gtao = new GTAOPass(this.s, this.cam, 4, 4); g.blendIntensity = .85; g.updateGtaoMaterial({ radius: .55, distanceExponent: 1.4, thickness: 1.2, scale: 1.15, samples: 12 }); c.addPass(g); }
      this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .3, .6, 1.05); c.addPass(this.bloom); c.addPass(new OutputPass()); c.addPass(new ShaderPass(GRADE));
    }
    if (this.W) this.resize(this.W, this.H);
  }
  env() { const pm = new THREE.PMREMGenerator(this.r); if (this.envT) this.envT.dispose(); this.envT = pm.fromScene(new RoomEnvironment(), .04); this.s.environment = this.q === 'low' ? null : this.envT.texture; pm.dispose(); }
  resize(w, h) {
    this.W = w; this.H = h; const d = Math.min(window.devicePixelRatio || 1, this.q === 'high' ? 2 : this.q === 'mid' ? 1.5 : 1) * (this.thin || 1);
    this.r.setPixelRatio(d); this.r.setSize(w, h, false); if (this.comp) { this.comp.setPixelRatio(d); this.comp.setSize(w, h); }
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
  }

  // ---------- 빛·하늘 ----------
  buildLights() {
    const s = this.s, d = this.sun = new THREE.DirectionalLight(0xffffff, 3); d.castShadow = true; const c = d.shadow.camera; c.left = -15; c.right = 17; c.top = 13; c.bottom = -13; c.near = 1; c.far = 50; d.shadow.bias = -.0004; d.shadow.normalBias = .03; d.shadow.radius = 4; s.add(d, d.target); d.target.position.set(1.5, 0, 0);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0xb7a58c, 1); s.add(this.hemi);
    this.shop = [[-.1, 1.4], [2, -1.2], [5.2, -1], [3.4, 2.9]].map(p => { const l = new THREE.PointLight(0xfff0d8, 0, 9, 1.4); l.position.set(p[0], 2.9, p[1]); s.add(l); return l; });
    this.lampLights = [[-4.6, 7.2], [8.3, 7.2]].map(p => { const l = new THREE.PointLight(0xffc98a, 0, 10, 1.5); l.position.set(p[0], 3.6, p[1]); s.add(l); return l; });
    this.rivalL = new THREE.PointLight(0xffa25e, 0, 11, 1.4); this.rivalL.position.set(13, 2.4, 5.4); s.add(this.rivalL);
    this.glow = [];   // 밤에 켜지는 발광 재질 [재질, 최대, 낮값]
  }
  em(color, max, day = .15, map) { const m = new THREE.MeshStandardMaterial({ color: map ? 0xffffff : color, emissive: map ? 0xffffff : color, emissiveMap: map || null, map: map || null, emissiveIntensity: day, roughness: .5 }); this.glow.push([m, max, day]); return m; }
  buildSky() {
    this.skyM = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, n: { value: 0 } },
      vertexShader: 'varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 p; uniform vec3 a,b; uniform float n;
        float h(vec3 q){ return fract(sin(dot(q,vec3(12.98,78.23,37.7)))*43758.5); }
        void main(){ vec3 d=normalize(p); float k=smoothstep(-.02,.55,d.y); vec3 c=mix(b,a,k); vec3 g=floor(d*140.); float st=step(.9975,h(g))*n*smoothstep(.12,.4,d.y); c+=st*.9; gl_FragColor=vec4(c,1.); }` });
    const m = new THREE.Mesh(new THREE.SphereGeometry(120, 32, 16), this.skyM); m.frustumCulled = false; this.s.add(m); this.skyE = m;
  }
  applyLight(dt) {
    const h = this.hour, t = TINT[this.w]; let i = 0; while (i < SKY.length - 2 && SKY[i + 1][0] <= h) i++;
    const A = SKY[i], B = SKY[i + 1], k = clamp((h - A[0]) / (B[0] - A[0])), wt = new THREE.Color(t[2]);
    const top = A[1].clone().lerp(B[1], k).multiply(wt), bot = A[2].clone().lerp(B[2], k); const g = this.w === 'rain' ? .55 : this.w === 'cloud' || this.w === 'cold' ? .35 : 0; const grey = new THREE.Color().setScalar((top.r + top.g + top.b) / 3 * 1.05); top.lerp(grey, g); bot.lerp(grey, g * .9);
    this.skyM.uniforms.a.value.copy(top); this.skyM.uniforms.b.value.copy(bot); this.s.fog.color.copy(bot);
    const sun = this.sun; sun.color.copy(A[3]).lerp(B[3], k).multiply(wt); sun.intensity = lerp(A[4], B[4], k) * t[0]; const d = [0, 1, 2].map(j => lerp(A[5][j], B[5][j], k)); sun.position.set(1.5 + d[0] * 1.6, d[1] * 1.6, d[2] * 1.6);
    this.hemi.color.copy(top).lerp(new THREE.Color(1, 1, 1), .55); this.hemi.intensity = lerp(A[6], B[6], k) * t[1]; const n = Math.max(lerp(A[7], B[7], k), this.w === 'rain' ? .5 : this.w === 'cloud' ? .3 : 0); this.night = n;
    this.skyM.uniforms.n.value = clamp(n * 1.6 - .9);
    this.s.environmentIntensity = lerp(.3, .1, n); if (this.q === 'low') this.hemi.intensity += lerp(.95, .5, n); this.shop.forEach(l => { l.intensity = lerp(.6, 7, n); }); this.lampLights.forEach(l => { l.intensity = 20 * clamp(n * 1.5 - .5); }); this.rivalL.intensity = lerp(0, 13, n);
    this.glow.forEach(e => { e[0].emissiveIntensity = lerp(e[2], e[1], n); }); this.streaks.forEach(m => { m.material.opacity = clamp(n * 1.5 - .5) * (this.w === 'rain' ? .5 : .22); });
    if (this.bloom) this.bloom.strength = lerp(.08, .3, n);
    const wet = this.w === 'rain' ? 1 : 0; this.wet = lerp(this.wet || 0, wet, Math.min(1, dt * 1.5)); this.wetM.visible = this.q !== 'low' && this.wet > .05; this.wetM.material.uniforms.k.value = this.wet * .85; this.wetM.material.uniforms.t.value = this.time; this.roadM.roughness = lerp(.92, .22, this.wet); this.walkM.roughness = lerp(.9, .38, this.wet); this.roadM.color.setHex(0x565861).lerp(new THREE.Color(0x33363f), this.wet); this.walkM.color.setHex(0xffffff).lerp(new THREE.Color(0xa7a9b2), this.wet);
  }

  // ---------- 거리 ----------
  buildStreet() {
    const s = this.s, g = this.street = new THREE.Group(); s.add(g);
    const paver = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#cfc8bb'; x.fillRect(0, 0, w, h); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const v = 196 + (i * 7 + j * 13) % 5 * 4; x.fillStyle = `rgb(${v + 6},${v},${v - 11})`; x.fillRect(i * 64 + (j % 2 ? 32 : 0) + 1.5, j * 64 + 1.5, 61, 61); if (j % 2 && i === 3) x.fillRect(-32 + 1.5, j * 64 + 1.5, 61, 61); } }, { repeat: [30, 30] });
    this.walkM = new THREE.MeshStandardMaterial({ map: paver, roughness: .9 }); this.roadM = new THREE.MeshStandardMaterial({ color: 0x565861, roughness: .9 });
    const plane = (w, d, m, x, y, z) => { const e = mesh(new THREE.PlaneGeometry(w, d), m, x, y, z, { cast: false }); e.rotation.x = -Math.PI / 2; g.add(e); return e; };
    plane(150, 150, this.walkM, 0, -.14, 0);
    plane(150, 5.2, this.roadM, 0, -.13, 10.6); plane(2.9, 40, this.roadM, 9.35, -.128, -12); // 앞길·옆길
    const curb = mat(0xb5aea2, .85); g.add(mesh(boxG(150, .1, .16), curb, 0, -.1, 7.95, { cast: false }), mesh(boxG(150, .1, .16), curb, 0, -.1, 13.25, { cast: false }), mesh(boxG(.14, .1, 11.5), curb, 7.85, -.1, -.6, { cast: false }), mesh(boxG(.14, .1, 11.5), curb, 10.85, -.1, -.6, { cast: false }));
    plane(2.9, 2.9, this.roadM, 9.35, -.127, 6.6);
    const line = mat(0xf2eee4, .7); for (let k = 0; k < 6; k++) plane(.32, 1.9, line, 8.1 + k * .5, -.12, 6.35); for (let k = -14; k < 15; k++) plane(1.6, .12, line, k * 3.4, -.12, 10.6); for (let k = 0; k < 8; k++) plane(.1, 1, line, 9.35, -.12, 3 - k * 2.1);
    // 가로등·나무·소품
    const pole = mat(0x3b3f48, .5, .5), bulb = this.em(0xffd9a0, 5, .1); this.streaks = [];
    for (const [x, z] of [[-9.2, 7.3], [-5.1, 7.3], [7.3, 7.35], [19, 7.3]]) { g.add(mesh(cyl(.05, .07, 3.7), pole, x, 1.7, z), mesh(boxG(.7, .06, .12), pole, x + .3, 3.55, z), mesh(rbox(.42, .07, .16, .03), bulb, x + .48, 3.49, z, { cast: false })); this.streak(x + .4, 9.6, 1.1, 4, '#ffcf8f'); }
    const trunk = mat(0x6e5440, .9), leafs = [mat(0x5f9a5a, .85), mat(0x7bb067, .85), mat(0x4d8652, .85)]; this.leaves = [];
    const tree = (x, z, k) => { const t = new THREE.Group(); t.position.set(x, -.12, z); t.scale.setScalar(k); t.add(mesh(cyl(.08, .12, 1.3), trunk, 0, .65, 0)); [[0, 1.8, 0, .72], [.4, 1.5, .15, .5], [-.42, 1.55, -.05, .52], [.08, 2.25, -.1, .5]].forEach((b, i) => { const m = mesh(sph(b[3], 14, 10), leafs[i % 3], b[0], b[1], b[2]); t.add(m); }); t.add(mesh(rbox(.9, .16, .9, .04), mat(0x8c8377, .9), 0, .02, 0)); g.add(t); this.leaves.push(t); };
    tree(-7.4, 7.1, 1); tree(-12.5, 7.1, 1.15); tree(11.6, 7.4, .85); tree(17.3, 7.1, 1.05); tree(-9, -1, 1.2); tree(-10.6, 3, 1); tree(-14, 14.6, 1.1); tree(16.5, 14.8, 1);
    g.add(mesh(rbox(.5, .75, .4, .06), mat(COL.greenD, .7), -7.9, .25, 5.4), mesh(rbox(.5, .75, .4, .06), mat(0x5f6b78, .7), -8.45, .25, 5.4));   // 분리수거함
    { const b = new THREE.Group(); b.add(mesh(rbox(1.7, .08, .42, .03), mat(COL.wood, .8), 0, .4, 0), mesh(boxG(.08, .4, .36), pole, -.65, .2, 0), mesh(boxG(.08, .4, .36), pole, .65, .2, 0)); b.position.set(-3.6, -.12, 5.35); g.add(b); }
    // 뒤편 건물
    const win = (seed, tone, lit) => { const paint = em => canvasTex(256, 512, (x, w, h) => { x.fillStyle = em ? '#000' : tone; x.fillRect(0, 0, w, h); let a = seed; for (let j = 0; j < 12; j++) for (let i = 0; i < 6; i++) { a = (a * 16807) % 2147483647; const on = a % 100 < lit; if (!em) { x.fillStyle = '#ffffff22'; x.fillRect(i * 42 + 6, j * 42 + 8, 32, 28); } x.fillStyle = em ? (on ? ['#ffd79a', '#ffe9c4', '#cfe2ff'][a % 3] : '#05060a') : '#5b6b7d'; x.fillRect(i * 42 + 8, j * 42 + 10, 28, 24); } }); const m = new THREE.MeshStandardMaterial({ map: paint(false), emissiveMap: paint(true), emissive: 0xffffff, emissiveIntensity: 0, roughness: .85 }); this.glow.push([m, .75, 0]); return m; };
    const tones = ['#cdbfae', '#b9b6b8', '#c9a892', '#a9b0ba', '#d6cdbd', '#b49c8c'], roof = mat(0x8d8a8c, .9);
    [[-14, -9, 7, 8, 6], [-6.5, -10.5, 6, 13, 6], [0, -11, 5.5, 9, 6], [6, -13, 5.5, 16, 6], [14.5, -9, 7, 10, 7], [22.5, -8, 7, 14, 7], [-22, -6, 8, 11, 8], [-15.5, 1, 6, 6, 6], [30, -4, 7, 9, 8], [23, 2, 5.5, 5, 6]].forEach((b, k) => { const m = win(97 + k * 991, tones[k % 6], 46), e = mesh(boxG(b[2], b[3], b[4]), [m, m, roof, roof, m, m], b[0], b[3] / 2 - .1, b[1], { recv: false }); g.add(e); g.add(mesh(boxG(1.4, .7, 1.2), roof, b[0] + 1, b[3] + .3, b[1])); });
  }
  buildWet() {   // 비 오는 날 길바닥에 거리가 비침. 한 프레임에 한 번만 그림
    const w = this.wetM = new Reflector(new THREE.PlaneGeometry(64, 13), { shader: WET, textureWidth: 960, textureHeight: 540, multisample: 0 }); w.rotation.x = -Math.PI / 2; w.position.set(3, -.095, 11.2); w.material.transparent = true; w.material.blending = THREE.AdditiveBlending; w.material.depthWrite = false; w.visible = false;
    const f = w.onBeforeRender; w.onBeforeRender = (...a) => { if (this.wetF === this.time) return; this.wetF = this.time; f.apply(w, a); }; this.s.add(w);
  }
  streak(x, z, w, h, c) {   // 젖은 길에 비친 불빛
    const t = this.stT || (this.stT = canvasTex(64, 256, (g, W, H) => { const r = g.createRadialGradient(32, 90, 2, 32, 110, 130); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.35, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.save(); g.translate(32, 0); g.scale(.24, 1); g.translate(-32, 0); g.fillStyle = r; g.fillRect(-200, 0, 500, H); g.restore(); }));
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, color: c, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, -.1, z); this.s.add(m); this.streaks.push(m);
  }
  signTex(text, bg, fg, sub) { return canvasTex(1024, 160, (x, w, h) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg; x.font = '700 104px Pretendard, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, h / 2 + 6); if (sub) { x.font = '700 44px Pretendard, sans-serif'; x.textAlign = 'right'; x.fillText(sub, w - 36, h / 2 + 4); x.textAlign = 'left'; x.fillText(sub, 36, h / 2 + 4); } }); }

  // ---------- 우리 가게 ----------
  buildStore() {
    const g = this.store = new THREE.Group(); this.s.add(g);
    const tile = canvasTex(512, 512, (x, w, h) => { for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const v = ((i + j) % 2 ? 212 : 199) + ((i * 5 + j * 3) % 4) * 2; x.fillStyle = `rgb(${v},${v - 12},${v - 32})`; x.fillRect(i * 128, j * 128, 128, 128); } x.strokeStyle = '#b3a48c'; x.lineWidth = 3; for (let k = 0; k <= 4; k++) { x.beginPath(); x.moveTo(k * 128, 0); x.lineTo(k * 128, h); x.moveTo(0, k * 128); x.lineTo(w, k * 128); x.stroke(); } }, { repeat: [W / 4, D / 4] });
    const floor = mesh(rbox(W + .3, .14, D + .3, .02), [mat(0xbdb3a3, .8), mat(0xbdb3a3, .8), new THREE.MeshStandardMaterial({ map: tile, roughness: .32 }), mat(0x999), mat(0xbdb3a3, .8), mat(0xbdb3a3, .8)], CX, -.07, CZ, { cast: false }); g.add(floor); this.floor = floor;
    { const f = floor.geometry; if (f.groups.length === 0) floor.material = floor.material[2]; }
    const top = mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: tile, roughness: .3 }), CX, .004, CZ, { cast: false }); top.rotation.x = -Math.PI / 2; g.add(top);
    const wall = mat(COL.wall, .9), trim = mat(COL.dark, .5), H = 2.75;
    g.add(mesh(boxG(W + .3, H, .16), wall, CX, H / 2, Z0 - .08)); g.add(mesh(boxG(W + .32, .12, .2), mat(COL.green, .6), CX, H + .02, Z0 - .07));
    g.add(mesh(boxG(.16, .8, D + .2), wall, X0 - .08, .4, CZ), mesh(boxG(.2, .07, D + .3), trim, X0 - .08, .83, CZ));
    // 오른쪽 유리벽(길 건너가 보임), 앞쪽 낮은 턱
    const glass = this.glass = new THREE.MeshStandardMaterial({ color: 0xcfe6ee, roughness: .06, metalness: .1, transparent: true, opacity: .16, depthWrite: false });
    g.add(mesh(boxG(.14, .35, D + .2), trim, 7.08, .17, CZ)); for (let k = 0; k < 4; k++) g.add(mesh(boxG(.08, H, .08), trim, 7.08, H / 2, Z0 + k * D / 3)); g.add(mesh(boxG(.1, .08, D + .2), trim, 7.08, H, CZ)); const gw = mesh(boxG(.03, H - .4, D), glass, 7.08, H / 2 + .2, CZ, { cast: false, recv: false }); g.add(gw);
    g.add(mesh(boxG(DX - .9 - X0, .28, .14), trim, (X0 + DX - .9) / 2, .14, 4.58), mesh(boxG(X1 - DX - .9, .28, .14), trim, (DX + .9 + X1) / 2, .14, 4.58));
    const matTex = canvasTex(256, 128, (x, w, h) => { x.fillStyle = '#23553a'; x.fillRect(0, 0, w, h); x.strokeStyle = '#3f8a5f'; x.lineWidth = 6; x.strokeRect(10, 10, w - 20, h - 20); x.fillStyle = '#e9f3ea'; x.font = '700 40px Pretendard'; x.textAlign = 'center'; x.fillText('어서 오세요', w / 2, 78); });
    const dm = mesh(new THREE.PlaneGeometry(1.7, .8), new THREE.MeshStandardMaterial({ map: matTex, roughness: .95 }), DX, .012, 3.85, { cast: false }); dm.rotation.x = -Math.PI / 2; g.add(dm);
    // 자동문
    this.doors = [-1, 1].map(k => { const d = new THREE.Group(); d.add(mesh(boxG(.84, 2.1, .04), glass, 0, 1.05, 0, { cast: false, recv: false }), mesh(boxG(.86, .06, .06), trim, 0, .03, 0), mesh(boxG(.05, 2.1, .06), trim, -k * .4, 1.05, 0), mesh(boxG(.05, 2.1, .06), trim, k * .4, 1.05, 0), mesh(boxG(.86, .06, .06), trim, 0, 2.1, 0)); d.position.set(DX + k * .43, 0, 4.58); d.userData.k = k; g.add(d); return d; }); this.doorO = 0;
    // 창고 칸막이·선반
    const half = mat(0xd8cfc0, .9), B = L.back, bz = B.z1 - Z0, fw = B.doorX[0] - B.x0; g.add(...[[Z0, B.doorZ[0]], [B.doorZ[1], B.z1]].flatMap(q => [mesh(boxG(.12, .95, q[1] - q[0]), half, B.x1, .47, (q[0] + q[1]) / 2), mesh(boxG(.16, .06, q[1] - q[0] + .06), trim, B.x1, .97, (q[0] + q[1]) / 2)]), mesh(boxG(fw, .95, .12), half, B.x0 + fw / 2, .47, B.z1), mesh(boxG(fw, .06, .16), trim, B.x0 + fw / 2, .97, B.z1));
    const bf = mesh(new THREE.PlaneGeometry(B.x1 - B.x0, bz), mat(0xc4bdb0, .8), (B.x0 + B.x1) / 2, .008, Z0 + bz / 2, { cast: false }); bf.rotation.x = -Math.PI / 2; g.add(bf);
    const st = mat(COL.steel, .4, .6), bx = (B.x0 + B.x1) / 2, sz = Z0 + .36; for (const y of [.32, 1.0, 1.68]) g.add(mesh(boxG(1.3, .05, .56), st, bx, y, sz)); for (const x of [-.62, .62]) for (const z of [-.28, .28]) g.add(mesh(boxG(.05, 2, .05), st, bx + x, 1, sz + z));
    const amb = P.filter(p => !p.cold); this.backBox = P.map(p => { const i = Math.max(0, amb.indexOf(p)), b = boxMesh(p.id, .92); b.position.set(bx - .3 + (i % 2) * .6, [.345, 1.025, 1.705][Math.floor(i / 2)], sz + .04); b.visible = false; b.userData.s = 0; g.add(b); return b; });
    // 계산대
    // ㄱ자 계산대: 상판은 손님 쪽과 안쪽 두 면. 왼쪽 벽과 앞창이 나머지를 막아 안이 트여 보임. 직원은 벽 쪽 끝 쪽문으로만 드나듦
    const C = L.counter, T = C.t, white = mat(0xf5efe4, .6), top2 = mat(COL.wood, .55), ctr = new THREE.Group(); g.add(ctr);
    const desk = (x0, z0, x1, z1, y = .84, m = white) => ctr.add(mesh(rbox(x1 - x0, y, z1 - z0, .03), m, (x0 + x1) / 2, y / 2, (z0 + z1) / 2), mesh(rbox(x1 - x0 + .05, .06, z1 - z0 + .05, .02), top2, (x0 + x1) / 2, y + .02, (z0 + z1) / 2));
    desk(C.x1 - T, C.z0, C.x1, C.z1); desk(C.gate[1], C.z0, C.x1 - T, C.z0 + T);
    const gm = mat(COL.green, .5), cd = C.z1 - C.z0; ctr.add(mesh(boxG(.02, .1, cd - .1), gm, C.x1 + .01, .6, C.z0 + cd / 2, { cast: false }), mesh(boxG(C.x1 - C.gate[1] - .05, .1, .02), gm, (C.x1 + C.gate[1]) / 2, .6, C.z0 - .01, { cast: false }));
    { const w = C.gate[1] - C.gate[0], q = this.gate = new THREE.Group(); q.position.set(C.gate[0], 0, C.z0 + T / 2); q.add(mesh(rbox(w, .84, T - .06, .03), white, w / 2, .42, 0), mesh(rbox(w + .02, .06, T + .05, .02), top2, w / 2, .86, 0), mesh(boxG(w - .06, .1, .02), gm, w / 2, .6, -T / 2 + .02, { cast: false })); ctr.add(q); this.gateO = 0; }   // 쪽문: 직원이 지날 때만 열림
    const scr = this.em(0x9fe3bd, 1.6, .7); for (const z of [C.staff.z]) { const p = new THREE.Group(); p.position.set(C.x1 - .27, .86, z); p.rotation.y = -Math.PI / 2; p.add(mesh(rbox(.34, .26, .04, .02), trim, 0, .3, -.06, { rx: -.2 }), mesh(boxG(.29, .2, .01), scr, 0, .3, -.034, { rx: -.2, cast: false }), mesh(cyl(.03, .05, .16), trim, 0, .1, -.05), mesh(rbox(.38, .08, .32, .02), mat(0x4a4d55, .5), 0, .05, 0)); ctr.add(p); }
    { const h = new THREE.Group(); h.position.set(C.x1 - .22, .88, C.z1 - .27); h.rotation.y = Math.PI / 2; h.scale.setScalar(.75); h.add(mesh(rbox(.56, .46, .4, .04), mat(0x3a3d45, .4), 0, .23, 0), mesh(boxG(.46, .32, .01), this.em(0xffc27a, 2.2, 1.1), 0, .24, .202, { cast: false })); for (let k = 0; k < 6; k++) h.add(mesh(sph(.055, 10, 8), mat(0xfff4e0, .7), -.14 + (k % 3) * .14, .13 + Math.floor(k / 3) * .15, .21, { cast: false })); ctr.add(h); }   // 호빵 온장고
    [0xe3c9a6, 0xd98f7a, 0xf0d27a].forEach((c, k) => ctr.add(mesh(rbox(.24, .16 + (k % 2) * .06, .24, .02), mat(c, .6), C.gate[1] + .2 + k * .32, .96 + (k % 2) * .03, C.z0 + .2)));   // 껌·사탕 통
    // 투자로 생기는 것: 알바, 셀프 계산대, CCTV
    this.alba = person({ ...customerLook(9), apron: true, cap: true, style: 1 }); this.alba.position.set(C.staff.x, 0, C.staff.z); this.alba.rotation.y = Math.PI / 2; this.alba.visible = false; this.s.add(this.alba);
    { const K = L.kiosk, k = this.kiosk = new THREE.Group(); k.position.set(K.x, 0, K.z); k.rotation.y = Math.PI / 2; k.add(mesh(rbox(.38, .95, .36, .04), white, 0, .47, 0), mesh(rbox(.36, .5, .06, .03), trim, 0, 1.22, 0, { rx: -.2 }), mesh(boxG(.3, .4, .01), scr, 0, 1.22, .036, { rx: -.2, cast: false }), mesh(boxG(.3, .08, .02), gm, 0, .7, .185, { cast: false })); k.visible = false; g.add(k); }
    { const v = this.cctv = new THREE.Group(); v.position.set(X1 - .5, 2.55, Z0 + .3); v.add(mesh(cyl(.04, .04, .22), trim, 0, .12, 0), mesh(sph(.15), mat(0x2b2a30, .2), 0, -.05, 0), mesh(sph(.03, 8, 6), this.em(0xff5a4a, 3, 1.4), -.1, -.1, .1, { cast: false })); v.visible = false; g.add(v); }
    // 천장등(발광 띠)과 지붕·간판: 시작할 때 위로 들려 올라감
    const roof = this.roof = new THREE.Group(); this.s.add(roof); const rm = mat(0x8f8b88, .9), face = mat(0xefe8db, .8);
    roof.add(mesh(boxG(W + .6, .25, D + .6), rm, CX, 3.05, CZ), mesh(boxG(W + .7, .5, .14), rm, CX, 3.35, Z0 - .25), mesh(boxG(.14, .5, D + .6), rm, X0 - .28, 3.35, CZ), mesh(rbox(1.5, .8, 1, .05), st, CX - 2.5, 3.6, -1), mesh(rbox(1.1, .7, .9, .05), st, CX + 2, 3.55, -1.4), mesh(cyl(.35, .35, .05), trim, CX - 2.5, 4.02, -1));
    this.signT = this.signTex('모퉁이 편의점', '#1f8a52', '#ffffff'); const sm = this.em(0xffffff, .85, .3, this.signT); this.signM = sm;
    const band = this.em(0x1f8a52, .85, .3); roof.add(mesh(boxG(W + .7, .95, .2), band, CX, 3.25, 4.78), mesh(new THREE.PlaneGeometry(8.2, .86), sm, CX, 3.25, 4.89, { cast: false }), mesh(boxG(W + .7, .06, .26), this.em(0x9ff0c0, 3, .3), CX, 2.76, 4.78, { cast: false }));
    const side = mesh(new THREE.PlaneGeometry(7, .95), sm, 7.4, 3.25, CZ, { cast: false }); side.rotation.y = Math.PI / 2; roof.add(mesh(boxG(.2, .95, D + .6), band, 7.29, 3.25, CZ), side);
    for (const x of [.1, 2.8, 5.5]) for (const z of [-1.4, 2.2]) roof.add(mesh(boxG(2.4, .04, .3), this.em(0xfff3dc, 3.2, 1.2), x, 2.9, z, { cast: false }));
    const lw = DX - .9 - X0, rw = X1 - DX - .9; for (const x of [X0, X0 + lw / 2, DX - .9, DX + .9, X1]) roof.add(mesh(boxG(.09, 2.75, .1), trim, x, 1.38, 4.62)); roof.add(mesh(boxG(lw, 2.4, .03), glass, X0 + lw / 2, 1.45, 4.62, { cast: false, recv: false }), mesh(boxG(rw, 2.4, .03), glass, X1 - rw / 2, 1.45, 4.62, { cast: false, recv: false })); roof.add(mesh(boxG(.16, 2, D + .2), wall, X0 - .08, 1.8, CZ));
    // 새 간판(투자): 옆으로 돌출된 네온
    const neon = this.neon = new THREE.Group(); const nm = this.em(0xffffff, 2.2, 1.1, canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#12502f'; x.fillRect(0, 0, w, h); x.strokeStyle = '#9ff0c0'; x.lineWidth = 12; x.strokeRect(14, 14, w - 28, h - 28); x.fillStyle = '#fff'; x.font = '700 92px Pretendard'; x.textAlign = 'center'; x.fillText('24', w / 2, 116); x.font = '700 60px Pretendard'; x.fillText('모퉁이', w / 2, 200); }));
    neon.add(mesh(cyl(.06, .06, 3.2), trim, 0, 1.5, 0), mesh(rbox(1.3, 1.3, .22, .08), nm, 0, 3.1, 0)); neon.position.set(6.4, -.1, 5.5); neon.visible = false; g.add(neon); this.streak(6.4, 6.6, 2, 2.6, '#8ff0b8');
    // 커피·전자레인지대, 바깥 파라솔: 장식
    const wd = mat(COL.wood, .55), gr = mat(COL.green, .6);
    { const M = L.micro, k = new THREE.Group(); k.position.set(M.x, 0, M.z); k.rotation.y = Math.PI / 2; k.add(mesh(rbox(M.d, .86, M.w, .03), mat(0xe6e0d4, .5), 0, .43, 0), mesh(rbox(M.d + .04, .05, M.w + .04, .02), wd, 0, .88, 0));
      const grp = (...m) => { const q = new THREE.Group(); q.position.copy(k.position); q.rotation.y = k.rotation.y; q.add(...m); g.add(q); return q; }, wh = mat(0xf4f1ea, .4), warm = this.em(0xffc46b, 1.6, 1);
      this.wave = grp(mesh(rbox(.52, .32, .4, .03), trim, .24, 1.07, 0), mesh(boxG(.3, .2, .01), this.em(0xffd9a0, .9, .5), .18, 1.07, .205, { cast: false }));   // 전자레인지
      this.pot = grp(mesh(rbox(.34, .3, .4, .03), mat(0x4a4d55, .4), -.3, 1.06, 0));   // 온수통
      // 원두커피 기계: 큰 본체, 화면, 추출구, 컵, 원두통
      this.cof = grp(mesh(rbox(.46, .62, .44, .04), mat(0x2b2f36, .35), -.29, 1.22, 0), mesh(boxG(.3, .16, .01), this.em(0x9ff0c0, 1.3, .8), -.29, 1.4, .226, { cast: false }), mesh(rbox(.2, .07, .14, .02), wh, -.29, 1.2, .24), mesh(cyl(.055, .042, .12, 14), wh, -.29, 1.02, .25), mesh(cyl(.13, .1, .2, 16), mat(0x6b4326, .5), -.29, 1.62, -.04));
      // 치킨 진열기: 따뜻한 불빛의 유리 상자
      this.fryer = grp(mesh(rbox(.54, .1, .46, .02), mat(0xc9cdd2, .3), .26, .95, 0), mesh(rbox(.54, .08, .14, .02), mat(0xb8442f, .45), .26, 1.45, -.16), mesh(boxG(.44, .02, .1), warm, .26, 1.4, -.15, { cast: false }), mesh(boxG(.5, .42, .02), mat(0xc9cdd2, .4), .26, 1.2, -.21), ...[-.24, .24].map(x => mesh(boxG(.02, .42, .02), trim, .26 + x, 1.2, .21)));
      const ck = mat(0xc9772c, .7); this.hotP = Array.from({ length: 6 }, (_, n) => { const q = grp(mesh(sph(.075, 10, 8), ck, .1 + (n % 3) * .16, 1.06, n < 3 ? .1 : -.08), mesh(sph(.055, 10, 8), ck, .15 + (n % 3) * .16, 1.09, n < 3 ? .06 : -.12)); q.visible = false; return q; }); [this.wave, this.pot, this.cof, this.fryer, ...this.hotP].forEach(q => q.children.forEach(c => { c.position.x = -c.position.x; }));   // 치킨이 앞, 커피가 뒤(커피 기계가 커서 가림)
      g.add(k); }
    for (const [x, z] of [[-3.5, 3.5], [-3.9, .4]]) { const q = new THREE.Group(), pl = mat(0xf3efe6, .5); q.position.set(x, -.12, z); q.add(mesh(cyl(.5, .5, .05, 24), pl, 0, .72, 0), mesh(cyl(.03, .03, 2.1, 8), trim, 0, 1.05, 0), mesh(cyl(.24, .28, .06, 20), trim, 0, .03, 0), mesh(new THREE.ConeGeometry(1.05, .4, 8), mat(0xe9dfca, .8), 0, 2.2, 0)); for (const a of [.4, 2.5, 4.6]) { const c = new THREE.Group(); c.add(mesh(rbox(.42, .05, .42, .02), pl, 0, .42, 0), mesh(rbox(.42, .46, .05, .02), pl, 0, .68, .2)); for (const u of [-.17, .17]) for (const v of [-.17, .17]) c.add(mesh(cyl(.02, .02, .42, 6), pl, u, .21, v)); c.position.set(Math.sin(a) * .85, 0, Math.cos(a) * .85); c.rotation.y = a; q.add(c); } g.add(q); }
    // 벽 포스터: 행사 느낌만, 글은 가게 안내
    const poster = (t1, t2, bg) => new THREE.MeshStandardMaterial({ roughness: .7, map: canvasTex(256, 340, (x, w, h) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = '#fffaf0'; x.font = '700 50px Pretendard'; x.textAlign = 'center'; x.fillText(t1, w / 2, 160); x.font = '700 30px Pretendard'; x.fillText(t2, w / 2, 215); }) });
    const po = mesh(new THREE.PlaneGeometry(.75, 1), poster('오늘 만든', '삼각김밥', '#3f6d54'), -.3, 2.2, Z0 + .01, { cast: false }); po.position.y = 2.3; g.add(po);
    this.streak(CX, 9, 8, 5, '#8ff0b8');
  }
  buildFixtures() {
    const g = this.fix = new THREE.Group(); this.store.add(g); this.bay = {}; this.hitM = [];
    const white = mat(0xe6e0d4, .5), dark = mat(0x3a3f49, .5), metal = mat(COL.steel, .35, .6), cold = this.em(0xd9f1ff, 1.5, .9), warm = this.em(0xfff0d0, 1.4, .8), inner = mat(0x59707f, .6), shelfM = mat(0xb98d5e, .7);
    for (const p of P) {
      const b = L.bays[p.id], f = fixOf(b), GH = b.low ? 1.08 : 1.5, e = new THREE.Group(); e.position.set(b.x, 0, b.z); e.rotation.y = b.th; g.add(e);
      const { w, d } = b;
      if (b.kind === 'cooler') {
        e.add(mesh(boxG(w, 2.05, .08), inner, 0, 1.03, -d / 2 + .04), mesh(boxG(.05, 2.05, d - .1), dark, -w / 2 + .02, 1.03, 0), mesh(boxG(.05, 2.05, d - .1), dark, w / 2 - .02, 1.03, 0), mesh(rbox(w, .3, d - .06, .03), dark, 0, 2.18, 0), mesh(boxG(w - .1, .06, .02), cold, 0, 2.1, d / 2 - .05, { cast: false }), mesh(boxG(w, .2, d - .1), dark, 0, .1, 0));
        for (const r of f.rows) { e.add(mesh(boxG(w - .1, .03, .3), metal, 0, r[0] - .02, r[1])); }
        const dr = mesh(boxG(w - .06, 1.86, .025), this.glass, 0, 1.12, d / 2 - .02, { cast: false, recv: false }); e.add(dr, mesh(boxG(.03, .5, .05), metal, w / 2 - .14, 1.15, d / 2 + .02), mesh(boxG(w, .05, .04), dark, 0, .2, d / 2 - .02), mesh(boxG(.03, 1.9, .04), dark, -w / 2 + .02, 1.12, d / 2 - .02), mesh(boxG(.03, 1.9, .04), dark, w / 2 - .02, 1.12, d / 2 - .02));
      } else if (b.kind === 'open') {
        e.add(mesh(boxG(w - .02, 2.05, .08), inner, 0, 1.03, -d / 2 + .04), mesh(rbox(w - .01, .22, .46, .03), white, 0, 2.1, -.22), mesh(boxG(w - .2, .04, .04), warm, 0, 1.98, -.02, { cast: false }), mesh(rbox(w - .02, .3, d, .04), white, 0, .15, 0), mesh(boxG(w - .02, .05, .03), mat(COL.green, .5), 0, .24, d / 2 + .01, { cast: false }));
        for (const x of p.id === 'milk' ? [-1] : p.id === 'bento' ? [1] : []) e.add(mesh(boxG(.04, 1.75, .6), this.glass, x * (w / 2 - .03), 1.1, -.16, { cast: false, recv: false }), mesh(boxG(.05, 1.8, .05), white, x * (w / 2 - .03), 1.1, .14)); for (const r of f.rows) e.add(mesh(boxG(w - .1, .03, .36), metal, 0, r[0] - .02, r[1]), mesh(boxG(w - .1, .07, .015), white, 0, r[0] - .015, r[1] + .185, { cast: false }));
      } else if (b.kind === 'gondola') {
        e.add(mesh(rbox(w, .18, d, .03), dark, 0, .09, 0), mesh(boxG(w, GH, .06), shelfM, 0, GH / 2, -.36), mesh(boxG(w, .05, .12), mat(COL.green, .6), 0, GH, -.36)); for (const x of [-1, 1]) e.add(mesh(boxG(.04, GH - .05, .1), white, x * (w / 2 - .02), GH / 2, -.33)); for (const r of f.rows) e.add(mesh(boxG(w - .04, .035, .34), shelfM, 0, r[0] - .02, r[1] - .02), mesh(boxG(w - .04, .07, .015), white, 0, r[0] - .02, r[1] + .155, { cast: false }));
      } else if (b.kind === 'chest') {
        e.add(mesh(rbox(w, .48, d, .08), white, 0, .26, 0)); for (const x of [-1, 1]) e.add(mesh(rbox(.08, .46, d, .03), white, x * (w / 2 - .04), .62, 0)); for (const z of [-1, 1]) e.add(mesh(rbox(w, .46, .08, .03), white, 0, .62, z * (d / 2 - .04))); e.add(mesh(boxG(w - .1, .02, d - .1), this.em(0xc9ecff, 1.0, .5), 0, .63, 0, { cast: false }), mesh(boxG(w - .3, .08, .015), mat(0x7cc3e6, .5), 0, .6, d / 2 + .01, { cast: false }));
        e.add(mesh(boxG(w * .5, .015, d - .06), this.glass, -w * .24, .87, 0, { cast: false, recv: false }));
      } else { e.add(mesh(rbox(w, .1, d, .03), dark, 0, .05, 0)); for (const x of [-1, 1]) for (const z of [-1, 1]) e.add(mesh(cyl(.02, .02, .55, 8), metal, x * (w / 2 - .05), .3, z * (d / 2 - .05))); for (const y of [.32, .55]) for (const z of [-1, 1]) e.add(mesh(boxG(w - .08, .02, .02), metal, 0, y, z * (d / 2 - .05))); for (const y of [.32, .55]) for (const x of [-1, 1]) e.add(mesh(boxG(.02, .02, d - .08), metal, x * (w / 2 - .05), y, 0)); }
      const k = sku(p.id), im = new THREE.InstancedMesh(k.geo, k.mat, CAP * perPack(p.id)); im.castShadow = this.q !== 'low'; im.receiveShadow = true; im.frustumCulled = false; g.add(im);
      const ring = new THREE.Mesh(new THREE.PlaneGeometry(w - .1, .5), new THREE.MeshBasicMaterial({ color: COL.red, transparent: true, opacity: 0, depthWrite: false })); ring.rotation.set(-Math.PI / 2, 0, b.th); ring.position.set(...turn(b, 0, .02, d / 2 + .34)); g.add(ring);
      const h = mesh(boxG(w - .02, b.kind === 'chest' ? 1 : b.kind === 'stand' ? 1.1 : b.kind === 'gondola' ? GH : 2.2, d + (b.kind === 'chest' || b.kind === 'stand' ? .3 : 0)), new THREE.MeshBasicMaterial({ visible: false }), 0, 0, 0, { cast: false, recv: false }); h.position.set(...turn(b, 0, b.kind === 'chest' ? .5 : b.kind === 'stand' ? .55 : b.kind === 'gondola' ? GH / 2 : 1.1, b.kind === 'chest' || b.kind === 'stand' ? .15 : 0)); h.rotation.y = b.th; h.userData.bay = p.i; g.add(h); this.hitM.push(h);
      this.bay[p.id] = { im, n: -1, sc: new Float32Array(CAP), ring, tag: null, top: b.kind === 'chest' ? 1.15 : b.kind === 'stand' ? 1.25 : b.kind === 'gondola' ? GH + .25 : 2.45 };
      // 할인 스티커
      const st = mesh(new THREE.CircleGeometry(.2, 24), new THREE.MeshBasicMaterial({ map: this.dT || (this.dT = canvasTex(128, 128, (x) => { x.fillStyle = '#f6c445'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#2b2a30'; x.font = '700 46px Pretendard'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('30%', 64, 68); })) }), 0, 0, 0, { cast: false }); st.position.set(...turn(b, w / 2 - .25, 1.95, .3)); st.rotation.y = b.th; st.visible = false; g.add(st); this.bay[p.id].disc = st;
      const e1 = mesh(rbox(.62, .3, .03, .04), new THREE.MeshBasicMaterial({ map: this.eT || (this.eT = canvasTex(256, 128, (x) => { x.fillStyle = '#f6c445'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#2b2a30'; x.font = '700 84px Pretendard'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('1+1', 128, 70); })) }), 0, 0, 0, { cast: false }); e1.geometry = new THREE.PlaneGeometry(.66, .33); e1.position.set(...turn(b, 0, b.low ? 1.3 : b.kind === 'gondola' ? 1.6 : 2.0, b.kind === 'gondola' ? 0 : .5)); e1.rotation.y = b.th; e1.visible = false; g.add(e1); this.bay[p.id].ev = e1;   // 1+1 팻말
    }
    { const M = L.micro, fh = mesh(boxG(M.w, 1.5, M.d), new THREE.MeshBasicMaterial({ visible: false }), M.x, .75, M.z, { cast: false, recv: false }); fh.userData.fry = true; g.add(fh); this.hitM.push(fh); }
    const ch = mesh(boxG(L.counter.x1 - L.counter.x0, 1.1, L.counter.z1 - L.counter.z0), new THREE.MeshBasicMaterial({ visible: false }), (L.counter.x0 + L.counter.x1) / 2, .55, (L.counter.z0 + L.counter.z1) / 2, { cast: false, recv: false }); ch.userData.counter = true; g.add(ch); this.hitM.push(ch);
    this.cart = new THREE.Group(); this.cart.add(mesh(rbox(.62, .06, .42, .02), mat(COL.green, .5), 0, .22, 0), mesh(boxG(.04, .75, .04), metal, -.28, .55, -.2), mesh(boxG(.04, .75, .04), metal, .28, .55, -.2), mesh(boxG(.6, .04, .04), metal, 0, .92, -.2)); for (const x of [-.25, .25]) for (const z of [-.15, .15]) this.cart.add(mesh(sph(.06, 10, 8), dark, x, .08, z)); this.cart.visible = false; this.s.add(this.cart);
  }

  // ---------- 길 건너 AI 가게 ----------
  buildRival() {
    const g = this.rival = new THREE.Group(); g.position.set(14.6, 0, 0); this.s.add(g); const face = mat(0xe4e2e0, .7), o = this.em(0xd96a24, .85, .3), trim = mat(COL.dark, .5), lit = this.em(0xffd9b0, .5, .2);
    g.add(mesh(boxG(6.6, .1, 8.6), face, 0, -.06, -.2), mesh(boxG(6.6, 3.4, .16), face, 0, 1.7, -4.4), mesh(boxG(.16, 3.4, 8.6), face, 3.3, 1.7, -.1), mesh(boxG(6.8, .3, 8.8), mat(0x77767a, .9), 0, 3.5, -.1));
    g.add(mesh(boxG(6.9, .9, .2), o, 0, 3.15, 4.2), mesh(boxG(.2, .9, 8.8), o, -3.35, 3.15, -.1)); const sm = this.em(0xffffff, .85, .3, this.signTex('AUTO 24', '#d96a24', '#ffffff', 'AI'));
    g.add(mesh(new THREE.PlaneGeometry(5.6, .88), sm, 0, 3.15, 4.31, { cast: false })); const sd = mesh(new THREE.PlaneGeometry(5.6, .88), sm, -3.46, 3.15, .5, { cast: false }); sd.rotation.y = -Math.PI / 2; g.add(sd);
    const gl = new THREE.MeshStandardMaterial({ color: 0xffe9d0, roughness: .08, transparent: true, opacity: .22, depthWrite: false }); g.add(mesh(boxG(6.4, 2.6, .04), gl, 0, 1.4, 4.1, { cast: false }), mesh(boxG(.04, 2.6, 8.2), gl, -3.28, 1.4, 0, { cast: false })); for (const x of [-3.25, -2.4, -1.2, 1, 3.25]) g.add(mesh(boxG(.08, 2.7, .1), trim, x, 1.35, 4.12)); for (const z of [-4, -1.4, 1.4]) g.add(mesh(boxG(.1, 2.7, .08), trim, -3.29, 1.35, z));
    g.add(mesh(boxG(6.2, .02, 8), mat(0xe9e4dc, .4), 0, .01, 0), mesh(boxG(5.8, 1.9, .5), lit, 0, .95, -3.9, { cast: false }));
    for (const z of [-1.9, .2]) { g.add(mesh(boxG(3.6, 1.1, .5), face, .6, .55, z)); for (let k = 0; k < 14; k++) { const b = mesh(boxG(.17, .2, .16), mat([0xd9a066, 0x8fa9c4, 0xe6d3a8, 0xa8bd94][k % 4], .6), -.95 + (k % 7) * .5, k < 7 ? 1.2 : .75, z + .28, { cast: false }); g.add(b); (this.rBox || (this.rBox = [])).push(b); } }
    this.guest = []; this.botMood = 0; this.botT = 0;
    this.bot = robot(); this.bot.position.set(-2, 0, 2.6); this.bot.scale.setScalar(1.15); g.add(this.bot); g.add(mesh(rbox(1.6, .85, .5, .05), face, -1.7, .42, 3.3)); this.streak(14.6, 9, 7, 5, '#ffa868');
  }
  // AI 가게 손님: 들어가서 계산대 앞에 섰다가 나옴. 물건이 없으면 로봇이 고개를 숙임
  rivalVisit(e) {
    if (this.guest.length < (this.q === 'low' ? 1 : 2)) { const g = person(customerLook(e.look)); g.position.set(21, -.12, 6.6); this.addUmb(g, e.look); this.s.add(g); this.guest.push({ g, miss: e.miss != null, k: 0, wait: 0, path: [[14.5, 6.4], [14.5, 3.75], [13, 3.75], null, [14.5, 3.75], [14.5, 6.4], e.miss != null ? [9, 6.4] : [21, 6.6]] }); }
    else { this.botMood = e.miss != null ? -1 : 1; this.botT = 1.2; }
  }
  tickRival(dt, s) {
    for (const v of this.guest) {
      const p = v.g.position, q = v.path[v.k]; let mv = false;
      if (q === null) { if (!v.wait) { this.botMood = v.miss ? -1 : 1; this.botT = 1.4; } v.g.rotation.y = lerp(v.g.rotation.y, Math.PI, Math.min(1, dt * 8)); if ((v.wait += dt) > 1.5) v.k++; }
      else if (q) { const dx = q[0] - p.x, dz = q[1] - p.z, d = Math.hypot(dx, dz); if (d < .1) v.k++; else { mv = true; const m = Math.min(d, 3.2 * dt); p.x += dx / d * m; p.z += dz / d * m; const t = Math.atan2(dx, dz) - v.g.rotation.y; v.g.rotation.y += Math.atan2(Math.sin(t), Math.cos(t)) * Math.min(1, dt * 10); } }
      p.y = p.z > 4.4 ? -.12 : 0; const u = v.g.userData.umb; u.visible = this.w === 'rain' && p.z > 4.6; animate(v.g, dt, { moving: mv, pose: v.k > 3 && !v.miss ? 'carry' : v.k > 3 ? 'sad' : 'idle' }); if (u.visible) v.g.userData.aR.rotation.x = -2.2;
    }
    this.guest = this.guest.filter(v => { if (v.k < v.path.length) return true; drop(v.g); return false; });
    if (s && this.mode === 'play') { const n = s.rivalInv.reduce((a, v) => a + v.lots.length, 0); if (n > (this.rMax || 0) || s.phase === 'prep') this.rMax = Math.max(1, n); this.rIm.count = Math.ceil(n / this.rMax * this.rBox.length); } else this.rIm.count = this.rBox.length;
    this.botT -= dt; const on = this.botT > 0, b = this.bot; b.rotation.x = lerp(b.rotation.x, on && this.botMood < 0 ? .38 : 0, Math.min(1, dt * 8)); b.rotation.y = on ? lerp(b.rotation.y, 0, Math.min(1, dt * 8)) : Math.sin(this.time * .5) * .5; b.position.y = on && this.botMood > 0 ? Math.abs(Math.sin(this.time * 9)) * .14 : Math.abs(Math.sin(this.time * 2)) * .03;
  }
  // ---------- 차 ----------
  car(color, van) {
    const g = new THREE.Group(), b = mat(color, .35, .15), k = mat(0x2a2d35, .2), wh = mat(0x24252a, .8);
    if (van) { g.add(mesh(rbox(1.3, 1.35, 1.45, .12), b, 1.75, .85, 0), mesh(rbox(2.9, 1.9, 1.6, .06), mat(0xf6f3ec, .5), -.35, 1.2, 0), mesh(boxG(2.92, .22, 1.62), mat(COL.green, .5), -.35, .6, 0), mesh(boxG(.05, .55, 1.2), k, 2.4, 1.15, 0)); const t = canvasTex(256, 128, x => { x.fillStyle = '#f6f3ec'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#1c7a48'; x.font = '700 60px Pretendard'; x.textAlign = 'center'; x.fillText('새벽배송', 128, 84); }); const pl = m => mesh(new THREE.PlaneGeometry(1.6, .8), new THREE.MeshStandardMaterial({ map: t }), -.35, 1.45, m, { cast: false }); const f = pl(.812), n = pl(-.812); n.rotation.y = Math.PI; g.add(f, n); }
    else g.add(mesh(rbox(2.5, .5, 1.15, .16, 3), b, 0, .48, 0), mesh(rbox(1.35, .46, 1.02, .16, 3), k, -.1, .88, 0), mesh(rbox(1.2, .08, .94, .04), b, -.1, 1.1, 0));
    const xs = van ? [-1.2, 1.6] : [-.8, .8]; for (const x of xs) for (const z of [-1, 1]) g.add(mesh(cyl(.26, .26, .2, 16), wh, x, .24, z * (van ? .72 : .5), { rx: Math.PI / 2 }));
    const hl = this.em(0xfff0cc, 6, .4), tl = this.em(0xff5a4a, 3, .4), fx = van ? 2.42 : 1.25, bx = van ? -1.82 : -1.25; for (const z of [-1, 1]) g.add(mesh(sph(.08, 8, 6), hl, fx, .52, z * .4, { cast: false }), mesh(boxG(.04, .1, .18), tl, bx, .55, z * .4, { cast: false })); return g;
  }
  buildVehicles() {
    this.cars = [0x8fa6bd, 0xe6ddcc, 0x5c6673, 0xb9a88f].map((c, k) => { const m = this.car(c), dir = k % 2 ? -1 : 1; m.rotation.y = dir > 0 ? 0 : Math.PI; m.position.set(-40 + k * 23, -.12, dir > 0 ? 11.8 : 9.5); this.s.add(m); return { m, dir, v: 5.5 + k * .7 }; });
    this.truck = this.car(COL.green, true); this.truck.position.set(-40, -.12, 8.75); this.s.add(this.truck); this.tk = null;
  }
  deliver(list) { this.backBox.forEach(b => { b.userData.at = 1e9; }); this.tk = { t: 0, list, n: 0 }; }

  // ---------- 날씨 ----------
  buildWeather() {
    const n = this.q === 'low' ? 500 : 1300, a = new Float32Array(n * 6), g = new THREE.BufferGeometry(); this.drops = Array.from({ length: n }, () => { let x, z; do { x = -18 + Math.random() * 40; z = -12 + Math.random() * 27; } while (x > X0 - .6 && x < X1 + .6 && z > Z0 - .5 && z < Z1 + .4 || x > 11 && z < 4.4 && x < 18.2); return [x, Math.random() * 12, z]; });
    g.setAttribute('position', new THREE.BufferAttribute(a, 3)); this.rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xcfe0f2, transparent: true, opacity: .42, depthWrite: false })); this.rain.frustumCulled = false; this.rain.visible = false; this.s.add(this.rain);
    const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const dot = canvasTex(32, 32, x => { const r = x.createRadialGradient(16, 16, 0, 16, 16, 15); r.addColorStop(0, '#fff'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(0, 0, 32, 32); });
    this.dot = dot; this.snow = new THREE.Points(g2, new THREE.PointsMaterial({ map: dot, size: .16, transparent: true, depthWrite: false, opacity: .95 })); this.snow.frustumCulled = false; this.snow.visible = false; this.s.add(this.snow);
  }
  tickWeather(dt) {
    const rn = this.w === 'rain', sn = this.w === 'cold'; this.rain.visible = rn; this.snow.visible = sn; if (!rn && !sn) return;
    const p = (rn ? this.rain : this.snow).geometry.attributes.position, a = p.array; this.drops.forEach((d, k) => { d[1] -= dt * (rn ? 17 : 1.5); if (d[1] < -.1) d[1] += 12; if (rn) { const o = k * 6; a[o] = d[0]; a[o + 1] = d[1]; a[o + 2] = d[2]; a[o + 3] = d[0] - .05; a[o + 4] = d[1] + .42; a[o + 5] = d[2]; } else { const o = k * 3; a[o] = d[0] + Math.sin(this.time * .8 + k) * .3; a[o + 1] = d[1]; a[o + 2] = d[2] + Math.cos(this.time * .6 + k * 2) * .2; } }); p.needsUpdate = true;
  }

  // ---------- 효과 ----------
  buildFx() {
    { const n = 130, im = this.conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(.09, .05), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), n), c = [0x37b873, 0xf6c445, 0xfffaf0, 0x9ff0c0].map(h => new THREE.Color(h)); this.cf = Array.from({ length: n }, (_, k) => { im.setColorAt(k, c[k % 4]); return [Math.random() * 9 - .5, Math.random() * 6, 5 + Math.random() * 4.5, .6 + Math.random() * .6, Math.random() * 6]; }); im.frustumCulled = false; im.visible = false; this.s.add(im); }
    this.parts = []; this.fly = []; const n = 160, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3).fill(-99), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); this.pt = new THREE.Points(g, new THREE.PointsMaterial({ map: this.dot, size: .17, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.pt.frustumCulled = false; this.s.add(this.pt); this.pn = 0;
    const m = new THREE.MeshBasicMaterial({ color: COL.green, transparent: true, opacity: .9, depthWrite: false }); this.mark = new THREE.Mesh(new THREE.RingGeometry(.24, .32, 32), m); this.mark.rotation.x = -Math.PI / 2; this.mark.position.y = .03; this.mark.visible = false; this.s.add(this.mark);
    this.trail = Array.from({ length: 26 }, () => { const e = new THREE.Mesh(new THREE.CircleGeometry(.055, 12), m); e.rotation.x = -Math.PI / 2; e.position.y = .025; e.visible = false; this.s.add(e); return e; });
  }
  burst(x, y, z, c, n = 14, sp = 2) { const col = new THREE.Color(c); for (let k = 0; k < n; k++) { const a = Math.random() * 6.3, u = Math.random(); this.parts.push({ x, y, z, vx: Math.cos(a) * sp * u, vy: 1.5 + Math.random() * sp, vz: Math.sin(a) * sp * u, l: .7 + Math.random() * .4, t: 0, c: col }); } }
  flyBox(id, from, to, d = .7, delay = 0, s = 1) { const m = boxMesh(id, s); m.position.copy(from); m.visible = false; this.s.add(m); this.fly.push({ m, from, to, d, t: -delay }); }
  tickFx(dt) {
    const p = this.pt.geometry.attributes.position, c = this.pt.geometry.attributes.color; this.parts = this.parts.filter(q => (q.t += dt) < q.l); for (let k = 0; k < 160; k++) { const q = this.parts[k]; if (!q) { p.setXYZ(k, 0, -99, 0); continue; } q.vy -= 6 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; const f = 1 - q.t / q.l; p.setXYZ(k, q.x, q.y, q.z); c.setXYZ(k, q.c.r * f, q.c.g * f, q.c.b * f); } p.needsUpdate = c.needsUpdate = true;
    this.fly = this.fly.filter(f => { f.t += dt; if (f.t < 0) return true; const k = Math.min(1, f.t / f.d); f.m.visible = true; f.m.position.lerpVectors(f.from, f.to, k); f.m.position.y += Math.sin(k * Math.PI) * 1.8; f.m.rotation.y = k * 3; if (k >= 1) { this.s.remove(f.m); if (this.onLand) this.onLand(); return false; } return true; });
  }

  // ---------- 매 프레임 ----------
  setSim(sim) { this.sim = sim; this.guest.forEach(v => drop(v.g)); this.guest = []; this.rMax = 0; for (const [, m] of this.people) drop(m); this.people.clear(); this.backBox.forEach(b => { b.visible = false; b.userData.s = 0; }); }
  setMode(m, o = {}) { this.mode = m; this.liftTo = m === 'play' ? 1 : 0; this.zoom = 1; this.pan.set(0, 0, 0); if (o.snap) this.snap = true; }
  storeCam() {
    const a = this.cam.aspect, tall = a < 1, fov = 26, az = -.58, el = tall ? .9 : .72, short = !tall && this.H < 500, w = tall ? 8.8 : 15, h = tall ? 12 : short ? 11.6 : 9.7; const t = Math.tan(fov * Math.PI / 360), d = Math.max(h / 2 / t, w / 2 / t / a) / this.zoom;
    const at = V(CX + (tall ? 0 : .3), .5, CZ + (tall ? 1.1 : short ? -1.1 : .15)).add(this.pan); if (tall) { const m = this.manager.position; at.x = CX + clamp((m.x - CX) * .5, -1.1, 1.1) + this.pan.x; at.z = CZ + 1.1 + clamp((m.z - CZ) * .3, -.8, .8) + this.pan.z; }
    return { fov, at, pos: V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(d).add(at) };
  }
  tickCam(dt) {
    let c; const t = this.time, tall = this.cam.aspect < 1;
    if (this.mode === 'title') c = { fov: tall ? 60 : 34, at: V(tall ? 1.9 : 6, tall ? -4 : 2.1, 2), pos: V((tall ? 1.6 : -.5) + Math.sin(t * .12) * 1.6, 2.5 + Math.sin(t * .17) * .3, tall ? 21 : 22) };
    else if (this.mode === 'night') { const a = Math.sin(t * .08) * .1; c = tall ? { fov: 40, at: V(0, -1.2, 2), pos: V(-3 + a * 12, 3.4, 23) } : { fov: 32, at: V(5.6, 1.5, 2), pos: V(1 + a * 20, 3.1, 21) }; }
    else if (this.mode === 'end') { const a = Math.sin(t * .1), short = !tall && this.H < 500; c = tall ? { fov: 40, at: V(3.7, -.55, 5), pos: V(3 + a * .7, 1.5, 15) } : { fov: 30, at: V(short ? 6 : 5.1, short ? .75 : .85, 4), pos: V(4.6 + a * .9, 1.7, 15.6) }; }   // 가게 앞에 선 점장
    else c = this.storeCam();
    const k = this.snap ? 1 : 1 - Math.exp(-dt * (this.mode === 'play' ? 3.2 : 1.6)); this.snap = false; this.camPos.lerp(c.pos, k); this.camAt.lerp(c.at, k); this.camFov = lerp(this.camFov, c.fov, k);
    this.cam.position.copy(this.camPos); if (this.shake > .001) { this.cam.position.x += Math.sin(t * 60) * this.shake * .12; this.cam.position.y += Math.cos(t * 53) * this.shake * .12; this.shake *= Math.exp(-dt * 8); }
    if (Math.abs(this.cam.fov - this.camFov) > .01) { this.cam.fov = this.camFov; this.cam.updateProjectionMatrix(); } this.cam.lookAt(this.camAt); this.cam.updateMatrixWorld();
    this.liftT = clamp(this.liftT + (this.liftTo ? 1 : -1) * dt / 1.3); const e = ease(this.liftT); this.roof.position.y = e * 9; this.roof.visible = e < .985; this.roof.rotation.z = e * .05;
  }
  update(dt, simDt) {
    this.time += dt; const s = this.sim;
    if (s) { if (this.mode === 'play') this.targetHour = s.t / 60; if (this.mode === 'play' || this.mode === 'night') this.w = s.weather[s.day] && this.mode === 'play' ? s.weather[s.day] : s.phase === 'night' ? 'sun' : this.w; }
    const dh = this.targetHour - this.hour; this.hour += this.mode === 'play' && Math.abs(dh) < 1 ? dh : dh * Math.min(1, dt * 2.2); this.applyLight(dt); this.tickWeather(dt);
    this.leaves.forEach((l, k) => { l.rotation.z = Math.sin(this.time * (this.w === 'rain' ? 1.8 : .9) + k) * .025; });
    this.cars.forEach(c => { c.m.position.x += c.dir * c.v * dt; if (c.m.position.x * c.dir > 48) c.m.position.x = -48 * c.dir; c.m.visible = this.mode === 'play' || c.dir < 0; });
    this.tickTruck(dt); if (s) this.sync(s, dt, simDt); else this.idleTitle(dt); this.tickPass(dt); this.tickFx(dt);
    this.stage(dt); this.tickRival(dt, s); this.tickCam(dt);
  }
  idleTitle(dt) { this.manager.position.set(3.9, 0, 5.4); this.manager.rotation.y = .5; animate(this.manager, dt, { pose: this.time % 7 < 1.6 ? 'happy' : 'idle' }); P.forEach(p => this.setCount(p.id, 11 - (p.i % 3), dt)); }
  tickTruck(dt) { const k = this.tk; if (!k) return; k.t += dt; const x = k.t < 1.4 ? lerp(-30, .5, 1 - Math.pow(1 - k.t / 1.4, 3)) : k.t < 4 ? .5 : .5 + Math.pow(k.t - 4, 2) * 9; this.truck.position.x = x; this.truck.position.y = -.12 + (k.t < 4 && k.t > 1.4 ? Math.abs(Math.sin(k.t * 8)) * .015 : 0);
    while (k.n < k.list.length && k.t > 1.5 + k.n * .16) { const i = k.list[k.n++], b = this.backBox[i], y = L.bays[P[i].id]; this.flyBox(P[i].id, V(-1.2, 1, 8), P[i].cold ? V(y.x, 1.1, y.z) : b.position.clone(), .85); b.userData.at = this.time + .8; } if (k.t > 7.5) { this.tk = null; this.truck.position.x = -40; } }
  // 결과 화면: 이기면 점장이 두 팔을 들고 종이 꽃이 내림. 지면 길 건너를 바라봄
  stage(dt) {
    const on = this.mode === 'end', M = this.manager, win = this.won; this.conf.visible = on && win; if (!on) { this.endT = 0; return; } this.endT = (this.endT || 0) + dt;
    M.position.set(4.1, -.12, 7); M.rotation.y = win ? .05 : .75; animate(M, dt, { pose: win ? (this.endT % 4.2 < 2.6 ? 'happy' : 'idle') : 'sad' }); this.hold(M, [], true); this.cart.visible = false; this.mark.visible = false; this.trail.forEach(e => { e.visible = false; }); this.botMood = win ? -1 : 1; this.botT = 1;
    if (win) { const d = this.dm; this.cf.forEach((q, k) => { q[1] -= q[3] * dt; if (q[1] < -.1) q[1] += 6; d.position.set(q[0] + Math.sin(this.time * 1.3 + q[4]) * .25, q[1], q[2]); d.rotation.set(this.time * 2.2 + q[4], q[4], this.time * 1.4 + k); d.scale.setScalar(1); d.updateMatrix(); this.conf.setMatrixAt(k, d.matrix); }); this.conf.instanceMatrix.needsUpdate = true; }
  }
  setCount(id, n, dt) {
    const b = this.bay[id], im = b.im, b0 = L.bays[id], kind = b0.kind, d = this.dm || (this.dm = new THREE.Object3D()); let dirty = b.n !== n; for (let k = 0; k < CAP; k++) { const t = k < n ? 1 : 0; if (Math.abs(b.sc[k] - t) > .01) { b.sc[k] += (t - b.sc[k]) * Math.min(1, dt * 14); dirty = true; } }
    if (!dirty) return; b.n = n; const F = FACE[id], per = perPack(id), can = ['cola', 'coffee', 'beer', 'ramen'].includes(id);
    for (let k = 0; k < CAP; k++) {
      const v = b.sc[k] < .02 ? 0 : b.sc[k], pop = v < .99 && k < n ? 1 + Math.sin(v * Math.PI) * .25 : 1;
      for (let j = 0; j < per; j++) { const m = k * per + j, q = slotPos(id, m), wob = ((m * 7919) % 13 - 6) / 6;   // 사람이 놓은 것처럼 아주 조금씩 틀어짐
        d.position.set(q[0], q[1] + (k < n ? (1 - v) * .25 : 0), q[2]); d.rotation.set(kind === 'chest' ? -1.15 : id === 'bento' ? .12 : 0, (can ? 1.57 : id === 'umb' ? m : 0) + wob * .05, kind === 'stand' ? wob * .06 : 0); if (b0.face === 'w') d.quaternion.premultiply(TURN); d.scale.setScalar(Math.max(.0001, v * pop * F.s)); d.updateMatrix(); im.setMatrixAt(m, d.matrix); }
    } im.instanceMatrix.needsUpdate = true;
  }
  place(g, o, dt) { g.position.x = o.x; g.position.z = o.z; g.position.y = o.z > 4.62 || o.x > 7.2 || o.x < X0 ? -.12 : 0; let d = o.dir - g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); g.rotation.y += d * Math.min(1, dt * 12); }
  hold(g, items, box) {   // 손에 든 물건
    const h = g.userData.hold, key = box ? 'b' + items.join() : items.join(); if (h.userData.key === key) return; h.userData.key = key; h.clear();
    if (box) { [...new Set(items)].slice(0, 3).forEach((id, k) => { const b = boxMesh(id, .95); b.position.y = -.08 + k * .31; h.add(b); }); return; }
    items.slice(0, 5).forEach((id, k) => { const q = sku(id), m = new THREE.Mesh(q.geo, q.mat); m.castShadow = true; m.scale.setScalar(id === 'umb' ? .6 : .8); m.position.set((k % 2 - .5) * .2, -.05 + Math.floor(k / 2) * .16, k * .015); m.rotation.y = 1.57 * (['cola', 'coffee', 'beer', 'ramen'].includes(id)); h.add(m); });
  }
  sync(s, dt, simDt) {
    const m = s.manager, M = this.manager, live = simDt > 0 ? dt : 0;
    P.forEach((p, i) => { const bb = this.backBox[i], come = this.tk && this.tk.list.includes(i) && !(bb.userData.at <= this.time); this.setCount(p.id, this.mode === 'end' ? 11 - i % 3 : p.cold && come ? 0 : Math.min(CAP, Math.round(s.inv[i].shelf.length * CAP / p.cap)), dt); const b = this.bay[p.id], empty = this.mode === 'play' && !s.inv[i].shelf.length; b.ring.material.opacity = lerp(b.ring.material.opacity, empty ? .3 + Math.sin(this.time * 4) * .14 : 0, Math.min(1, dt * 6)); b.disc.visible = s.inv[i].disc; b.ev.visible = this.mode === 'play' && s.promo[s.day] === i;
      const on = !p.cold && s.inv[i].back.length > 0 && !come; bb.userData.s = lerp(bb.userData.s, on ? .82 + .3 * Math.min(1, s.inv[i].back.length / 8) : 0, Math.min(1, dt * 12)); bb.visible = bb.userData.s > .03; bb.scale.setScalar(bb.userData.s); });
    this.cof.visible = s.up.coffee2; this.pot.visible = !s.up.coffee2; this.fryer.visible = s.up.fry; this.wave.visible = !s.up.fry; this.hotP.forEach((q, k) => { q.visible = s.up.fry && k < s.hot; }); this.kiosk.visible = s.up.kiosk; this.cctv.visible = s.up.cctv; this.alba.visible = s.up.alba && this.mode === 'play' && s.phase !== 'prep'; if (this.alba.visible) animate(this.alba, live || dt * .3, { pose: s.regs.m ? 'scan' : 'idle' });
    this.neon.visible = s.up.sign; this.streaks[this.streaks.length - 1].visible = true;
    // 점장
    const ids = [...new Set(m.carry.map(g => P[g.i].id))], cart = s.up.cart && ids.length > 0;
    if (this.mode === 'play') { this.place(M, m, dt); animate(M, live || dt * .3, { moving: m.moving, speed: 1.25, pose: m.state === 'clean' ? 'fill' : m.state === 'help' ? 'scan' : m.state === 'fill' ? 'fill' : m.state === 'count' ? 'count' : m.state === 'load' ? 'fill' : ids.length ? 'carry' : m.cur && m.cur.type === 'counter' && s.regs.m ? 'scan' : this.cheer > this.time ? 'happy' : 'idle' }); this.hold(M, cart ? [] : ids, true); }
    else if (this.mode === 'night') { M.position.set(L.counter.staff.x, 0, L.counter.staff.z); M.rotation.y = 1.2; animate(M, dt, { pose: 'scan' }); this.hold(M, [], true); }
    this.cart.visible = cart && this.mode === 'play'; if (cart) { const a = M.rotation.y; this.cart.position.set(m.x + Math.sin(a) * .62, 0, m.z + Math.cos(a) * .62); this.cart.rotation.y = a; const key = ids.join(); if (this.cart.userData.key !== key) { this.cart.userData.key = key; (this.cart.userData.b || []).forEach(b => this.cart.remove(b)); this.cart.userData.b = ids.map((id, k) => { const b = boxMesh(id, .9); b.position.set(0, .25 + k * .3, 0); this.cart.add(b); return b; }); } }
    // 손님
    const seen = new Set(); if (this.mode === 'play') for (const c of s.customers) { seen.add(c.id); let g = this.people.get(c.id); if (!g) { const l = customerLook(c.look); if (this.w === 'cold') l.scarf = [0xb7848c, 0x6f8fae, 0xe3c9a6][c.look % 3]; g = person(l); g.position.set(c.x, 0, c.z); g.scale.setScalar(.95 + (c.look % 5) * .025); this.addUmb(g, c.look); this.s.add(g); this.people.set(c.id, g); }
      this.place(g, c, dt); const out = c.z > 4.7 || c.x > 7.2; g.userData.umb.visible = this.w === 'rain' && out; animate(g, live || dt * .3, { moving: c.moving && simDt > 0, pose: c.got.length || g.userData.bagged ? 'carry' : g.userData.umb.visible ? 'idle' : c.state === 'gone' && c.mood === 0 ? 'sad' : 'idle' }); if (g.userData.umb.visible) g.userData.aR.rotation.x = -2.2; if (c.happy != null && !g.userData.bagged) g.userData.bagged = c.sum ? c.items || ['snack'] : null; this.hold(g, c.got.length ? c.got.map(q => P[q.i].id) : []); }
    for (const [id, g] of this.people) if (!seen.has(id)) { drop(g); this.people.delete(id); }
    { const C = L.counter, gx = (C.gate[0] + C.gate[1]) / 2, hit = o => o && Math.hypot(o.x - gx, o.z - C.z0 - .25) < .75 && o.moving; this.gateO = lerp(this.gateO, this.mode === 'play' && hit(m) ? 1 : 0, Math.min(1, dt * 10)); this.gate.rotation.y = this.gateO * 1.5; }
    this.dirt.forEach((g, k) => { const q = this.mode === 'play' && s.mess[k]; g.visible = !!q; if (q) { g.position.set(q.x, 0, q.z); g.userData.m.color.setHex(q.wet ? 0x5f86ad : 0x7a5638); g.userData.m.roughness = q.wet ? .08 : .6; } });
    // 자동문
    let near = M.position.distanceTo(V(DX, 0, 4.5)) < 1.4; for (const c of s.customers) if (Math.abs(c.x - DX) < .8 && Math.abs(c.z - 4.6) < 1.7) near = true; this.doorO = lerp(this.doorO, near ? 1 : 0, Math.min(1, dt * 8)); this.doors.forEach(d => { d.position.x = DX + d.userData.k * (.43 + this.doorO * .74); });
    // 가는 길 표시
    const path = this.mode === 'play' && m.cur && m.cur.type !== 'counter' ? m.path : []; let k = 0; if (path.length) { let a = { x: m.x, z: m.z }; const off = .3 - (this.time * 1.4 % .34); let need = off; for (const p of path) { const l = Math.hypot(p.x - a.x, p.z - a.z); while (need < l && k < 26) { const e = this.trail[k++]; e.visible = true; e.position.x = a.x + (p.x - a.x) * need / l; e.position.z = a.z + (p.z - a.z) * need / l; need += .34; } need -= l; a = p; } const e = path[path.length - 1]; this.mark.position.x = e.x; this.mark.position.z = e.z; this.mark.scale.setScalar(1 + Math.sin(this.time * 7) * .1); } this.mark.visible = path.length > 0; for (; k < 26; k++) this.trail[k].visible = false;
  }
  addUmb(g, n) { const u = new THREE.Group(), c = [0x3c5a9a, 0xe3c9a6, 0x6f8fae, 0x8c7fa8][n % 4]; u.add(mesh(this.uG || (this.uG = new THREE.ConeGeometry(.62, .32, 9, 1, true)), mat(c, .6, 0, { side: THREE.DoubleSide }), 0, 1.72, .05), mesh(cyl(.012, .012, 1.1, 6), mat(0x333842, .4), .0, 1.25, .05)); u.position.x = .16; u.visible = false; g.add(u); g.userData.umb = u; }
  tickPass(dt) {   // 지나가는 사람: 비 오면 우산을 펴서 날씨를 눈으로 알게 함
    const max = this.q === 'low' ? 1 : 3; while (this.pass.length < max) { const n = Math.floor(Math.random() * 999), g = person(customerLook(n)); this.addUmb(g, n); const d = this.pass.length % 2 ? 1 : -1; g.position.set(-14 * d + Math.random() * 14, -.12, this.pass.length < 2 ? 7 : 14.2); g.rotation.y = d * Math.PI / 2; this.s.add(g); this.pass.push({ g, d, v: 1.1 + Math.random() * .5 }); }
    for (const p of this.pass) { p.g.position.x += p.d * p.v * dt; if (p.g.position.x * p.d > 22) p.g.position.x = -22 * p.d; p.g.visible = this.mode === 'play' || this.mode !== 'end' && p.g.position.z < 10; p.g.userData.umb.visible = this.w === 'rain'; animate(p.g, dt, { moving: true, speed: .7 }); if (this.w === 'rain') p.g.userData.aR.rotation.x = -2.2; }
  }
  render() { if (this.comp) this.comp.render(); else this.r.render(this.s, this.cam); }
  project(x, y, z) { const v = this.pv || (this.pv = V()); v.set(x, y, z).project(this.cam); return { x: (v.x + 1) / 2 * this.W, y: (1 - v.y) / 2 * this.H, ok: v.z < 1 }; }
  pick(x, y) {
    const r = this.ray || (this.ray = new THREE.Raycaster()); r.setFromCamera(new THREE.Vector2(x / this.W * 2 - 1, 1 - y / this.H * 2), this.cam); const h = r.intersectObjects(this.hitM, false)[0]; if (h) return h.object.userData.fry ? { type: 'fry' } : h.object.userData.counter ? { type: 'counter' } : { type: 'shelf', i: h.object.userData.bay };
    const o = r.ray.origin, d = r.ray.direction, t = -o.y / d.y, X = o.x + d.x * t, Z = o.z + d.z * t; return X > X0 && X < X1 && Z > Z0 && Z < Z1 ? { type: 'floor', x: X, z: Z } : null;
  }
}
