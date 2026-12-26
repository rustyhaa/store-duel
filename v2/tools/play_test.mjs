// 브라우저에서 처음부터 끝까지 실제로 눌러 보는 시험.
// 쓰는 법: node tools/play_test.mjs [상권=home] [시드=t1] [가로=1280] [세로=720] [화질=low] [사진 저장 폴더]
import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'; import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const [area = 'home', seed = 't1', W = 1280, H = 720, q = 'low', out = ''] = process.argv.slice(2), file = path.join(path.dirname(fileURLToPath(import.meta.url)), '../index.html');
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), touch = +W < 1000;
const c = await b.newContext({ viewport: { width: +W, height: +H }, hasTouch: touch }), p = await c.newPage(), bad = [], log = [];
p.on('pageerror', e => bad.push('오류 ' + e.stack.slice(0, 300))); p.on('console', m => { if (m.type() === 'error') bad.push('콘솔 ' + m.text().slice(0, 200)); });
await p.goto(`file://${file}?seed=${seed}&q=${q}`); await p.waitForFunction(() => window.__sd, null, { timeout: 60000 }); await p.evaluate(() => { window.__manual = 1; }); await p.waitForTimeout(900);
const press = (x, y) => touch ? p.touchscreen.tap(x, y) : p.mouse.click(x, y), click = s => touch ? p.tap(s) : p.click(s);
const shot = async n => { if (!out) return; await p.evaluate(() => { __sd.tick(.03); __sd.world.render(); }); await p.waitForTimeout(350); await p.screenshot({ path: `${out}/${area}_${W}x${H}_${n}.png` }); };
const check = (ok, m) => { if (!ok) bad.push('실패 ' + m); };
// 화면 밖으로 나가거나 서로 겹친 글자가 있는지
const fit = async n => { const r = await p.evaluate(() => { const o = []; for (const e of document.querySelectorAll('#ui button,#ui h1,#ui h2,.pill')) { const b = e.getBoundingClientRect(); if (!b.width || e.closest('.rows,.end,.fin,.grow,.tag')) continue; if (b.left < -1 || b.right > innerWidth + 1 || b.top < -1 || b.bottom > innerHeight + 1) o.push((e.className || e.tagName) + ' ' + Math.round(b.left) + ',' + Math.round(b.top) + '~' + Math.round(b.right) + ',' + Math.round(b.bottom)); } return o; }); r.forEach(x => bad.push(`${n} 화면 밖: ${x}`)); };
await p.evaluate(() => { for (let k = 0; k < 20; k++) __sd.tick(.05); }); await fit('시작'); await shot('0_title');
await click(`.area[data-k=${area}]`); await click('.go'); let done = '';
for (let d = 0; d < 5; d++) {
  await p.evaluate(() => { for (let k = 0; k < 60; k++) __sd.tick(.05); }); check(await p.evaluate(() => __sd.scene) === 'night', `${d + 1}일째 밤 화면`); await p.waitForTimeout(650); await fit('발주');
  // 예보를 보고 추천을 고침: 실제 + 버튼
  const plus = await p.evaluate(() => { const s = __sd.sim, w = s.forecast[s.day]; return w.p < .6 ? [] : { rain: ['umb', 'umb', 'umb', 'ramen'], heat: ['ice', 'ice', 'cola', 'cola'], cold: ['coffee', 'coffee', 'ramen'] }[w.w] || []; });
  if (d) { const up = p.locator('.up1[data-k=cart]'); if (await up.isEnabled() && await p.evaluate(() => __sd.sim.cash > 230000)) { const gt = p.locator('.gt'), fold = await gt.isVisible(); if (fold) await gt.click(); await up.click(); if (!(await p.evaluate(() => __sd.sim.up.cart))) bad.push('카트를 눌렀는데 안 사짐'); const al = p.locator('.up1[data-k=alba]'); if (!(await p.evaluate(() => __sd.sim.up.alba))) { await al.click(); if (!(await p.evaluate(() => __sd.sim.up.alba))) bad.push('알바를 눌렀는데 안 됨'); if (d === 2) { await al.click(); if (await p.evaluate(() => __sd.sim.up.alba)) bad.push('알바가 안 꺼짐'); } } if (fold) await gt.click(); } }
  for (const id of plus) { const i = await p.evaluate(id => __sd.P.findIndex(x => x.id === id), id); await p.locator('.row').nth(i).locator('.st button').nth(1).click(); }
  await shot(`${d + 1}a_night`); const cash0 = await p.evaluate(() => __sd.sim.cash); await click('.nf .go'); check(await p.evaluate(() => __sd.scene) === 'day', '발주 보내기');
  let snap = 0, help = 0, helpMiss = 0, taps = 0, missTap = 0, maxIn = 0;
  for (let g = 0; g < 900; g++) {
    const o = await p.evaluate(() => {
      for (let k = 0; k < 8; k++) if (__sd.scene === 'day') __sd.tick(.05); const s = __sd.sim; if (__sd.scene !== 'day') return { end: 1 };
      const m = s.manager, busy = m.cur && m.cur.type === 'shelf', need = __sd.P.filter(p => s.inv[p.i].back.length && s.inv[p.i].shelf.length < (s.phase === 'prep' ? p.cap : 4)).sort((a, b) => s.inv[a.i].shelf.length - s.inv[b.i].shelf.length), gh = __sd.P.filter(p => !s.inv[p.i].shelf.length && !s.inv[p.i].back.length && s.book(p.i) > 0);
      const at = i => { const sb = document.querySelectorAll('.strip button')[i].getBoundingClientRect(); if (sb.width) return { x: sb.x + sb.width / 2, y: sb.y + sb.height / 2, i }; const b = __sd.L.bays[__sd.P[i].id], q = __sd.world.project(b.x + b.fx * .4, b.kind === 'chest' ? .8 : b.kind === 'cooler' || b.kind === 'open' ? 1.3 : .7, b.z + b.fz * .4); return { x: q.x, y: q.y, i }; }, cnt = __sd.world.project(__sd.L.counter.x0 + .2, .9, 3.5), inn = s.customers.filter(c => c.inside).length;
      let act = null; if (!s.up.alba && s.queue.length >= 2 && !busy && !(m.cur && m.cur.type === 'counter')) act = { x: cnt.x, y: cnt.y, i: -1 }; else if (!busy && !m.tasks.length && !s.regs.m && s.queue.length < 2 && s.t < 22 * 60) { const t = need[0] || gh[0]; if (t) act = at(t.i); }
      if (act) { const el = document.elementFromPoint(act.x, act.y); act.cover = !!(el && el.closest('.ask')); }   // 손님 말풍선에 가린 매대는 말풍선이 눌리는 게 맞음
      return { act, t: s.t / 60, inn, cust: s.customers.length, found: !!document.querySelector('.found'), disc: !!document.querySelector('.dis button'), q: s.queue.length };
    });
    if (o.end) break; if (await p.evaluate(() => __sd.sim.phase === 'prep' && !__sd.sim.toFill.length && !__sd.sim.manager.cur && !__sd.sim.manager.tasks.length)) { await fit('새벽'); await shot(`${d + 1}b0_open`); await click('.opn'); check(await p.evaluate(() => __sd.sim.phase === 'open'), '문 열기'); continue; } maxIn = Math.max(maxIn, o.inn);
    if (o.act) { const before = await p.evaluate(() => { const m = __sd.sim.manager; return m.tasks.length + (m.cur ? m.cur.type : ''); }); await press(o.act.x, o.act.y); taps++; const after = await p.evaluate(() => { const m = __sd.sim.manager; return { k: m.tasks.length + (m.cur ? m.cur.type : ''), i: (m.tasks.at(-1) || m.cur || {}).i }; }); if (o.act.i >= 0 && after.i !== o.act.i && !o.act.cover) { missTap++; bad.push(`${d + 1}일째 ${o.act.i}번 매대를 눌렀는데 ${after.i}번이 눌림`); } }
    { const a = p.locator('.ask:not(.on) button').first(); if (!o.act && await a.count()) { const b = await a.boundingBox(); if (b) { const n = await p.evaluate(() => __sd.sim.manager.tasks.length + __sd.sim.customers.filter(c => c.ask && c.ask.on).length); const oh = await a.evaluate(e => e.offsetHeight).catch(() => 40); if (oh < 40) bad.push('도움 표시가 작음 ' + oh); await press(b.x + b.width / 2, b.y + b.height / 2); help++; if (await p.evaluate(() => __sd.sim.manager.tasks.length + __sd.sim.customers.filter(c => c.ask && c.ask.on).length) <= n) helpMiss++; if (help === 3) await shot(`${d + 1}b2_help`); } } }
    if (o.disc && o.t > 20.2) { const n = p.locator('.dis button').first(); if (await n.count()) { await n.click({ timeout: 1500 }).catch(() => { bad.push('할인 버튼이 안 눌림'); }); } }
    if (o.found && snap < 9) { snap = 9; await shot(`${d + 1}c_found`); } if (snap === 0 && o.inn >= 3 && o.t > 8) { snap = 1; await fit('낮'); await shot(`${d + 1}b_day`); } if (snap === 1 && o.t > 18.8 && o.inn >= 3) { snap = 2; await shot(`${d + 1}d_eve`); }
  }
  check(await p.evaluate(() => __sd.scene) === 'end', `${d + 1}일째 마감 화면`); await p.waitForTimeout(out ? 2300 : 200); await shot(`${d + 1}e_end`);
  check(await p.evaluate(() => __sd.sim.inv.every(v => v.ledger >= 0)), '장부가 음수');
  const s = await p.evaluate(() => { const s = __sd.sim, t = s.st; return { w: t.weather, cust: t.cust, lost: t.lost, profit: Math.round(t.profit), cash: Math.round(s.cash), ai: Math.round(s.rivalHist.at(-1).profit), found: t.found.length, bust: s.bankrupt }; }); log.push({ day: d + 1, ...s, order: cash0 - await p.evaluate(() => 0), taps, missTap, help, helpMiss, maxIn });
  if (d === 1 && !s.bust) { await p.locator('.end .go').scrollIntoViewIfNeeded(); await click('.end .go'); // 저장 → 새로고침 → 이어 하기
    const cash = await p.evaluate(() => __sd.sim.cash); await p.reload(); await p.waitForFunction(() => window.__sd, null, { timeout: 60000 }); await p.evaluate(() => { window.__manual = 1; }); await p.waitForTimeout(900); await click('.title .ghost'); check(await p.evaluate(() => __sd.sim.cash) === cash && await p.evaluate(() => __sd.sim.day) === 2, '이어 하기'); continue; }
  await p.locator('.end .go').scrollIntoViewIfNeeded(); await click('.end .go'); if (s.bust) { done = '파산'; await p.waitForTimeout(300); await shot('9_bust'); break; }
}
await p.waitForTimeout(out ? 1200 : 200); if (!done) { check(await p.evaluate(() => __sd.scene) === 'final', '최종 결과 화면'); await shot('9_final'); done = await p.evaluate(() => document.querySelector('.gr').innerText.replace(/\n+/g, ' ')); }
console.table(log.map(({ order, ...x }) => x)); console.log(area, seed, `${W}x${H}`, done); console.log(bad.length ? '문제 ' + bad.length + '건\n' + [...new Set(bad)].join('\n') : '문제 없음'); await b.close(); process.exit(bad.length ? 1 : 0);
