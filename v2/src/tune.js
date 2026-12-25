// ===== 화질 자동 조절. 기기 속도를 재서 한 단계씩 낮추고, 낮춰도 안 빨라지면 되돌림 =====
// 단계: [화질, 해상도 배율]
export const LEVELS = [['high', 1], ['mid', 1], ['low', 1], ['low', .75]];
const KEEP = 14 * 864e5;   // 맞춘 화질을 기억하는 기간. 지나면 처음부터 다시 재서, 한때 느렸던 기기가 계속 낮은 화질에 머물지 않게 함
export const recall = (o, now, first) => o && LEVELS[o.lv] && now - o.at >= 0 && now - o.at < KEEP ? { lv: o.lv, off: !!o.off } : { lv: first, off: false };   // off: 낮춰도 소용없던 기기라 다시 재지 않음
export class Tuner {
  constructor({ lv, off }) { this.lv = lv; this.from = null; this.off = off; this.rest(2.5); }
  rest(s) { this.hold = s; this.t = this.n = this.bad = 0; }   // 켠 직후·장면이 바뀐 직후의 잠깐 멈칫은 세지 않음
  frame(raw) {   // 단계를 바꿔야 하면 새 단계, 아니면 null
    if (this.off || !(raw > 0) || raw >= .5) return null; if (this.hold > 0) { this.hold -= raw; return null; }
    this.t += raw; this.n++; if (this.t < 2) return null; const f = this.n / this.t, w = this.from; this.t = this.n = 0; this.from = null;
    // 낮췄는데 그대로면 기기가 느린 게 아니라 화면이 초당 30장으로 묶인 것(절전 모드 등) → 원래 화질로
    if (w && f >= 26 && f < w.f * 1.12) { this.off = true; return this.lv = w.lv; }
    if (f >= 34) { this.bad = 0; return null; } if (f >= 22 && ++this.bad < 2) return null;   // 살짝 느린 정도는 두 번 이어져야 낮춤
    const to = this.lv + 1; this.bad = 0; if (to >= LEVELS.length || to === 3 && f >= 26) return null;
    this.from = { lv: this.lv, f }; this.lv = to; this.rest(1); return to;
  }
}
