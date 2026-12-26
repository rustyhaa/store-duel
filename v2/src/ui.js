// ===== 화면(DOM). 문장은 짧게, 숫자는 판단에 쓰이는 것만 =====
import { P, PACK, DAYS, AREAS, WEATHER, UPGRADES, LAYOUT as L, SEC_PER_HOUR, OPEN, CLOSE, DISC_MIN, RENT, POWER, ASK, EXTRA, gain } from './sim.js';
import * as A from './audio.js';
export const $ = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };
export const won = n => Math.round(n).toLocaleString('ko-KR');
export const swon = n => (n < 0 ? '−' : '+') + won(Math.abs(n));
const has = s => { const c = s.charCodeAt(s.length - 1) - 0xac00; return c >= 0 && c % 28 > 0; };
export const j = (s, a, b) => s + (has(s) ? a : b);
export const fmt = t => { t = Math.min(CLOSE, t); return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(Math.floor(t % 60 / 10) * 10).padStart(2, '0'); };
const S = (d, x = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" ${x}>${d}</svg>`;
export const IC = {
  pause: S('<path d="M8 5v14M16 5v14"/>'), play: S('<path d="M7 4l13 8-13 8z" fill="currentColor"/>'), snd: S('<path d="M4 9v6h4l5 4V5L8 9zM17 8.5a5 5 0 010 7"/>'), mute: S('<path d="M4 9v6h4l5 4V5L8 9zM17 9.5l5 5M22 9.5l-5 5"/>'), box: S('<path d="M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8"/>'), broom: S('<path d="M19 4l-7 8M8 11l5 4-3 6H4c2-2 3-6 4-10zM8 17l-1 4"/>'), eye: S('<path d="M9 4h6v3H9zM6 6h12v14H6zM9 12h6M9 16h4"/>')
};
const CL = '<path d="M9 25a6 6 0 01.6-12A8.500 8.500 0 0126 14.500 5.300 5.300 0 0125.500 25z" fill="#e9eef5"/>';
export const WX = {
  sun: '<circle cx="18" cy="18" r="7.500" fill="#f6c445"/><g stroke="#f6c445" stroke-width="2.600" stroke-linecap="round"><path d="M18 4v3M18 29v3M4 18h3M29 18h3M8 8l2 2M26 26l2 2M28 8l-2 2M10 26l-2 2"/></g>', cloud: CL,
  rain: CL + '<path d="M12 28l-1.500 4M18 28l-1.500 4M24 28l-1.500 4" stroke="#7db9ea" stroke-width="2.600" stroke-linecap="round"/>', cold: CL + '<g fill="#a9d4f5"><circle cx="11" cy="30" r="2"/><circle cx="18" cy="32" r="2"/><circle cx="25" cy="30" r="2"/></g>',
  heat: '<circle cx="18" cy="14" r="8" fill="#f6c445"/><path d="M7 27c2.500-3 5 3 7.500 0s5 3 7.500 0 5 3 7.500 0M10 32.500c2.500-3 5 3 7.500 0s5 3 7.500 0" stroke="#f0a24a" stroke-width="2.600" fill="none" stroke-linecap="round"/>'
};
export const wx = w => `<svg class="wx" viewBox="0 0 36 36">${WX[w]}</svg>`;
// 어제 이 상품에 무슨 일이 있었나. 모자란 것과 창고에서 못 꺼낸 것은 고칠 방법이 달라서 나눠 말함
function note(s, i) {
  if (!s) return ''; const back = Math.min(s.miss[i], s.missBack[i]), short = s.miss[i] - back, w = s.wasteP[i];
  return short && w ? `${short} 모자람 · ${w} 버림` : short >= back && short ? `${short}묶음 모자랐어요` : back ? `<i>창고에서 </i>${back}묶음 못 꺼냈어요` : w ? (s.overP[i] ? `${s.overP[i]}묶음 자리 없어 버림` : `${w}묶음 버렸어요`) : '';
}
// 어제 판매가 1+1이나 날씨로 튀었으면, 추천이 그걸 얼마로 고쳐 읽었는지 보여 줌
function why(sim, i) {
  const n = sim.hist.length, s = sim.hist[n - 1]; if (!s) return ''; const w = sim.weather[n - 1], m = WEATHER[w].m[P[i].id] || 1, ev = s.ev === i; if (!ev && m < 1.3 && m > .7) return '';
  const u = sim.plain(s, n - 1, i, s.ev), sh = s.miss[i] - Math.min(s.miss[i], s.missBack[i]);
const wa = s.wasteP[i];
  return `<span class="us"><i>${ev ? '1+1' : WEATHER[w].name} 빼면 </i>평소 ${u < 1 ? '1 미만' : Math.round(u)}</span>${sh ? ` · ${sh} 모자람` : wa ? ` · ${wa} 버림` : ''}`;
}
// 예보 날씨에 평소와 크게 달라지는 상품은 하루에 몇 묶음쯤 찾는지까지. '많이'만으로는 몇 개를 시킬지 못 정함
const WHEN = { rain: '비 오면', heat: '더우면', cold: '추우면' };
export function wline(sim, w) {
  const m = WEATHER[w].m, l = P.filter(p => m[p.id] >= 1.3 || m[p.id] <= .6).sort((a, b) => m[b.id] - m[a.id]).map(p => `${p.name} ${Math.max(1, Math.round(sim.demand(p, w)))}`);
  return l.length ? `${WHEN[w]} 하루에 ${l.join(', ')}묶음쯤 찾아요.` : WLINE[w];
}
const WLINE = { sun: '맑은 날은 평소만큼 팔려요.', cloud: '흐린 날은 평소만큼 팔려요.' };

export function title(root, { area, best, saved, onPick, onStart, onCont }) {
  const e = $(`<div class="title"><h1 class="in">STORE DUEL</h1><p class="lead in" style="animation-delay:.12s">길 건너에 AI 편의점이 생겼어요. 닷새 동안 누가 더 남길까요?</p><p class="al">${AREAS[area].line}</p><div class="pick in" style="animation-delay:.24s">${Object.entries(AREAS).map(([k, a]) => `<button class="area ${k === area ? 'on' : ''}" data-k="${k}"><b>${a.name}<i>${best[k] ? best[k].g : ''}</i></b><span>${a.line}</span></button>`).join('')}<div class="acts">${saved ? `<button class="ghost">이어 하기 · ${saved}</button>` : ''}<button class="go">가게 열기</button></div></div></div>`);
  e.querySelectorAll('.area').forEach(b => b.onclick = () => { e.querySelectorAll('.area').forEach(x => x.classList.toggle('on', x === b)); e.querySelector('.al').textContent = AREAS[b.dataset.k].line; onPick(b.dataset.k); });
  e.querySelector('.go').onclick = onStart; const c = e.querySelector('.ghost'); if (c) c.onclick = onCont; root.append(e); return e;
}

export function night(root, sim, icons, { onSend, onChange }) {
  const d = sim.day, f = sim.forecast[d], rec = sim.recommendAll(), q = rec.slice(), last = sim.hist[sim.hist.length - 1], ev = sim.promo[d];
  while (sim.budget < 0) { const k = Object.keys(UPGRADES).find(k => sim.up[k] && !sim.own[k]); if (!k) break; sim.up[k] = false; }
  while (sim.orderCost(q) > sim.budget) { let k = 0; q.forEach((n, i) => { if (n * P[i].cost > q[k] * P[k].cost) k = i; }); if (!q[k]) break; q[k]--; }
  const last1 = d === sim.days - 1, cut = rec.some((r, i) => r !== q[i]);
  const side = $(`<div class="nside"><h2 class="in">${d ? d + '일째 밤' : '문 열기 전날 밤'}</h2><p class="in" style="animation-delay:.1s">${d === 0 ? `오늘 밤 발주한 물건이 내일 새벽에 들어와요. ` : `길 건너 AI도 지금 발주 중이에요. AI는 최근 판매와 장부만 믿어요.`}</p></div>`);
  const e = $(`<div class="night"><div class="nh"><div><h2>${d + 1}일째 발주서</h2>${ev != null ? `<p class="ev"><b>1+1</b> ${P[ev].name} · 추천은 이것과 날씨를 몰라요</p>` : '<p>매대부터 채우고, 넘친 것만 창고로 가요</p>'}</div><div class="fc">${wx(f.w)}<div><small>내일 예보</small><b>${WEATHER[f.w].name} ${Math.round(f.p * 100)}%</b></div></div></div>
  <div class="wl"><div>${last1 ? '<b>마지막 날이에요. 남은 물건은 반값에 넘겨요.</b> ' : ''}${wline(sim, f.w)}${d ? '' : ` 이익은 본부 몫을 뺀 돈이고, 매일 밤 임대료·전기료 ${won(RENT + POWER)}원이 또 나가요.`}${cut ? ' 현금이 모자라 추천을 다 담지 못했어요.' : ''}</div><span class="rm num"></span></div><div class="rows"><div class="rh"><span class="h1"><i>상품 · </i>1묶음(${PACK}개) 원가·이익</span><div class="ns"><span>어제<br><i class="x">판매</i></span><span>장부<br><i class="x">재고</i></span><span>추천</span></div><span>발주(묶음)</span></div></div>
  <div class="nright">${d > 0 ? '' : '<p class="tip">오늘 밤 발주한 물건이 내일 새벽에 들어와요.</p>'}${d > 0 ? `<button class="gt" aria-expanded="false"><span>가게에 투자하기</span><em></em></button><div class="grow">${Object.entries(UPGRADES).map(([k, u]) => `<button class="up1${u.big ? ' big' : ''}" data-k="${k}"><span>${u.name}<br><small>${EXTRA[k] ? `하루 ${won(Math.round(sim.extraDay(k) / 1000) * 1000)}쯤 남아요` : u.desc}</small></span><em class="num"></em></button>`).join('')}<p class="gn"><b>앞으로 ${DAYS - d}일 남았어요.</b> 값은 남긴 돈에서 빠져요.</p></div>` : ''}
  <div class="nf"><div class="m num"><div><small>현금</small><b class="c"></b></div><div><small class="ol">발주 금액</small><b class="o"></b></div><div class="left"><small>남는 돈</small><b class="l"></b></div></div><button class="re">추천대로</button><button class="go">발주 보내기</button></div></div></div>`);
  const nts = P.map((p, i) => why(sim, i) || note(last, i)), rows = e.querySelector('.rows'), rE = P.map((p, i) => {
    const ex = ev === i ? `<span class="lf e1">1+1<i> 하루</i> ${Math.round(sim.demand(p, f.w))}묶음<i>쯤</i></span>` : p.cold ? '' : '<span class="lf bk"></span>', lf = p.life === 1 ? '하루<i>만 팔아요</i>' : p.life ? p.life + '일<i> 팔아요</i>' : '', nt = note(last, i);
    const r = $(`<div class="row${ev === i ? ' ev1' : ''}"><img src="${icons[p.id]}" alt=""><div class="nm"><b>${p.name}${lf ? `<span class="lf">${lf}</span>` : ''}${ex}</b><small class="num"><i>원가 </i>${won(p.cost * PACK)} · <i>이익 </i><u>+${won(gain(p))}</u></small></div><div class="ns num"><span class="v">${last ? last.sold[i] : '−'}</span><span class="v">${sim.inv[i].ledger}</span><span class="v rec">${rec[i]}</span><em>${nt}</em></div><div class="st num"><button aria-label="${p.name} 줄이기">−</button><div><b></b><small></small></div><button aria-label="${p.name} 늘리기">+</button></div></div>`);
    const [m, a] = r.querySelectorAll('button'); const hold = (b, k) => { let t; const go = () => { chg(i, k); }; b.onpointerdown = ev => { ev.preventDefault(); go(); t = setTimeout(function f() { go(); t = setTimeout(f, 90); }, 380); }; b.onpointerup = b.onpointerleave = b.onpointercancel = () => clearTimeout(t); b.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); ev.stopPropagation(); go(); } }; }; hold(m, -1); hold(a, 1); rows.append(r); return r;
  });
  // 가려진 상품이 있으면 몇 개 더 있는지 알려 줌
  const more = $('<div class="more"><button></button></div>'), mb = more.firstElementChild; rows.append(more);
  const hint = () => { const b = rows.getBoundingClientRect().bottom, n = rE.filter(r => { const q = r.getBoundingClientRect(); return q.bottom > b + 2; }).length; more.classList.toggle('on', n > 0); mb.textContent = `아래에 ${n}개 더 ↓`; };
  mb.onclick = () => rows.scrollTo({ top: rows.scrollHeight, behavior: 'smooth' }); rows.addEventListener('scroll', hint, { passive: true }); if (window.ResizeObserver) new ResizeObserver(hint).observe(rows);
  const gt = e.querySelector('.gt'); if (gt) gt.onclick = () => { const on = e.classList.toggle('inv'); gt.setAttribute('aria-expanded', on); A.play('tap'); };
  const nf = e.querySelector('.nf'), shake = () => { nf.classList.remove('shk'); void nf.offsetWidth; nf.classList.add('shk'); A.play('no'); };
  function chg(i, k) { const n = q[i] + k; if (n < 0 || n > 24) return; if (k > 0 && sim.orderCost(q) + P[i].cost * PACK > sim.budget) return shake(); if (k > 0 && !P[i].cold) { const t = q.slice(); t[i] = n; if (sim.stored(t) > sim.room && sim.stored(t) > sim.stored(q)) { const c = e.querySelector('.rm'); c.classList.remove('shk'); void c.offsetWidth; c.classList.add('shk'); return void A.play('no'); } } q[i] = n; A.play('tap'); draw(); }
  function draw() {
    rE.forEach((r, i) => { r.querySelector('.st b').textContent = q[i]; r.querySelector('.st small').textContent = q[i] ? won(q[i] * P[i].cost * PACK) : ''; const ov = sim.over(q, i), em = r.querySelector('.ns em'), tx = ov ? `자리 없어 ${ov} 버려요` : nts[i]; if (em.innerHTML !== tx) em.innerHTML = tx; const bk = r.querySelector('.bk'); if (bk) { const n = sim.inv[i].ledger + q[i], x = n - P[i].cap; bk.innerHTML = x > 0 ? `창고 ${x}` : `매대 ${n}/${P[i].cap}`; bk.classList.toggle('sr', x > 0); } r.classList.toggle('up', q[i] > rec[i]); r.classList.toggle('dn', q[i] < rec[i]); }); const iv = sim.investCost, o = sim.orderCost(q) + iv, sr = sim.stored(q), rm = e.querySelector('.rm'); rm.innerHTML = `<i>매대에 넘친 것 </i>창고 ${sr}/${sim.room}`; rm.classList.toggle('full', sr >= sim.room);
    e.querySelector('.c').textContent = won(sim.cash); e.querySelector('.o').textContent = won(o); e.querySelector('.ol').textContent = iv ? '발주+투자' : '발주 금액'; e.querySelector('.l').textContent = won(sim.cash - o); nf.classList.toggle('over', o > sim.cash); e.querySelector('.go').disabled = o > sim.cash;
    if (gt) { const n = Object.keys(UPGRADES).filter(k => sim.up[k]).length; gt.querySelector('em').textContent = n ? `${n}가지 쓰는 중` : `${Object.keys(UPGRADES).length}가지`; }
    e.querySelectorAll('.up1').forEach(b => { const k = b.dataset.k, u = UPGRADES[k], on = sim.up[k], own = sim.own[k]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.disabled = own || !on && sim.cash - o < u.price; b.querySelector('em').textContent = own ? '들여놨어요' : (on ? '✓ ' : '') + (u.day ? '하루 ' : '') + won(u.price) + '원'; });
  }
  e.querySelectorAll('.up1').forEach(b => b.onclick = () => { if (sim.toggleUp(b.dataset.k)) { A.play(sim.up[b.dataset.k] ? 'buy' : 'tap'); draw(); onChange && onChange(b.dataset.k); } });
  e.querySelector('.re').onclick = () => { let t = rec.slice(); while (sim.orderCost(t) > sim.budget) { let k = 0; t.forEach((n, i) => { if (n * P[i].cost > t[k] * P[k].cost) k = i; }); t[k]--; } t.forEach((n, i) => q[i] = n); A.play('tap'); draw(); };
  e.querySelector('.go').onclick = () => onSend(q.slice()); draw(); root.append(side, e); return { q, draw, chg };
}

export class Hud {
  constructor(root, fx, sim, icons, act) {
    this.sim = sim; this.fx = fx; this.icons = icons; this.act = act; const h = AREAS[sim.area].hours, mx = Math.max(...h);
    this.e = $(`<div class="hud"><div class="pill clock">${wx(sim.weather[sim.day])}<div><small>${sim.day + 1}일째 / ${DAYS}</small><span class="big num"></span></div><div class="bar" title="시간대별 손님">${h.map(v => `<i style="height:${v / mx * 100}%"></i>`).join('')}</div></div><div class="sp"></div><div class="pill vs" role="img" aria-label="오늘 매출 비교"><div class="r num"><span class="a"><i>나</i><b>0</b></span><small>매출</small><span class="z"><b>0</b><i>AI</i></span></div><div class="g"><i></i></div><div class="nt"></div></div><div class="pill rate"><div><small>손님 평점</small><span class="big num"></span></div></div><div class="pill cash"><div style="text-align:right"><small>현금</small><span class="big num"></span></div></div><div class="pill ctl"><button class="p" aria-label="일시정지">${IC.pause}</button><button class="s" aria-label="빠르게">2x</button><button class="m" aria-label="소리">${A.muted() ? IC.mute : IC.snd}</button></div></div>`);
    this.dock = $('<div class="dock"><div class="say"></div><div class="c"></div><div class="dis hide"></div><div class="job"><button class="aut"></button><div class="tasks hide"></div></div><button class="go opn"></button><div class="strip"></div></div>'); root.append(this.e, this.dock);
    this.clk = this.e.querySelector('.clock .big'); this.cash = this.e.querySelector('.cash .big'); this.rt = this.e.querySelector('.rate .big'); this.bars = [...this.e.querySelectorAll('.bar i')]; this.tk = this.dock.querySelector('.tasks'); this.sayE = this.dock.querySelector('.say'); this.cE = this.dock.querySelector('.c'); this.shown = sim.cash; this.tkKey = this.dsKey = ''; this.ds = this.dock.querySelector('.dis'); this.st = this.dock.querySelector('.strip'); this.op = this.dock.querySelector('.opn'); this.op.onclick = act.open;
    this.sb = P.map((p, i) => { const b = $(`<button aria-label="${p.name} 매대"><img src="${icons[p.id]}" alt=""><b class="num"></b><i class="num"></i></button>`); b.onclick = () => act.shelf(i); this.st.append(b); b.key = ''; return b; });
    // 오토 단추: 세로 화면은 상품 칸 옆 빈자리, 가로 화면은 할 일 줄 옆
    this.st.append($('<button class="aut"></button>')); const aus = [...this.dock.querySelectorAll('.aut')], au = () => aus.forEach(b => { b.classList.toggle('on', !!sim.autoOn); b.setAttribute('aria-pressed', !!sim.autoOn); b.innerHTML = sim.autoOn ? '오토 <br>켜짐' : '오토'; }); aus.forEach(b => { b.onclick = () => { act.auto(); au(); }; }); au();
    this.e.querySelector('.p').onclick = act.pause; this.e.querySelector('.s').onclick = e => { e.currentTarget.classList.toggle('on', act.speed()); }; this.e.querySelector('.m').onclick = e => { A.mute(!A.muted()); e.currentTarget.innerHTML = A.muted() ? IC.mute : IC.snd; };
    this.vA = this.e.querySelector('.vs .a b'); this.vB = this.e.querySelector('.vs .z b'); this.vG = this.e.querySelector('.vs .g i'); this.nt = this.e.querySelector('.nt'); this.nf = $('<div class="tag nwf hide"><div class="n"></div></div>'); fx.append(this.nf); this.va = this.vb = 0; this.rLog = [[0, 0]]; this.lead = 0; this.leT = -999; this.nwT = -999; this.nw = null; this.gone = new Set(); this.many = new Set();
    this.tags = P.map(p => { const t = $('<div class="tag hide"><div class="n"></div></div>'); fx.append(t); t.key = ''; return t; }); this.waits = new Map(); this.asks = new Map(); this.dirt = new Map(); this.bubs = []; this.pops = [];
  }
  // 길 건너 소식 한 줄. AI 가게가 화면에 보이면 그 가게 옆에, 안 보이면 매출 막대 아래에
  news(t, cls = '', near = false) { this.nw = { l: 3.2, near }; this.nt.className = 'nt on ' + cls; this.nt.textContent = t; this.nf.className = 'tag nwf hide'; this.nf.firstChild.textContent = t; }
  rival(e) { if (e.miss == null) return; if (this.gone.has(e.miss) || this.nw || this.sim.t - this.nwT < 40) return; this.gone.add(e.miss); this.nwT = this.sim.t; this.news(`AI 가게 ${P[e.miss].name} 없음`, '', true); }
  duel(dt, W) {
    const s = this.sim, a = s.st.sales, L = this.rLog, n = L[L.length - 1]; if (n[1] !== s.rst.sales) L.push([s.t, s.rst.sales]);
    // AI 손님은 오자마자 매출로 잡히지만 우리 손님은 고르고 줄 서서 계산함(평균 107~124분). 같은 조건으로 보이게 AI 매출도 그만큼 늦게 보여 줌
    while (L.length > 1 && (s.t >= CLOSE || L[1][0] <= s.t - 135)) L.shift(); const b = L[0][1], k = 1 - Math.exp(-dt * 8), d = a - b; this.va += (a - this.va) * k; this.vb += (b - this.vb) * k;
    this.vA.textContent = won(Math.abs(a - this.va) < 50 ? a : this.va); this.vB.textContent = won(Math.abs(b - this.vb) < 50 ? b : this.vb); this.vG.style.width = (this.va + this.vb > 1 ? Math.max(6, Math.min(94, this.va / (this.va + this.vb) * 100)) : 50) + '%';
    // 역전: 잔차이로 왔다 갔다 할 때는 조용히 있음
    if (Math.abs(d) >= 10000 && Math.sign(d) !== this.lead) { const was = this.lead; this.lead = Math.sign(d); if (was && this.sim.t - this.leT > 60) { this.leT = this.sim.t; this.news(d > 0 ? 'AI를 앞질렀어요' : 'AI가 앞서가요', d > 0 ? 'me' : ''); A.play(d > 0 ? 'hit' : 'lost'); } }
    if (this.nw) { const p = W.project(11.2, 1.9, 1.6), see = this.nw.near && p.ok && p.x > 80 && p.x < W.W - 80 && p.y > 96 && p.y < W.H - 150; this.nf.classList.toggle('hide', !see); this.nt.classList.toggle('on', !see); if (see) this.nf.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`; if ((this.nw.l -= dt) <= 0) { this.nw = null; this.nt.classList.remove('on'); this.nf.classList.add('hide'); } }
  }
  say(t) { this.sayE.textContent = t; this.sayT = 5; }
  coach(h) { if (this.co === h) return; this.co = h; this.cE.innerHTML = h ? `<div class="coach">${h}</div>` : ''; }
  pop(cls, t, x, y, z, life = 1.3) { const e = $(`<div class="pop ${cls}"><span>${t}</span></div>`); this.fx.append(e); this.pops.push({ e, x, y, z, l: life, up: 0, w: 0 }); }
  bubble(id, t, cls = '', l = 2.2) { const o = this.bubs.find(b => b.id === id); if (o) { o.e.remove(); this.bubs.splice(this.bubs.indexOf(o), 1); } const e = $(`<div class="bub ${cls}"><span>${t}</span></div>`); this.fx.append(e); this.bubs.push({ e, id, l }); }
  found(p, a, b) { const e = $(`<div class="found"><b>${p.name}, 장부가 틀렸어요</b><div class="eq"><div><b class="num"><s>${a}</s></b>장부</div><div><b class="num"><u>${b}</u></b>실제</div></div><p>장부를 고쳤으니 오늘 밤 추천 발주가 다시 나와요.</p></div>`); this.e.parentNode.append(e); setTimeout(() => e.remove(), 3600); }
  update(dt, world, hover, guide) {
    const s = this.sim, W = world, at = (e, p) => { e.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`; };
    const fit = (e, p, k) => { if (e.fk !== k) { e.fk = k; e.fw = e.firstChild ? e.firstChild.offsetWidth / 2 + 6 : 0; } if (p.x > -30 && p.x < W.W + 30) p.x = Math.max(e.fw, Math.min(W.W - e.fw, p.x)); at(e, p); };   // 화면 끝에 걸친 글자는 안쪽으로 당김. 아예 화면 밖이면 그대로 둠
    this.clk.textContent = fmt(s.t); const h = Math.floor(s.t / 60) - 7; if (h !== this.h) { this.h = h; this.bars.forEach((b, k) => { b.className = k < h ? 'p' : k === h ? 'n' : ''; }); }
    const dc = s.cash - this.shown; if (Math.abs(dc) > 1) this.shown += Math.abs(dc) < 60 ? dc : dc * Math.min(1, dt * 9); this.cash.textContent = won(this.shown); this.rt.textContent = s.rating.toFixed(1);
    this.duel(dt, W);
    if (this.sayT > 0 && (this.sayT -= dt) <= 0) this.sayE.textContent = '';
    // 매대 이름표
    const m = s.manager, exp = s.expiring(); P.forEach((p, i) => {
      const v = s.inv[i], n = v.shelf.length, t = this.tags[i], qi = m.tasks.findIndex(k => k.i === i), cur = m.cur && m.cur.i === i, act = s.shelfAction(i), sk = n + '|' + v.back.length + '|' + (qi >= 0 || cur), sb = this.sb[i]; if (sb.key !== sk) { sb.key = sk; sb.className = (n ? '' : 'empty') + (qi >= 0 || cur ? ' q' : ''); sb.children[1].textContent = n; sb.children[2].textContent = v.back.length ? '+' + v.back.length : ''; } let cls = '', h = '';
      if (cur && m.state === 'count') { cls = 'q'; h = `세는 중 ${Math.round((m.cur.prog || 0) * 100)}%`; } else if (cur) { cls = 'q'; h = p.name; } else if (qi >= 0) { cls = 'q'; h = `<i>${qi + 1 + (m.cur && m.cur.type === 'shelf' ? 1 : 0)}</i>${p.name}`; }
      else if (!n) { cls = 'empty'; h = act === 'fetch' ? `${p.name} ${IC.box}${v.back.length}` : s.book(i) > 0 ? `${p.name} · 장부엔 ${s.book(i)}` : `${p.name} 없음`; }
      else if (hover === i) h = `${p.name} ${n}/${p.cap}` + (v.back.length ? ` ${IC.box}${v.back.length}` : act === 'count' ? ` · 장부 ${s.book(i)}` : ''); else if (v.back.length && (s.phase === 'prep' ? n < p.cap : n <= 3)) h = `${IC.box}${v.back.length}`;
      const g = guide === i; if (g) cls += ' guide'; const key = cls + h; if (t.key !== key) { t.key = key; t.className = 'tag ' + cls + (h || g ? '' : ' hide'); t.innerHTML = (h || g ? `<div class="n">${h || p.name}</div>` : ''); }
      if (h || g) { const b = L.bays[p.id]; fit(t, W.project(b.x, W.bay[p.id].top, b.z), key); } });
    const dl = s.t < CLOSE ? exp.filter(i => { const n = s.inv[i].shelf.length; if (n >= DISC_MIN) this.many.add(i); return n && this.many.has(i) && !s.inv[i].disc; }) : [], dk = dl.map(i => i + ':' + s.inv[i].shelf.length).join(); if (dk !== this.dsKey) { this.dsKey = dk; this.ds.classList.toggle('hide', !dl.length); this.ds.innerHTML = '<span><i>오늘까지 · </i>30% 할인</span>' + dl.map(i => `<button data-i="${i}" aria-label="${P[i].name} 할인"><img src="${this.icons[P[i].id]}" alt=""><i>${P[i].name}</i> ${s.inv[i].shelf.length}</button>`).join(''); this.ds.querySelectorAll('button').forEach(b => b.onclick = () => this.act.disc(+b.dataset.i)); }
    // 문 열기: 다 채웠으면 크게 권하고, 덜 채웠으면 몇 칸 남았는지 알려 줌
    { const pr = s.phase === 'prep', left = pr ? s.toFill.length : 0, busy = m.cur || m.tasks.length, k = pr ? left + '|' + !!busy : 'x'; if (k !== this.opK) { this.opK = k; this.op.classList.toggle('hide', !pr); this.op.classList.toggle('rdy', !left && !busy); this.op.innerHTML = `문 열기<small>${left ? `매대에 올릴 것 ${left}가지` : '다 채웠어요'}</small>`; } }
    // 기다리는 손님
    const see = new Set(); for (const c of s.queue) if (c.wait > 2.5) { see.add(c.id); let e = this.waits.get(c.id); if (!e) { e = $('<div class="wait"><i></i></div>'); this.fx.append(e); this.waits.set(c.id, e); } e.firstChild.style.width = Math.max(4, c.mood * 100) + '%'; e.classList.toggle('hot', c.mood < .45); at(e, W.project(c.x, 1.62, c.z)); } for (const [id, e] of this.waits) if (!see.has(id)) { e.remove(); this.waits.delete(id); }
    // 도움을 기다리는 손님과 바닥 얼룩: 누를 수 있는 표시
    const live = new Set(); for (const c of s.customers) if (c.ask) { live.add(c.id); let e = this.asks.get(c.id); if (!e) { const t = c.ask.kind === 'miss' ? `${P[c.ask.i].name} 있어요?` : '뭐 더 살까?'; e = $(`<div class="ask"><button aria-label="손님 돕기: ${t}"><span>${t}</span><i></i></button></div>`); e.firstChild.onclick = () => this.act.help(c.id); this.fx.append(e); this.asks.set(c.id, e); } e.classList.toggle('on', !!c.ask.on); e.querySelector('i').style.width = c.ask.on ? '100%' : Math.max(0, 1 - c.ask.t / ASK) * 100 + '%'; fit(e, W.project(c.x, 1.7, c.z), 1); } for (const [id, e] of this.asks) if (!live.has(id)) { e.remove(); this.asks.delete(id); }
    for (const q of s.mess) { let e = this.dirt.get(q.id); if (!e) { e = $(`<div class="ask dirt"><button aria-label="바닥 치우기">${IC.broom}</button></div>`); e.firstChild.onclick = () => this.act.clean(q.id); this.fx.append(e); this.dirt.set(q.id, e); } e.classList.toggle('on', m.cur && m.cur.mess === q.id || m.tasks.some(t => t.mess === q.id)); fit(e, W.project(q.x, .25, q.z), 1); } for (const [id, e] of this.dirt) if (!s.mess.some(q => q.id === id)) { e.remove(); this.dirt.delete(id); }
    // 튀김기: 거의 다 팔렸을 때만 단추가 뜸
    { const F = s.up.fry && (s.phase === 'prep' || s.phase === 'open') && (s.frying || s.hot <= 1), k = !F ? '' : s.frying ? 'on' : 'go'; if (!this.fr) { this.fr = $('<div class="ask hide"><button><span></span></button></div>'); this.fr.firstChild.onclick = () => this.act.fry(); this.fx.append(this.fr); } if (k !== this.frK) { this.frK = k; this.fr.classList.toggle('hide', !F); this.fr.classList.toggle('on', k === 'on'); this.fr.querySelector('span').textContent = k === 'on' ? '튀기러 가요' : '치킨 튀기기'; } if (F) fit(this.fr, W.project(L.micro.x, 1.55, L.micro.z + .26), k); }
    this.bubs = this.bubs.filter(b => { const c = b.id === 'm' ? m : s.customers.find(c => c.id === b.id); if ((b.l -= dt) <= 0 || !c) { b.e.remove(); return false; } fit(b.e, W.project(c.x, 1.75, c.z), 1); return true; });
    this.pops = this.pops.filter(p => { if ((p.l -= dt) > 0) return true; p.e.remove(); return false; });
    // 떠오르는 글자: 새로 뜬 것이 이미 떠 있는 것과 겹치면 그 아래로 내림(먼저 뜬 것은 계속 위로 올라가므로)
    this.pops.forEach((p, k) => { const o = W.project(p.x, p.y, p.z); if (!p.w) { p.w = p.e.firstChild.offsetWidth; p.h = p.e.firstChild.offsetHeight; for (let n = 0; n < 4; n++) { const q = this.pops.slice(0, k).find(q => Math.abs(q.sx - o.x) < (q.w + p.w) / 2 && o.y + p.up - q.sy < p.h + 2 && q.sy - o.y - p.up < q.h + 2); if (!q) break; p.up = q.sy + p.h + 4 - o.y; } } p.sx = Math.max(p.w / 2 + 6, Math.min(W.W - p.w / 2 - 6, o.x)); p.sy = o.y + p.up; at(p.e, { x: p.sx, y: p.sy }); });
    // 할 일 줄
    const c = m.cur, list = (c && c.type === 'shelf' ? [c.i] : []).concat(m.tasks.filter(t => t.type === 'shelf').map(t => t.i)), st = c && c.type === 'help' ? '손님 돕는 중' : c && c.type === 'clean' ? '바닥 치우는 중' : c && c.type === 'fry' ? '치킨 튀기는 중' : c && c.type === 'shelf' ? P[c.i].name + ({ toBack: ' 가지러 가요', toShelf: m.state === 'fill' ? ' 채우는 중' : ' 옮기는 중', toCount: ' 세어 보는 중' }[c.stage] || '') : c && c.type === 'counter' && (s.regs.m || s.queue.length) ? '계산 중' : ''; const key = list.join() + '|' + st;
    if (key !== this.tkKey) { this.tkKey = key; this.tk.classList.toggle('hide', !st && !list.length); this.tk.innerHTML = list.map((i, k) => `<button class="t ${k === 0 && c && c.type === 'shelf' ? 'cur' : ''}" data-i="${i}" aria-label="${P[i].name}"><img src="${this.icons[P[i].id]}" alt=""></button>`).join('') + `<span>${st}</span>`; this.tk.querySelectorAll('.t:not(.cur)').forEach(b => b.onclick = () => this.act.shelf(+b.dataset.i)); }
  }
  bump() { const c = this.e.querySelector('.cash'); c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); }
  destroy() { this.e.remove(); this.dock.remove(); this.fx.innerHTML = ''; }
}
export function banner(root, a, b) { const e = $(`<div class="banner"><b>${a}</b><span>${b}</span></div>`); root.append(e); setTimeout(() => e.remove(), 2600); }

// 길 건너 AI가 왜 놓쳤나 한 줄
export function rivalLine(sim) {
  const R = sim.rivalHist[sim.rivalHist.length - 1], w = sim.weather[sim.day]; let k = 0; R.miss.forEach((n, i) => { if (n > R.miss[k]) k = i; });
  if (R.invest) return `AI 가게도 ${j(EXTRA[sim.rivalMach].name, '을', '를')} 팔기 시작했어요. 기계값으로 ${won(R.invest)}원을 썼어요.`;
  if (R.ghost) return `AI 가게는 ${j(P[R.ghost.i].name, '이', '가')} 다 떨어졌는데 장부에 ${R.ghost.ledger}묶음이 남아 있어서 발주를 안 넣고 있어요.`;
  if (R.miss[k] >= 2 && (WEATHER[w].m[P[k].id] || 1) > 1.3) return `AI는 날씨를 몰라서 ${P[k].name} ${R.miss[k]}묶음을 못 팔았어요. 그 손님 일부가 우리 가게로 왔어요.`;
  if (R.crossIn >= 2) return `우리 가게를 나간 손님 ${R.crossIn}명이 AI 가게로 갔어요.`; return R.waste ? `AI 가게는 ${won(R.waste)}원어치를 버렸어요.` : 'AI 가게는 조용한 하루였어요.';
}
const about = n => '약 ' + swon(Math.round(n / 1000) * 1000);   // 어림값
// 오늘 왜 AI보다 덜 남겼나
function regretBox(sim, icons) {
  const r = sim.regret(); if (!r) return ''; const o = r.top, p = o && P[o.i], wn = { rain: '비가 와서', heat: '더워서', cold: '추워서' }[sim.st.weather];
  const t = !o ? '' : o.k === 'short' ? [`${j(p.name, '을', '를')} ${o.n}묶음 더 넣었다면`, o.poor ? '현금이 모자라 다 못 시켰어요' : o.ev ? '1+1이라 많이 찾았어요' : o.w ? `${wn} 많이 찾았어요` : '물건이 모자라 못 팔았어요'] : o.k === 'back' ? [`${j(p.name, '을', '를')} 매대에 올려 뒀다면`, o.saved ? `창고에 둔 채 ${o.n}묶음을 못 팔고 ${o.saved}묶음은 버렸어요` : `창고에 있는데 ${o.n}묶음을 못 팔았어요`] : o.k === 'left' ? [`${j(p.name, '을', '를')} ${o.n}묶음 덜 넣었다면`, '마지막 날 남아서 반값에 넘겼어요'] : o.k === 'waste' ? [`${j(p.name, '을', '를')} ${o.n}묶음 덜 넣었다면`, '남아서 버렸어요'] : ['줄을 더 빨리 계산했다면', `${o.n}명이 기다리다 갔어요`];
  return `<div class="box why" style="animation-delay:.2s"><h3>오늘은 AI보다 ${won(r.gap)}원 덜 남겼어요</h3>${o ? `<div class="j">${p ? `<img src="${icons[p.id]}" alt="">` : `<span class="q">${o.n}명</span>`}<div>${t[0]}<small>${t[1]}</small></div><b class="w p num">${about(o.won)}</b></div>${o.won > r.gap * 1.2 ? '<p>이것만 했어도 이길 수 있었어요.</p>' : ''}` : '<div style="opacity:.85">크게 아쉬운 건 없었어요. AI 가게에 손님이 더 많았어요.</div>'}</div>`;
}
export function dayEnd(root, sim, icons, onNext) {
  const s = sim.st, R = sim.rivalHist[sim.rivalHist.length - 1], js = sim.judge(s).slice(0, 3), me = sim.total(), ai = sim.total('rival'), mx = Math.max(Math.abs(me), Math.abs(ai), 1);
  const ln = (a, b, c = '') => `<div class="ln num ${c}"><span>${a}</span><span>${b}</span></div>`;
  const wb = regretBox(sim, icons); let mi = 0; s.miss.forEach((n, i) => { if (n > s.miss[mi]) mi = i; }); const mt = s.miss.reduce((a, b) => a + b, 0);
  const why = s.lost ? `손님 ${s.cust}명 중 ${s.lost}명이 길 건너로 갔어요. ` + (s.lostQueue >= s.lostEmpty ? '계산을 오래 기다렸어요.' : '찾는 물건이 없었어요.') : mt ? `빈손으로 간 손님은 없지만, 찾던 물건 ${mt}묶음은 못 샀어요.` : `손님 ${s.cust}명이 찾던 걸 모두 샀어요.`;
  const m2 = s.miss[mi] ? (s.missBack[mi] >= s.miss[mi] / 2 ? `${j(P[mi].name, '은', '는')} 창고에 있었는데 매대에 못 올려서 ${s.miss[mi]}묶음을 놓쳤어요.` : `${j(P[mi].name, '이', '가')} 모자라 ${s.miss[mi]}묶음을 놓쳤어요.`) : '';
  const e = $(`<div class="end"><div class="rc"><h2>${s.day + 1}일째 마감</h2><div class="d">모퉁이 편의점 · ${AREAS[sim.area].name} · ${WEATHER[s.weather].name}</div>${ln('매출', won(s.sales))}${s.extraSale ? ln('그중 커피·치킨', won(s.extraSale), 's') : ''}${ln('상품 원가', '−' + won(s.cogs), 's')}${s.waste ? ln(`버린 상품 ${s.wasteN}묶음`, '−' + won(s.waste), 'neg') : ''}${s.left ? ln('남은 물건 반값 정리', '−' + won(s.left), 'neg') : ''}${ln('본부 몫', '−' + won(s.royalty), 's')}${ln('임대료·전기료', '−' + won(s.fixed), 's')}${s.invest ? ln('투자', '−' + won(s.invest), 's') : ''}<div class="ln tot num"><span>오늘 남긴 돈</span><b class="${s.profit < 0 ? 'neg' : 'pos'}">${swon(s.profit)}</b></div>${ln('지금 현금', won(sim.cash))}<p style="margin-top:12px">${why}${m2 && !wb ? '<br>' + m2 : ''}${s.help || s.clean ? '<br>' + [s.help ? `손님을 도와 ${s.help}묶음 더 팔았어요.` : '', s.clean ? `바닥을 ${s.clean}번 치웠어요.` : ''].filter(Boolean).join(' ') : ''}</p></div>
  <div class="side"><div class="scr">${wb}<div class="box" style="animation-delay:.35s"><h3>내 발주 판단</h3>${js.length ? js.map(o => `<div class="j"><img src="${icons[P[o.i].id]}" alt=""><div>${P[o.i].name} ${o.t}<small>추천 ${o.r} → 내 발주 ${o.q}</small></div><b class="w num ${o.won > 0 ? 'p' : o.won < 0 ? 'n' : ''}">${Math.abs(o.won) >= 500 ? about(o.won) : ''}</b></div>`).join('') : '<div style="opacity:.85">추천대로 발주했어요. 날씨를 보고 고치면 AI와 차이가 나요.</div>'}</div>
  <div class="box" style="animation-delay:.55s"><h3>닷새 동안 남긴 돈</h3><div class="duel num"><span>나</span><div class="b me"><i></i></div><span>${swon(me)}</span><span>AI</span><div class="b ai"><i></i></div><span>${swon(ai)}</span></div><p>${rivalLine(sim)}</p></div></div>
  <button class="go in" style="animation-delay:.75s">${sim.finished ? '최종 결과 보기' : '내일 발주하러 가기'}</button></div></div>`);
  e.querySelector('.go').onclick = onNext; root.append(e); for (let k = 0; k < 9; k++) setTimeout(() => A.play('print'), k * 90); setTimeout(() => { const b = e.querySelectorAll('.b i'); b[0].style.width = Math.max(1, me / mx * 100) + '%'; b[1].style.width = Math.max(1, ai / mx * 100) + '%'; }, 900); return e;
}
export function grade(sim) { const me = sim.total(), ai = sim.total('rival'), r = (me - ai) / Math.max(120000, Math.abs(ai)); return r > .45 ? 'S' : r > .15 ? 'A' : r > 0 ? 'B' : r > -.35 ? 'C' : 'D'; }
export function final(root, sim, icons, { old, onHome, onRetry }) {
  const touch = !!navigator.share && matchMedia('(pointer:coarse)').matches, me = sim.total(), ai = sim.total('rival'), g = grade(sim), win = me > ai; let best = null; sim.hist.forEach(s => sim.judge(s).forEach(o => { if (o.won > 0 && (!best || o.won > best.won)) best = { ...o, d: s.day }; })); const sum = k => sim.hist.reduce((a, s) => a + s[k], 0), found = sim.hist.flatMap(s => s.found.map(f => ({ ...f, d: s.day }))), mx = Math.max(1, ...sim.hist.map(s => s.profit), ...sim.rivalHist.map(s => s.profit));
  const lines = []; if (best) lines.push([best.i, `가장 좋았던 판단: ${best.d + 1}일째 ${P[best.i].name}`, `추천 ${best.r} → 내 발주 ${best.q}`, about(best.won)]); if (found.length) lines.push([found[0].i, `실물을 세어 장부를 ${found.length}번 바로잡았어요`, `${P[found[0].i].name} 장부 ${found[0].before} → 실제 ${found[0].real}`, '']);
  const share = `STORE DUEL · ${AREAS[sim.area].name} ${g}등급\n${sim.hist.map((s, k) => s.profit >= sim.rivalHist[k].profit ? '🟩' : '🟧').join('')}\n나 ${swon(me)}원 · AI ${swon(ai)}원\nhttps://rustyhaa.github.io/store-duel/`, W0 = sum('waste'), rec = old == null ? '' : me > old ? ' · 최고 기록을 넘었어요' : ` · 최고 기록 ${swon(old)}원`;
  const e = $(`<div class="fin"><div class="gr"><div class="l">${g}</div><h2>${win ? `AI보다 ${won(me - ai)}원<br>더 남겼어요` : `AI가 ${won(ai - me)}원<br>더 남겼어요`}</h2><p>${AREAS[sim.area].name}에서 닷새${rec}</p></div><div class="side"><div class="scr"><div class="box"><h3>하루마다 남긴 돈</h3><div class="days">${sim.hist.map((s, k) => `<div data-d="${k + 1}일"><i class="a" style="height:${Math.max(0, s.profit / mx * 100)}%"></i><i class="z" style="height:${Math.max(0, sim.rivalHist[k].profit / mx * 100)}%"></i></div>`).join('')}</div></div>
  <div class="box">${lines.map(l => `<div class="j"><img src="${icons[P[l[0]].id]}" alt=""><div>${l[1]}<small>${l[2]}</small></div><b class="w p num">${l[3]}</b></div>`).join('')}<p style="${lines.length ? '' : 'margin-top:0'}">손님 ${sum('cust')}명 중 ${sum('lost')}명을 놓쳤고, ${W0 ? won(W0) + '원어치를 버렸어요' : '버린 물건은 없었어요'}. AI는 장부가 틀려도 모르고, 비가 와도 우산을 더 시키지 않아요. 그 틈이 점장의 자리예요.</p></div></div><div class="acts2"><button class="sh">${touch ? '결과 보내기' : '결과 복사'}</button><button class="rt">다시 하기</button><button class="go hm">다른 상권</button></div></div></div>`);
  e.querySelector('.hm').onclick = onHome; e.querySelector('.rt').onclick = onRetry; e.querySelector('.sh').onclick = ev => { const b = ev.currentTarget; if (touch) return navigator.share({ text: share }).catch(() => { }); Promise.resolve(navigator.clipboard && navigator.clipboard.writeText(share)).then(() => { b.textContent = '복사했어요'; }, () => { b.textContent = '복사가 막혀 있어요'; }); }; root.append(e); setTimeout(() => A.play('stamp'), 420); return e;
}
