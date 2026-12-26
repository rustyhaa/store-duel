// 발주에 필요한 정보가 화면에 정말 보이는지. 봇은 원가를 속으로 알고 발주해서 화면에 값이 빠져도 못 거름 → 사람 눈에 보이는 글자만 읽어 규칙의 값과 견줌
// 상품마다: 1묶음 원가, 이익, 이 상품 발주 금액, 며칠 팔 수 있나, 어제 판매, 장부, 추천, 어제 놓치거나 버린 것.  합계 = 상품별 금액의 합.  글자 겹침·잘림도 봄
const { chromium } = require('playwright'), path = require('path'), url = 'file://' + path.resolve(process.argv[2] || path.join(__dirname, '../index.html'));   // 다른 빌드를 재려면: node tools/info_test.cjs <파일>
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } }); let bad = 0;
  await p.goto(url + '?q=low&seed=n7'); await p.waitForFunction(() => window.__sd); await p.evaluate(() => { window.__manual = 1; }); await p.click('.title .go');
  const read = () => p.evaluate(() => {
    const s = __sd.sim, P = __sd.P, o = [], won = n => n.toLocaleString('ko-KR'), last = s.hist[s.hist.length - 1], rec = s.recommendAll(), port = innerHeight > innerWidth;
    const seen = e => { let t = ''; const w = document.createTreeWalker(e, 4); while (w.nextNode()) { const q = w.currentNode.parentElement; if (q.offsetWidth && getComputedStyle(q).visibility !== 'hidden') t += w.currentNode.textContent + ' '; } return t.replace(/\s+/g, ' '); };
    let sum = 0; const rows = [...document.querySelectorAll('.row')], R = document.querySelector('.rows').getBoundingClientRect(); let hid = 0;
    rows.forEach((r, i) => {
      const p = P[i], t = seen(r), n = +r.querySelector('.st b').textContent, c = p.cost * 5; sum += n * c; const need = (k, x) => { if (!t.includes(x)) o.push(`${p.name}: ${k} 없음(${x})`); };
      need('원가', won(c)); need('이익', '+' + won((p.price - p.cost) * 5 * .7)); if (n) need('발주 금액', won(n * c)); if (p.life === 1) need('기한', '하루'); else if (p.life) need('기한', p.life + '일');
      const v = [...r.querySelectorAll('.v')].map(x => x.textContent); if (v.join() !== [last ? last.sold[i] : '−', s.inv[i].ledger, rec[i]].join()) o.push(p.name + ': 어제·장부·추천 틀림 ' + v);
      if (last && last.miss[i]) { const back = Math.min(last.miss[i], last.missBack[i]); need('놓친 까닭', back > last.miss[i] - back ? '못 꺼냈어요' : '모자'); } else if (last && last.wasteP[i]) need('버린 양', '버렸어요');
      const box = [...r.querySelectorAll('.nm b,.nm small,.ns .v,.ns em,.st button,.st b,.st small')].filter(x => x.offsetWidth && x.textContent).map(x => { const g = document.createRange(); g.selectNodeContents(x); return [x, g.getBoundingClientRect()]; });
      for (let a = 0; a < box.length; a++) for (let z = a + 1; z < box.length; z++) { const A = box[a][1], Z = box[z][1]; if (A.left < Z.right - .5 && Z.left < A.right - .5 && A.top < Z.bottom - 5 && Z.top < A.bottom - 5) o.push(`${p.name}: 겹침 "${box[a][0].textContent}"/"${box[z][0].textContent}"`); }
      const q = r.getBoundingClientRect(); if (q.bottom > R.bottom + 2) hid++;
    });
    if (hid && port && innerHeight >= 640) o.push('안 보이는 상품 ' + hid); if (hid && !document.querySelector('.more.on')) o.push('가려진 상품 안내 없음');
    if (!seen(document.querySelector('.night')).includes(won(sum))) o.push('합계가 상품별 금액의 합과 다름 ' + won(sum)); if (!seen(document.querySelector('.rh')).includes('5개')) o.push('1묶음이 몇 개인지 없음'); if (!seen(document.querySelector('.rm')).includes(`창고 ${s.stored([...document.querySelectorAll('.st b')].map(x => +x.textContent))}/${s.room}`)) o.push('창고 자리 없음'); if (last && (document.querySelectorAll('.up1').length !== 7 || ![...document.querySelectorAll('.gt,.up1')].some(x => x.offsetHeight >= 40))) o.push('투자 칸'); if (last) for (const k of ['coffee2', 'fry']) if (!/하루 [\d,]+쯤 남아요/.test(document.querySelector(`.up1[data-k=${k}]`).textContent)) o.push('기계가 남기는 돈 없음'); if (last) { const ep = P[s.promo[s.day]], er = rows[ep.i]; if (!seen(er).includes('1+1') || !seen(er).includes(Math.round(s.demand(ep, s.forecast[s.day].w)) + '묶음')) o.push('1+1 안내 없음'); if (!seen(document.querySelector('.nh')).includes(ep.name)) o.push('1+1 머리글 없음'); } P.forEach((p, i) => { if (!p.cold && s.promo[s.day] !== i && !seen(rows[i]).includes((n => n > p.cap ? `창고 ${n - p.cap}` : `매대 ${n}/${p.cap}`)(s.inv[i].ledger + +rows[i].querySelector('.st b').textContent))) o.push('매대·창고 표시 틀림 ' + p.name); });
    if (!last && !seen(document.querySelector('.night')).includes('매일 밤 임대료·전기료 80,000원')) o.push('임대료 안내 없음');
    if (/[$][{]|undefined|NaN/.test(document.body.innerText)) o.push('코드 글자가 그대로 보임'); const fw = s.forecast[s.day].w, wl = seen(document.querySelector('.wl'));
    if (['rain', 'heat', 'cold'].includes(fw)) for (const id of { rain: ['umb', 'ramen', 'ice'], heat: ['ice', 'cola', 'ramen'], cold: ['ramen', 'coffee', 'ice'] }[fw]) { const p = P.find(p => p.id === id), n = Math.max(1, Math.round(s.demand(p, fw))); if (!wl.includes(p.name + ' ' + n)) o.push('날씨에 찾는 양 없음 ' + p.name); }
    for (const x of document.querySelectorAll('.nf .m,.nh,.wl,.rh')) for (const e of x.querySelectorAll('b,small,h2,span')) { const q = e.getBoundingClientRect(); if (q.width && (q.right > innerWidth - 6 || q.left < 0)) o.push('화면 끝에 닿음 "' + e.textContent.slice(0, 12) + '"'); }
    return o;
  });
  const sizes = [[320, 568], [360, 640], [375, 667], [384, 690], [390, 844], [412, 915], [600, 960], [640, 360], [667, 375], [736, 414], [844, 390], [932, 430], [768, 1024], [820, 1180], [1024, 768], [1280, 720], [1366, 768], [1920, 1080]];
  for (let d = 0; d < 5; d++) {
    await p.evaluate(() => { for (let i = 0; i < 40; i++) __sd.tick(.05); }); await p.waitForTimeout(650);
    if (d !== 2 && d !== 3) { if (d) for (const k of [4, 10]) for (let n = 0; n < 6; n++) await p.locator('.row').nth(k).locator('.st button').nth(1).click(); for (const [w, h] of sizes) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(60); const o = await read(); if (o.length) { bad += o.length; console.log(`${d + 1}일째 ${w}x${h}`, [...new Set(o)].slice(0, 6).join(' | ')); } } await p.setViewportSize({ width: 1280, height: 720 }); }
    await p.click('.nf .go'); await p.evaluate(d => { __sd.sim.autoOpen = true; let c = 0; while (c++ < 12000 && __sd.scene === 'day') { const s = __sd.sim, m = s.manager; if (c % 50 === 0 && !m.tasks.length && !(m.cur && m.cur.type === 'shelf') && !s.queue.length) { const q = __sd.P.filter(x => (d || x.id !== 'rice') && s.inv[x.i].back.length && s.inv[x.i].shelf.length < x.cap).sort((a, b) => s.inv[a.i].shelf.length - s.inv[b.i].shelf.length)[0]; if (q) __sd.tapShelf(q.i); } __sd.tick(.05); } }, d); await p.waitForTimeout(300); if (d < 4) await p.click('.end .go');
  }
  console.log(bad ? `문제 ${bad}건` : `${sizes.length}가지 크기 × 3일 모두 정상`); await b.close();
})();
