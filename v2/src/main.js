// ===== 흐름: 시작 → 밤 발주 → 새벽 입고·진열 → 낮 영업 → 마감 → (닷새) → 결과 =====
import { Sim, P, EXTRA, gain, AREAS, WEATHER, LAYOUT as L, IDX, OPEN, DISC_T, DISC_MIN } from './sim.js';
import { World } from './world.js';
import { skuIcons } from './art.js';
import * as A from './audio.js';
import * as U from './ui.js';
import { Tuner, LEVELS, recall } from './tune.js';

const ui = document.getElementById('ui'), fx = document.getElementById('fx'), cv = document.getElementById('gl'), Q = new URLSearchParams(location.search);
const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, set = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
let world, icons, sim = null, hud = null, scene = 'title', speed = 1, paused = false, hover = null, area = get('sd2.area', 'home'), tut = get('sd2.tut', {}), acc = 0, tune = null, tuneS = '', mood = '';
const clear = () => { ui.innerHTML = ''; if (hud) { hud.destroy(); hud = null; } fx.innerHTML = ''; };
const learn = k => { if (!tut[k]) { tut[k] = 1; set('sd2.tut', tut); } };

function toTitle() {
  clear(); A.duck(false); scene = 'title'; sim = null; world.setSim(null); world.setMode('title', { snap: true }); world.targetHour = world.hour = 20.4; world.w = 'rain'; A.scene('night', true);
  const sv = get('sd2.save', null); let saved = null; if (sv) try { const o = JSON.parse(sv).o; saved = `${AREAS[o.area].name} ${o.day + 1}일째`; } catch (e) { }
  U.title(ui, { area, best: get('sd2.best', {}), saved, onPick: k => { area = k; set('sd2.area', k); A.init(); A.play('tap'); }, onStart: () => { A.init(); A.play('send'); start(); }, onCont: () => { A.init(); A.play('send'); sim = Sim.load(sv); begin(); } });
}
function start() { sim = new Sim({ area, seed: Q.get('seed') || String(Date.now()) }); begin(); }
function begin() { world.setSim(sim); toNight(); }
function toNight() {
  clear(); A.duck(false); scene = 'night'; set('sd2.save', sim.save()); world.w = 'sun'; world.setMode('night'); world.targetHour = 22.5; A.scene('night', false);
  night = U.night(ui, sim, icons, { onSend: q => { if (sim.sendOrder(q)) { A.play('send'); toDay(); } }, onChange: () => { } });
}
let night;
function toDay() {
  clear(); scene = 'day'; paused = false; speed = 1; world.hour = 5.2; world.setMode('play'); world.w = sim.weather[sim.day];
  sim.autoOn = get('sd2.auto', false); hud = new U.Hud(ui, fx, sim, icons, { pause, speed: () => { speed = speed === 1 ? 2 : 1; A.play('tap'); return speed === 2; }, open: openStore, auto: () => { sim.autoOn = !sim.autoOn; set('sd2.auto', sim.autoOn); A.play('tap'); hud.say(sim.autoOn ? '점장이 할인까지 다 알아서 해요.' : '이제 직접 눌러서 시켜요.'); }, disc: i => { if (sim.discount(i)) { learn('disc'); events(); } }, shelf: tapShelf, help: id => { if (!paused && sim.tapHelp(id)) { learn('help'); A.play('tap'); } }, fry: () => { if (!paused && sim.tapFry()) A.play('tap'); }, clean: id => { if (!paused && sim.tapClean(id)) { learn('clean'); A.play('tap'); } } });
  world.deliver(P.map((p, i) => i).filter(i => sim.sent[i] > 0)); A.play('truck'); A.scene('day', world.w === 'rain');
  const f = sim.forecast[sim.day], w = sim.weather[sim.day]; U.banner(ui, `${sim.day + 1}일째 새벽`, sim.day === 0 ? '시간은 멈춰 있어요. 다 채우고 문을 열어요' : (f.w === w ? `예보대로 ${U.j(WEATHER[w].name, '이에요', '예요')}` : `예보가 빗나가서 ${U.j(WEATHER[w].name, '이에요', '예요')}`) + `. 오늘은 ${P[sim.promo[sim.day]].name} 1+1`);
}
function openStore() { if (scene === 'day' && !paused && sim.open()) { learn('open'); A.play('send'); } }
function counter() { if (sim.tapCounter() === 'alba') hud.say('계산은 알바가 하고 있어요.'); else learn('pay'); A.play('tap'); }
function pause() {
  if (scene !== 'day') return; paused = !paused; A.play('tap'); A.duck(paused); const o = ui.querySelector('.pause'); if (o) o.remove(); if (!paused) return;
  const e = U.$('<div class="pause"><div><h2>잠깐 멈춤</h2><button class="go">계속하기</button><button class="h">오늘 밤 발주부터 다시</button><button class="t">처음 화면으로</button></div></div>'); e.querySelector('.go').onclick = pause; e.querySelector('.h').onclick = () => { sim = Sim.load(get('sd2.save')); begin(); }; e.querySelector('.t').onclick = toTitle; ui.append(e);
}
function tapShelf(i) {
  const r = sim.tapShelf(i); if (!r) return; const n = P[i].name;
  if (r === 'full') { A.play('no'); hud.say(`${U.j(n, '은', '는')} 매대가 꽉 찼어요.`); } else if (r === 'max') { A.play('no'); hud.say('할 일은 여섯 개까지 맡길 수 있어요.'); } else if (r !== 'busy') { A.play('tap'); if (r === 'fetch' || r === 'fill') learn('fill'); }
}
function events() {
  for (const e of sim.drain()) {
    const c = e.id && sim.customers.find(x => x.id === e.id);
    switch (e.type) {
      case 'over': hud.say(`${P[e.i].name} ${e.n}묶음은 매대에 자리가 없어 버렸어요.`); break;
      case 'open': A.play('bell'); hud.say('문을 열었어요.'); if (sim.day === 2 && sim.rivalMach) hud.news(`AI 가게도 ${EXTRA[sim.rivalMach].name} 시작`); break;
      case 'enter': A.play('chime'); if (e.cross) hud.bubble(e.id, c && c.want[0] ? `건너편엔 ${U.j(P[c.want[0].i].name, '이', '가')} 없더라고요` : '건너편엔 없더라고요', 'cross', 2.8); break;
      case 'rival': world.rivalVisit(e); hud.rival(e); break;
      case 'load': A.play('load'); break;
      case 'place': { A.play('place', e.n); break; }
      case 'filled': { const q = L.bays[P[e.i].id], b = { x: q.x + q.fx * .4, z: q.z + q.fz * .4 }; world.burst(b.x, 1.3, b.z + .4, 0x9ff0c0, 8, 1.2); break; }
      case 'miss': A.play('miss'); if (!e.ask) hud.bubble(e.id, e.sub != null ? `${P[e.i].name} 없네, ${P[e.sub].name} 살까` : `${P[e.i].name} 없네…`, 'bad'); if (e.back) hud.say(`${U.j(P[e.i].name, '은', '는')} 창고에 ${e.back}묶음 있어요. 매대를 누르면 채워요.`); break;
      case 'scan': A.play('scan'); if (e.hit) { const q = L.bays[P[e.i].id], b = { x: q.x + q.fx * .4, z: q.z + q.fz * .4 }; A.play('hit'); world.burst(b.x, 1.6, b.z + .3, 0xf6c445, 22, 2.4); hud.pop('hit', `발주 적중! ${P[e.i].name} ${U.swon(e.won)}`, b.x, 1.7, b.z + .3, 2.3); } break;
      case 'paid': { const x = c ? c.x : L.counter.pay.x; A.play('coin', e.combo); hud.bump(); hud.pop('', U.swon(e.sum) + (e.combo >= 3 ? `<small>${e.combo}명 연속 만족</small>` : ''), x, 1.6, L.counter.pay.z); world.burst(L.counter.x1, 1.1, L.counter.pay.z, 0xf6c445, 10, 1.6); if (e.combo && e.combo % 5 === 0) world.cheer = world.time + 1.2; break; }
      case 'lost': A.play('lost'); world.shake = .5; hud.pop('lost', e.why === 'queue' ? '기다리다 갔어요' : '길 건너로 가요', c ? c.x : L.door.x, 1.9, c ? c.z : 3, 2.1); break;
      case 'found': { const q = L.bays[P[e.i].id], b = { x: q.x + q.fx * .4, z: q.z + q.fz * .4 }; learn('ghost'); A.play('found'); world.burst(b.x, 1.4, b.z + .4, 0xffffff, 26, 2.6); hud.found(P[e.i], e.before, e.real); break; }
      case 'helped': hud.bubble(e.id, `${P[e.i].name} 좋네요`, 'cross'); break;
      case 'fetched': A.play('hit'); hud.bubble(e.id, '여기 있네요', 'cross'); break;
      case 'take': if (e.rec && c) { A.play('hit'); hud.pop('hit', `권해서 ${U.swon(gain(P[e.i]))}`, c.x, 1.9, c.z, 2); } break;
      case 'fried': A.play('place', 6); hud.say('치킨을 튀겼어요.'); break;
      case 'hotMiss': hud.bubble(e.id, '치킨은 다 팔렸네', 'bad'); break;
      case 'cleaned': A.play('place', 6); world.burst(e.x, .2, e.z, 0xffffff, 12, 1); break;
      case 'countOk': hud.bubble('m', `장부대로 ${e.real}묶음`); break;
      case 'disc': { const q = L.bays[P[e.i].id], b = { x: q.x + q.fx * .4, z: q.z + q.fz * .4 }; A.play('buy'); world.burst(b.x, 1.7, b.z + .3, 0xf6c445, 14, 1.8); hud.say(`${P[e.i].name}에 30% 할인 스티커를 붙였어요.`); break; }
      case 'close': A.play('bell'); hud.say('문을 닫았어요. 남은 손님까지 계산해요.'); break;
      case 'dayEnd': dayEnd(); return;
    }
  }
}
// 처음 하는 일만 그때그때 한 줄로 알려 줌
function coach() {
  let t = '', g = null; const m = sim.manager, idle = !m.cur || m.cur.type !== 'shelf', ex = sim.expiring().filter(i => sim.inv[i].shelf.length >= DISC_MIN);
  const gh = P.find(p => !sim.inv[p.i].shelf.length && !sim.inv[p.i].back.length && sim.book(p.i) > 0);
  if (sim.autoOn) { hud.coach(''); return null; }
  if (!tut.fill && (!world.tk || world.tk.t > 3)) { const f = P.filter(p => sim.inv[p.i].back.length).sort((a, b) => sim.inv[a.i].shelf.length - sim.inv[b.i].shelf.length)[0]; if (f) { g = f.i; t = '새로 온 상자예요. <em>매대를 누르면</em> 점장이 올려요.'; } }
  else if (tut.fill && !tut.open && sim.phase === 'prep' && !sim.toFill.length && idle) t = '다 채웠어요. 이제 <em>문을 열어요</em>.';
  else if (tut.fill && !tut.queue && sim.phase === 'prep') t = '여러 매대를 <em>차례로 눌러</em> 두면 순서대로 채워요.';
  else if (tut.fill && !tut.pay && !sim.up.alba && sim.phase === 'open' && sim.day === 0 && sim.t < 11 * 60) t = '손이 비면 점장이 알아서 계산해요. 급하면 <em>계산대를 눌러요</em>.';
  else if (!tut.ghost && gh && idle) { g = gh.i; t = `장부엔 ${sim.book(gh.i)}묶음인데 매대가 비었어요. <em>눌러서 세어 보세요</em>.`; }
  else if (!tut.disc && ex.length && sim.t > DISC_T) t = '오늘까지만 팔아요. 많이 남은 것만 <em>할인</em>해요.';
  else if (!tut.help && sim.phase === 'open' && sim.customers.some(c => c.ask)) t = '망설이는 손님은 <em>말풍선을 눌러</em> 도와줘요. 하나 더 팔려요.';
  else if (!tut.clean && sim.mess.length) t = '바닥이 더러워졌어요. <em>빗자루를 누르면</em> 치워요.';
  if (tut.fill && !tut.queue && sim.phase === 'open') learn('queue'); if (!tut.pay && sim.t > 11 * 60) learn('pay');
  hud.coach(t); return g;
}
function dayEnd() {
  scene = 'end'; if (hud) { hud.destroy(); hud = null; } ui.innerHTML = ''; world.setMode('night'); world.targetHour = 22.6; A.scene('night', false);
  U.dayEnd(ui, sim, icons, () => { A.play('tap'); if (sim.bankrupt) return bankrupt(); if (sim.finished) return finish(); sim.toNight(); toNight(); });
}
function bankrupt() { clear(); A.play('lose'); const e = U.$(`<div class="pause"><div><h2>현금이 떨어졌어요</h2><p style="margin-bottom:8px">임대료를 못 내서 가게를 더 열 수 없어요.</p><button class="go">어젯밤 발주부터 다시</button><button class="t">처음 화면으로</button></div></div>`); e.querySelector('.go').onclick = () => { sim = Sim.load(get('sd2.save')); begin(); }; e.querySelector('.t').onclick = () => { set('sd2.save', null); toTitle(); }; ui.append(e); }
function finish() {
  clear(); scene = 'final'; world.won = sim.total() > sim.total('rival'); world.setMode('end'); world.targetHour = world.won ? 19.1 : 21; set('sd2.save', null); const g = U.grade(sim), best = get('sd2.best', {}), me = sim.total(), old = best[sim.area]; if (!best[sim.area] || me > best[sim.area].me) { best[sim.area] = { me, g }; set('sd2.best', best); }
  A.play(me > sim.total('rival') ? 'win' : 'lose'); U.final(ui, sim, icons, { old: old && old.me, onHome: toTitle, onRetry: () => { area = sim.area; start(); } });
}

// ---------- 입력 ----------
const pts = new Map(); let down = null, pinch = 0;
cv.addEventListener('pointerdown', e => { A.init(); pts.set(e.pointerId, e); if (pts.size === 1) down = { x: e.clientX, y: e.clientY, px: world.pan.x, pz: world.pan.z, drag: false }; else { down = null; pinch = 0; } });
cv.addEventListener('pointermove', e => {
  if (pts.has(e.pointerId)) pts.set(e.pointerId, e); if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (pinch) world.zoom = Math.max(1, Math.min(2.4, world.zoom * d / pinch)); pinch = d; return; }
  if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 14) down.drag = true; if (down && down.drag && scene === 'day' && (world.zoom > 1.03 || world.cam.aspect < 1)) { const k = 11 / world.H / world.zoom; world.pan.x = Math.max(-5, Math.min(5, down.px - (e.clientX - down.x) * k)); world.pan.z = Math.max(-3.5, Math.min(3.5, down.pz - (e.clientY - down.y) * k * 1.3)); }
  if (scene === 'day' && e.pointerType === 'mouse') { const h = world.pick(e.clientX, e.clientY); hover = h && h.type === 'shelf' ? h.i : null; cv.style.cursor = h && h.type !== 'floor' ? 'pointer' : 'default'; }
});
const up = e => { pts.delete(e.pointerId); if (!down || down.drag || e.type === 'pointercancel') { down = null; return; } down = null; if (scene !== 'day' || paused) return; const h = world.pick(e.clientX, e.clientY); if (!h) return; if (h.type === 'shelf') tapShelf(h.i); else if (h.type === 'counter') counter(); else if (h.type === 'fry') { if (sim.tapFry()) A.play('tap'); } else { sim.tapFloor(h.x, h.z); A.play('tap'); } };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('wheel', e => { if (scene === 'day') { world.zoom = Math.max(1, Math.min(2.4, world.zoom * Math.exp(-e.deltaY * .0012))); if (world.zoom < 1.03) world.pan.set(0, 0, 0); } }, { passive: true });
addEventListener('keydown', e => { if (e.repeat || scene !== 'day' || e.target.closest && e.target.closest('button') && e.key !== 'Escape') return; if (e.key === ' ' || e.key === 'Escape') { e.preventDefault(); pause(); } else if (e.key === 'c' || e.key === 'C' || e.key === 'ㅊ') counter(); else if (e.key === 'Enter') openStore(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && scene === 'day' && !paused) pause(); A.sleep(document.hidden); });

// ---------- 반복 ----------
let last = 0;
function tick(dt) {
  const run = scene === 'day' && !paused, sd = run ? dt * speed : 0;
  if (sd) { sim.update(sd); events(); } world.update(dt, sd); let g = null; if (hud) { g = coach(); hud.update(dt, world, hover, g); }
  const md = scene !== 'day' ? 'night' : sim.queue.length + sim.customers.filter(c => c.inside).length >= 5 ? 'rush' : 'day', k = md + world.w; if (k !== mood) { mood = k; A.scene(md, world.w === 'rain' && scene !== 'night' && scene !== 'end'); }
}
function loop(t) {
  requestAnimationFrame(loop); const raw = (t - last) / 1000; last = t; if (window.__manual) return; tick(Math.min(.05, Math.max(0, raw))); world.render();
  // 기기가 힘들어하면 화질을 한 단계씩 낮추고, 맞춘 화질은 기억해 다음에 바로 씀
  if (tune) { if (scene !== tuneS) { tuneS = scene; tune.rest(1.5); } const l = tune.frame(raw); if (l !== null) { level(l); set('sd2.q', { lv: l, at: Date.now(), off: tune.off }); } }
}
const level = l => { const [q, k] = LEVELS[l]; world.thin = k; if (world.q !== q) world.setQuality(q); else world.resize(world.W, world.H); };
async function boot() {
  const ld = U.$('<div class="load"><b>STORE DUEL</b><span>가게 불을 켜는 중이에요</span></div>'); ui.append(ld);
  try { await Promise.all([document.fonts.load('16px Pretendard', '가'), document.fonts.load('bold 16px Pretendard', '가')]); } catch (e) { }
  await new Promise(r => setTimeout(r, 30)); if (get('sd2.mute', '')) A.mute(true);
  try {
    icons = skuIcons(); const touch = matchMedia('(pointer:coarse)').matches; const was = recall(get('sd2.q', null), Date.now(), touch ? 1 : 0), lv = was.lv; world = new World(cv, Q.get('q') || LEVELS[lv][0]); if (!Q.get('q')) { world.thin = LEVELS[lv][1]; tune = new Tuner(was); }
  } catch (e) { console.error(e); ld.innerHTML = '<b>3D를 켤 수 없어요</b><span>이 브라우저에서는 WebGL이 꺼져 있어요. <a href="../game/" style="color:#7be3a6">2D판 하기</a></span>'; return; }
  const fit = () => world.resize(innerWidth, innerHeight); fit(); addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 350)); cv.addEventListener('webglcontextrestored', () => { world.env(); world.setQuality(world.q); }); toTitle(); world.update(.016, 0); world.render(); ui.append(ld); setTimeout(() => { ld.style.opacity = 0; setTimeout(() => ld.remove(), 650); }, 150); requestAnimationFrame(t => { last = t; loop(t); });
  window.__sd = { get sim() { return sim; }, get scene() { return scene; }, get night() { return night; }, world, tick, P, L, tapShelf };
}
boot();
