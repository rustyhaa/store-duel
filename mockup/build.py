"""화면 시안(껍데기) SVG 생성기. 로직 없음, 보여 주기용.
python3 mockup/build.py → mockup/screen1~3.svg
"""
import random, pathlib
from xml.sax.saxutils import escape

OUT = pathlib.Path(__file__).resolve().parent
W, H = 1920, 1080
FONT = "'Noto Sans CJK KR','Noto Sans KR','Apple SD Gothic Neo','Malgun Gothic',sans-serif"
BG, PANEL, PANEL2, LINE = "#0d1117", "#161b22", "#1c232c", "#2d3640"
TXT, MUTED, DIM = "#e6edf3", "#8b98a5", "#55606b"
ME, AI, WARN, BAD, BLUE = "#3fb950", "#f0883e", "#d29922", "#f85149", "#58a6ff"
CUST = "#c9d1d9"


class S:
    def __init__(s):
        s.o = []

    def add(s, x):
        s.o.append(x)

    def rect(s, x, y, w, h, fill=PANEL, stroke=None, rx=6, sw=1, op=1, dash=None):
        st = f' stroke="{stroke}" stroke-width="{sw}"' if stroke else ""
        if dash:
            st += f' stroke-dasharray="{dash}"'
        s.add(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" fill-opacity="{op}"{st}/>')

    def text(s, x, y, t, size=16, fill=TXT, w=400, anchor="start", op=1):
        s.add(f'<text x="{x}" y="{y}" font-family="{FONT}" font-size="{size}" font-weight="{w}" fill="{fill}" '
              f'text-anchor="{anchor}" fill-opacity="{op}">{escape(t)}</text>')

    def circle(s, cx, cy, r, fill, stroke=None, sw=2, op=1):
        st = f' stroke="{stroke}" stroke-width="{sw}"' if stroke else ""
        s.add(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{fill}" fill-opacity="{op}"{st}/>')

    def line(s, x1, y1, x2, y2, c=LINE, w=1, dash=None, op=1):
        d = f' stroke-dasharray="{dash}"' if dash else ""
        s.add(f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{c}" stroke-width="{w}" stroke-opacity="{op}"{d}/>')

    def path(s, d, stroke, w=2, fill="none", dash=None, op=1):
        ds = f' stroke-dasharray="{dash}"' if dash else ""
        s.add(f'<path d="{d}" stroke="{stroke}" stroke-width="{w}" fill="{fill}" fill-opacity="{op}" stroke-linejoin="round"{ds}/>')

    def button(s, x, y, w, h, label, primary=False, size=18):
        s.rect(x, y, w, h, ME if primary else PANEL2, None if primary else LINE, rx=8)
        s.text(x + w / 2, y + h / 2 + size * 0.36, label, size, "#0d1117" if primary else TXT, 700, "middle")

    def svg(s):
        return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">'
                f'<rect width="{W}" height="{H}" fill="{BG}"/>' + "".join(s.o) + "</svg>")


def stars(s, x, y, n, of=3):
    for i in range(of):
        s.text(x + i * 22, y, "★", 20, WARN if i < n else DIM)


def brand(s):
    s.text(40, 46, "STORE DUEL", 22, ME, 800)
    s.text(196, 46, "길 건너 AI 점장", 18, MUTED, 500)


# ---------------------------------------------------------------- 화면 1
def screen1():
    s = S()
    brand(s)
    s.text(60, 120, "어디에 문을 여시겠어요?", 40, TXT, 800)
    s.text(60, 158, "상권이 곧 난이도입니다. 길 건너에는 같은 조건의 AI 점장이 이미 문을 열었습니다.", 19, MUTED)

    # 지도
    mx, my, mw, mh = 60, 190, 1120, 830
    s.rect(mx, my, mw, mh, "#0f151c", LINE, rx=12)
    for i in range(1, 8):  # 도로
        s.line(mx + i * mw / 8, my, mx + i * mw / 8, my + mh, "#1f2933", 10)
    for j in range(1, 6):
        s.line(mx, my + j * mh / 6, mx + mw, my + j * mh / 6, "#1f2933", 10)
    s.line(mx, my + mh * 0.5, mx + mw, my + mh * 0.5, "#27323d", 22)  # 큰 길
    s.line(mx + mw * 0.625, my, mx + mw * 0.625, my + mh, "#27323d", 22)
    rnd = random.Random(7)
    zones = [  # (구역 x0,y0,x1,y1 in grid, 색, 블록 모양)
        ((0, 0, 3, 3), "#1b2a22", "apt"),     # 주거지
        ((5, 0, 8, 3), "#1b2433", "office"),  # 오피스가
        ((0, 3, 3, 6), "#262033", "uni"),     # 대학가
        ((5, 3, 8, 6), "#2a2219", "station"),  # 역세권
    ]
    cw, ch = mw / 8, mh / 6
    for (gx0, gy0, gx1, gy1), col, kind in zones:
        for gx in range(gx0, gx1):
            for gy in range(gy0, gy1):
                bx, by = mx + gx * cw + 12, my + gy * ch + 12
                bw, bh = cw - 24, ch - 24
                s.rect(bx, by, bw, bh, col, rx=4)
                if kind == "apt":
                    for k in range(3):
                        s.rect(bx + 10 + k * (bw - 20) / 3, by + 12, (bw - 20) / 3 - 8, bh - 24, "#24392d", rx=2)
                elif kind == "office":
                    s.rect(bx + 14, by + 10, bw * 0.4, bh - 20, "#263349", rx=2)
                    s.rect(bx + bw * 0.55, by + 22, bw * 0.32, bh - 34, "#22304a", rx=2)
                elif kind == "uni":
                    s.rect(bx + 8, by + 8, bw - 16, bh - 16, "#1f2a1f", rx=10)
                    s.rect(bx + bw * 0.3, by + bh * 0.3, bw * 0.4, bh * 0.4, "#322a45", rx=2)
                else:
                    s.rect(bx + 8, by + 8, bw - 16, bh - 16, "#2d2418", rx=2)
    for gx in (3, 4):  # 상권 사이 일반 블록
        for gy in range(6):
            bx, by = mx + gx * cw + 12, my + gy * ch + 12
            s.rect(bx, by, cw - 24, ch - 24, "#161d24", rx=4)
            s.rect(bx + 14, by + 14, (cw - 24) * 0.45, ch - 52, "#1b232b", rx=2)
    # 지하철 표시
    s.circle(mx + cw * 7.5, my + ch * 5.5, 26, "#2a2219", WARN, 3)
    s.text(mx + cw * 7.5, my + ch * 5.5 + 7, "역", 18, WARN, 700, "middle")

    def pin(x, y, label, sub, col, sel=False, locked=False):
        if sel:
            s.circle(x, y, 46, col, op=0.15)
            s.circle(x, y, 30, col, op=0.25)
        s.circle(x, y, 16, col if not locked else DIM, "#0d1117", 4)
        s.rect(x - 90, y + 26, 180, 54, "#0d1117", col if not locked else DIM, rx=8, sw=2 if sel else 1, op=0.92)
        s.text(x, y + 50, label, 19, TXT if not locked else MUTED, 700, "middle")
        s.text(x, y + 71, sub, 14, MUTED, 400, "middle")

    pin(mx + cw * 1.5, my + ch * 1.4, "주거지", "쉬움 · 저녁·주말 강함", ME)
    pin(mx + cw * 6.5, my + ch * 1.4, "오피스가", "보통 · 점심 폭발", BLUE, sel=True)
    pin(mx + cw * 1.5, my + ch * 4.4, "대학가", "보통 · 심야·시험 기간", "#a371f7")
    pin(mx + cw * 6.5, my + ch * 4.2, "역세권", "어려움 · 준비 중", WARN, locked=True)

    # 오른쪽 카드
    px, py, pw = 1230, 190, 630
    s.rect(px, py, pw, 830, PANEL, LINE, rx=12)
    s.text(px + 32, py + 52, "오피스가", 34, TXT, 800)
    stars(s, px + 200, py + 50, 2)
    s.text(px + 32, py + 88, "평일 점심 한 시간에 하루 장사의 3분의 1이 몰립니다.", 18, MUTED)
    rows = [("하루 손님", "약 620명", "주말엔 절반 아래"),
            ("피크", "11:40 ~ 12:50", "계산대 하나로는 줄이 섭니다"),
            ("강한 상품", "도시락 · 컵커피 · 샐러드", ""),
            ("함정", "금요일 저녁부터 급감", "주말 도시락은 거의 폐기")]
    y = py + 140
    for k, v, sub in rows:
        s.line(px + 32, y - 28, px + pw - 32, y - 28, LINE)
        s.text(px + 32, y, k, 17, MUTED)
        s.text(px + 190, y, v, 20, TXT, 700)
        if sub:
            s.text(px + 190, y + 26, sub, 15, MUTED)
        y += 72
    # 5일 예보
    s.text(px + 32, y + 10, "이번 판 5일 예보", 17, MUTED)
    days = [("월", "맑음", "#e3b341"), ("화", "맑음", "#e3b341"), ("수", "비", BLUE), ("목", "흐림", MUTED), ("금", "맑음", "#e3b341")]
    for i, (d, w, c) in enumerate(days):
        bx = px + 32 + i * 114
        s.rect(bx, y + 28, 102, 92, PANEL2, LINE, rx=8)
        s.text(bx + 51, y + 58, d, 17, MUTED, 500, "middle")
        if w == "비":
            for k in range(4):
                s.line(bx + 34 + k * 11, y + 74, bx + 28 + k * 11, y + 92, BLUE, 3)
        elif w == "흐림":
            s.circle(bx + 44, y + 84, 11, MUTED, op=0.7)
            s.circle(bx + 58, y + 82, 13, MUTED, op=0.7)
        else:
            s.circle(bx + 51, y + 83, 11, c)
        s.text(bx + 51, y + 112, w, 14, c, 500, "middle")
    y += 160
    s.rect(px + 32, y, pw - 64, 92, "#13261a", "#23432c", rx=10)
    s.text(px + 56, y + 38, "오늘의 판 · 12월 16일 시나리오", 17, ME, 700)
    s.text(px + 56, y + 70, "같은 날 같은 상권을 고른 점장은 모두 같은 날씨·사건을 겪습니다.", 16, MUTED)
    y += 120
    s.text(px + 32, y + 6, "어제 오피스가에서 AI를 이긴 점장", 17, MUTED)
    s.text(px + pw - 32, y + 10, "38%", 30, TXT, 800, "end")
    s.rect(px + 32, y + 26, pw - 64, 10, PANEL2, rx=5)
    s.rect(px + 32, y + 26, (pw - 64) * 0.38, 10, ME, rx=5)
    s.button(px + 32, py + 830 - 96, pw - 64, 64, "이 상권에 문 열기", primary=True, size=22)
    (OUT / "screen1.svg").write_text(s.svg(), encoding="utf-8")


# ---------------------------------------------------------------- 화면 2
def shelf(s, x, y, w, h, label, fill_ratio, col, horizontal=True, empty_alert=False, rnd=None):
    s.rect(x, y, w, h, "#1a222b", BAD if empty_alert else "#33404c", rx=3, sw=2 if empty_alert else 1)
    n = max(4, int((w if horizontal else h) / 16))
    for i in range(n):
        filled = (rnd.random() < fill_ratio) if rnd else (i < n * fill_ratio)
        if horizontal:
            cx, cy, cw_, ch_ = x + 3 + i * (w - 6) / n, y + 4, (w - 6) / n - 2, h - 8
        else:
            cx, cy, cw_, ch_ = x + 4, y + 3 + i * (h - 6) / n, w - 8, (h - 6) / n - 2
        s.rect(cx, cy, cw_, ch_, col if filled else "#11171d", rx=1, op=0.85 if filled else 1)
    if label:
        if horizontal:
            s.text(x + w / 2, y - 7, label, 13, MUTED, 500, "middle")
        else:
            s.add(f'<text x="{x - 8}" y="{y + h / 2}" font-family="{FONT}" font-size="13" fill="{MUTED}" '
                  f'text-anchor="middle" transform="rotate(-90 {x - 8} {y + h / 2})">{escape(label)}</text>')


def store(s, x0, y0, w, h, mirror, rnd, who):
    """mirror=False: 문이 오른쪽(내 가게), True: 문이 왼쪽(AI 가게)"""
    def X(x, ww=0):  # 좌우 반전 좌표
        return x0 + (w - (x - x0) - ww) if mirror else x
    col = ME if not mirror else AI
    s.rect(x0, y0, w, h, "#121920", col, rx=10, sw=2)
    # 문
    dy = y0 + h - 150
    s.line(X(x0 + w) if not mirror else x0, dy, X(x0 + w) if not mirror else x0, dy + 80, "#121920", 6)
    s.text((x0 + w - 14) if not mirror else (x0 + 14), dy - 8, "입구", 12, MUTED, 500, "end" if not mirror else "start")
    # 창고
    s.rect(X(x0 + 14, 150), y0 + 14, 150, 170, "#171f27", "#3a4652", rx=4, dash="6 4")
    s.text(X(x0 + 14, 150) + 75, y0 + 38, "창고", 14, MUTED, 700, "middle")
    for i in range(10):
        bx = X(x0 + 26 + (i % 5) * 26, 20)
        s.rect(bx, y0 + 56 + (i // 5) * 26, 20, 20, "#5b4a33", rx=2)
    # 냉장(벽면)
    shelf(s, X(x0 + 186, 140), y0 + 30, 140, 30, "유제품", 0.8, "#79c0ff", rnd=rnd)
    shelf(s, X(x0 + 336, 150), y0 + 30, 150, 30, "음료", 0.9, "#56d4dd", rnd=rnd)
    shelf(s, X(x0 + 496, 110), y0 + 30, 110, 30, "주류", 0.75, "#d2a8ff", rnd=rnd)
    # 곤돌라
    g = [("과자·간식", 0.85, "#e3b341"), ("즉석·조리", 0.15 if not mirror else 0.8, "#ff7b72"), ("생활용품", 0.9, "#8b949e")]
    for i, (lab, fr, c) in enumerate(g):
        gy = y0 + 230 + i * 92
        shelf(s, X(x0 + 186, 300), gy, 300, 26, lab, fr, c, empty_alert=(not mirror and i == 1), rnd=rnd)
    # 아이스크림 냉동고
    shelf(s, X(x0 + 520, 70), y0 + 230, 70, 140, "", 0.7, "#a5d6ff", horizontal=False, rnd=rnd)
    s.text(X(x0 + 520, 70) + 35, y0 + 222, "아이스크림", 12, MUTED, 500, "middle")
    # 도시락 오픈 냉장
    bento_fr = 0.55 if not mirror else 0.0
    shelf(s, X(x0 + 24, 40), y0 + 230, 40, 230, "도시락·김밥", bento_fr, "#7ee787", horizontal=False,
          empty_alert=mirror, rnd=random.Random(3))
    # 계산대
    cx = X(x0 + w - 200, 150)
    s.rect(cx, y0 + h - 120, 150, 40, "#2b3540", "#4b5865", rx=4)
    s.text(cx + 75, y0 + h - 94, "계산대", 13, TXT, 700, "middle")
    return col


def screen2():
    s = S()
    rnd = random.Random(42)
    # 상단 바
    s.rect(0, 0, W, 72, "#0a0e13")
    brand(s)
    s.text(420, 46, "3일째 · 수요일", 22, TXT, 700)
    s.text(600, 46, "12:47", 28, TXT, 800)
    for k in range(4):
        s.line(704 + k * 9, 30, 698 + k * 9, 48, BLUE, 3)
    s.text(740, 46, "비", 20, BLUE, 700)
    for i, (lab, on) in enumerate([("❚❚", False), ("1x", True), ("2x", False)]):
        s.rect(800 + i * 64, 18, 56, 38, ME if on else PANEL2, LINE, rx=8)
        s.text(828 + i * 64, 44, lab, 17, "#0d1117" if on else TXT, 700, "middle")
    s.text(1040, 32, "발주 마감 22:00", 15, MUTED)
    s.text(1040, 58, "9시간 13분 남음", 20, WARN, 700)
    s.rect(1210, 42, 200, 10, PANEL2, rx=5)
    s.rect(1210, 42, 200 * 0.62, 10, WARN, rx=5)
    s.text(1880, 32, "현금", 15, MUTED, 400, "end")
    s.text(1880, 58, "₩ 3,418,200", 22, TXT, 700, "end")

    # 사건 알림
    s.rect(330, 86, 760, 48, "#2a2410", WARN, rx=10)
    s.text(352, 117, "사건", 16, WARN, 800)
    s.text(404, 117, "비가 오기 시작했습니다. 우산과 컵라면을 찾는 손님이 늘어납니다.", 18, TXT, 500)

    # 경기장(두 가게)
    fx, fy = 20, 148
    s.text(fx + 10, fy + 20, "내 가게", 20, ME, 800)
    s.text(fx + 1360, fy + 20, "길 건너 · AI 점장", 20, AI, 800, "end")
    sx0, sy0, sw_, sh_ = fx + 10, fy + 36, 620, 580
    ax0 = fx + 740
    store(s, sx0, sy0, sw_, sh_, False, rnd, "me")
    store(s, ax0, sy0, sw_, sh_, True, rnd, "ai")
    # 도로와 횡단보도
    rx0 = sx0 + sw_ + 10
    s.rect(rx0, sy0 - 10, 90, sh_ + 20, "#191f26", rx=0)
    for k in range(9):
        s.rect(rx0 + 10, sy0 + 340 + k * 14, 70, 7, "#3a434d", rx=1)
    s.line(rx0 + 45, sy0, rx0 + 45, sy0 + 320, "#4b5563", 2, "14 12")

    # 경고 말풍선: 내 가게 즉석·조리
    s.rect(sx0 + 186, sy0 + 330 - 2, 300, 26, "none", BAD, rx=3, sw=2)
    s.rect(sx0 + 196, sy0 + 268, 280, 34, "#2d1214", BAD, rx=6)
    s.text(sx0 + 336, sy0 + 291, "컵라면  창고 24 · 매대 2", 15, "#ffb4ae", 700, "middle")
    # AI 가게 도시락 장부 vs 매대
    bxA = ax0 + sw_ - 24 - 40
    s.rect(bxA - 250, sy0 + 478, 230, 68, "#2d1214", BAD, rx=8, sw=2)
    s.text(bxA - 135, sy0 + 506, "도시락  장부 5", 17, "#ffb4ae", 800, "middle")
    s.text(bxA - 135, sy0 + 532, "매대 0 · AI는 모르는 중", 15, "#ffb4ae", 500, "middle")
    s.path(f"M {bxA - 20} {sy0 + 500} L {bxA + 20} {sy0 + 500} L {bxA + 20} {sy0 + 462}", BAD, 2)

    # 손님 점
    def cust(x, y, trail=None, c=CUST):
        if trail:
            s.line(trail[0], trail[1], x, y, c, 2, "3 5", op=0.5)
        s.circle(x, y, 7, c)

    # 내 가게: 계산 줄 5명
    qx = sx0 + sw_ - 200 - 14
    for i in range(5):
        cust(qx - i * 22, sy0 + sh_ - 100 + (i % 2) * 6)
    s.text(qx - 120, sy0 + sh_ - 128, "줄 5명", 14, WARN, 700, "middle")
    def free(x, y, boxes):
        return all(not (bx0 - 10 < x < bx1 + 10 and by0 - 10 < y < by1 + 10) for bx0, by0, bx1, by1 in boxes)
    my_boxes = [(sx0 + 186, sy0 + 216, sx0 + 486, sy0 + 256), (sx0 + 186, sy0 + 262, sx0 + 486, sy0 + 356),
                (sx0 + 186, sy0 + 398, sx0 + 486, sy0 + 440)]
    n = 0
    while n < 9:
        x, y = sx0 + rnd.randint(200, 500), sy0 + rnd.randint(200, 470)
        if free(x, y, my_boxes):
            cust(x, y); n += 1
    cust(sx0 + 120, sy0 + 330, (sx0 + 160, sy0 + 380))
    cust(sx0 + 110, sy0 + 260)
    # AI 가게 손님
    ai_boxes = [(ax0 + 134, sy0 + 216, ax0 + 434, sy0 + 256), (ax0 + 134, sy0 + 308, ax0 + 434, sy0 + 348),
                (ax0 + 134, sy0 + 398, ax0 + 434, sy0 + 440)]
    n = 0
    while n < 8:
        x, y = ax0 + rnd.randint(130, 470), sy0 + rnd.randint(200, 470)
        if free(x, y, ai_boxes):
            cust(x, y); n += 1
    for i in range(2):
        cust(ax0 + 220 + i * 22, sy0 + sh_ - 100)
    # 길 건너는 손님(AI→나)
    for i, (x, y) in enumerate([(rx0 + 30, sy0 + 380), (rx0 + 60, sy0 + 405)]):
        cust(x, y, (x + 60, y - 8), "#ffd8a8")
    s.path(f"M {rx0 + 82} {sy0 + 450} L {rx0 + 10} {sy0 + 450}", "#ffd8a8", 2)
    s.path(f"M {rx0 + 18} {sy0 + 443} L {rx0 + 10} {sy0 + 450} L {rx0 + 18} {sy0 + 457}", "#ffd8a8", 2)
    s.text(rx0 + 45, sy0 + 480, "도시락 찾아", 12, "#ffd8a8", 500, "middle")
    s.text(rx0 + 45, sy0 + 496, "건너오는 중", 12, "#ffd8a8", 500, "middle")
    # 직원 점
    def staff(x, y, letter, c):
        s.circle(x, y, 14, c, "#0d1117", 3)
        s.text(x, y + 5, letter, 13, "#0d1117", 800, "middle")
    staff(sx0 + sw_ - 125, sy0 + sh_ - 132, "나", ME)
    staff(sx0 + sw_ - 95, sy0 + sh_ - 132, "민", BLUE)
    staff(ax0 + 125, sy0 + sh_ - 132, "A1", AI)
    staff(ax0 + 95, sy0 + sh_ - 132, "A2", AI)

    # 오른쪽 숫자판
    px, py, pw = 1400, 148, 500
    s.rect(px, py, pw, 470, PANEL, LINE, rx=12)
    s.text(px + 24, py + 40, "오늘 성적", 20, TXT, 800)
    s.text(px + 300, py + 40, "나", 16, ME, 800, "middle")
    s.text(px + 420, py + 40, "AI", 16, AI, 800, "middle")
    rows = [("매출", "412,300", "398,700", 0), ("폐기", "18,600", "9,200", 1), ("결품 시간", "42분", "1시간 35분", 0),
            ("떠난 손님", "6명", "11명", 0), ("인건비", "61,900", "61,900", 2), ("순이익(누적)", "804,500", "771,200", 0)]
    y = py + 84
    for k, a, b, worse in rows:
        s.line(px + 24, y - 26, px + pw - 24, y - 26, LINE)
        s.text(px + 24, y, k, 17, MUTED)
        s.text(px + 300, y, a, 19, BAD if worse == 1 else TXT, 700, "middle")
        s.text(px + 420, y, b, 19, TXT, 700, "middle")
        y += 52
    s.text(px + 24, y + 6, "누적 격차", 15, MUTED)
    s.text(px + pw - 24, y + 8, "나 +33,300", 20, ME, 800, "end")
    s.rect(px + 24, y + 22, pw - 48, 10, "#3a2516", rx=5)
    s.rect(px + 24, y + 22, (pw - 48) * 0.53, 10, ME, rx=5)

    # 발주서
    oy = py + 486
    s.rect(px, oy, pw, 300, PANEL, LINE, rx=12)
    s.text(px + 24, oy + 38, "내일 아침 들어올 발주", 20, TXT, 800)
    s.text(px + 24, oy + 64, "추천 발주 52품목 그대로 · 내가 고친 3품목", 15, MUTED)
    edits = [("비닐우산", "2", "10"), ("매운 컵라면(대)", "12", "20"), ("제육 도시락", "11", "9")]
    for i, (n, a, b) in enumerate(edits):
        yy = oy + 104 + i * 42
        s.rect(px + 24, yy - 26, pw - 48, 36, PANEL2, rx=6)
        s.text(px + 40, yy - 2, n, 17, TXT, 500)
        s.text(px + 340, yy - 2, f"추천 {a}", 15, MUTED, 400, "end")
        s.text(px + 360, yy - 2, "→", 16, MUTED)
        s.text(px + pw - 40, yy - 2, f"{b}개", 18, WARN, 800, "end")
    s.button(px + 24, oy + 236, pw - 48, 46, "발주서 열기", size=18)

    # 하단 왼쪽: 직원 배치
    by = 800
    s.rect(20, by, 900, 200, PANEL, LINE, rx=12)
    s.text(44, by + 36, "직원 배치", 20, TXT, 800)
    s.text(150, by + 36, "점을 끌어다 일에 놓으세요", 15, MUTED)
    s.button(700, by + 12, 200, 38, "+ 알바 고용 · 시급 10,320원", size=14)
    tasks = [("계산", ["나", "민"], "줄 5명", WARN), ("진열", [], "컵라면 매대 2개 남음", BAD), ("검수", [], "다음 입고 내일 07:00", MUTED),
             ("실사", [], "마지막 실사 2일 전", MUTED), ("폐기 정리", [], "오후 폐기 6개 예정", MUTED)]
    for i, (t, ppl, note, nc) in enumerate(tasks):
        tx = 44 + i * 172
        s.rect(tx, by + 58, 160, 124, PANEL2, BAD if t == "진열" else LINE, rx=8, sw=2 if t == "진열" else 1,
               dash=None if ppl else "6 5")
        s.text(tx + 14, by + 86, t, 17, TXT, 700)
        for k, p in enumerate(ppl):
            s.circle(tx + 28 + k * 36, by + 120, 15, ME if p == "나" else BLUE, "#0d1117", 3)
            s.text(tx + 28 + k * 36, by + 125, p, 13, "#0d1117", 800, "middle")
        if not ppl:
            s.text(tx + 80, by + 126, "비어 있음", 14, DIM, 500, "middle")
        s.text(tx + 14, by + 168, note, 13, nc, 500)

    # 투자 (발주서 아래 공간 대신 하단 가운데)
    ix = 940
    s.rect(ix, by, 440, 200, PANEL, LINE, rx=12)
    s.text(ix + 24, by + 36, "투자", 20, TXT, 800)
    inv = [("키오스크", "120만", "계산대 1명 풀림 · 분실↑"), ("CCTV", "40만", "분실↓"), ("냉장고 확장", "80만", "냉장 칸 +6")]
    for i, (n, c, d) in enumerate(inv):
        yy = by + 58 + i * 46
        s.rect(ix + 24, yy, 392, 38, PANEL2, LINE, rx=6)
        s.text(ix + 40, yy + 25, n, 16, TXT, 700)
        s.text(ix + 160, yy + 25, d, 14, MUTED)
        s.text(ix + 400, yy + 25, c, 15, WARN, 700, "end")

    # 문자중계(이전 줄)
    cx = 1400
    s.rect(cx, by + 140, 500, 60, PANEL, LINE, rx=12)
    s.text(cx + 20, by + 166, "12:45  계산 줄이 5명입니다. 1명이 기다리다 나갔습니다.", 14, MUTED)
    s.text(cx + 20, by + 188, "12:44  AI 가게 도시락 매대가 비었습니다. 장부엔 5개.", 14, MUTED)

    # 하단 문자중계(FM 한 줄)
    s.rect(0, 1016, W, 64, "#0a0e13")
    s.line(0, 1016, W, 1016, ME, 2)
    s.text(40, 1057, "12:47", 22, ME, 800)
    s.text(130, 1057, "손님 2명이 길 건너 AI 가게에서 도시락을 찾다가 이쪽으로 건너옵니다. 내 도시락 매대엔 6개가 남았습니다.", 22, TXT, 500)
    (OUT / "screen2.svg").write_text(s.svg(), encoding="utf-8")


# ---------------------------------------------------------------- 화면 3
def screen3():
    s = S()
    brand(s)
    s.text(60, 128, "5일 영업 끝 · 이겼습니다", 44, ME, 800)
    s.text(60, 172, "오피스가 · 12월 16일 시나리오", 19, MUTED)
    # 점수 타일
    tiles = [("순이익", "2,184,500", "1,962,300", True), ("폐기율", "3.1%", "1.8%", False), ("결품 시간", "2시간 10분", "19시간 40분", True), ("떠난 손님", "31명", "88명", True)]
    for i, (k, a, b, win) in enumerate(tiles):
        tx = 60 + i * 268
        s.rect(tx, 200, 252, 112, PANEL, ME if win else LINE, rx=10)
        s.text(tx + 20, 232, k, 16, MUTED)
        s.text(tx + 20, 270, a, 26, TXT, 800)
        s.text(tx + 20, 298, f"AI {b}", 15, AI, 600)

    # 그래프
    gx, gy, gw, gh = 60, 340, 1060, 400
    s.rect(gx, gy, gw, gh, PANEL, LINE, rx=12)
    s.text(gx + 24, gy + 40, "AI 가게 도시락 재고 — 장부 vs 매대", 20, TXT, 800)
    s.line(gx + 560, gy + 34, gx + 600, gy + 34, AI, 3, "8 6")
    s.text(gx + 610, gy + 40, "장부", 15, MUTED)
    s.line(gx + 670, gy + 34, gx + 710, gy + 34, TXT, 3)
    s.text(gx + 720, gy + 40, "매대(실제)", 15, MUTED)
    px0, py0, pw, ph = gx + 60, gy + 70, gw - 100, gh - 130
    for j in range(5):
        yy = py0 + j * ph / 4
        s.line(px0, yy, px0 + pw, yy, LINE)
        s.text(px0 - 12, yy + 5, str(20 - j * 5), 13, MUTED, 400, "end")
    for d in range(5):
        s.text(px0 + pw * (d + 0.5) / 5, py0 + ph + 26, f"{d + 1}일째", 14, MUTED, 500, "middle")
        if d:
            s.line(px0 + pw * d / 5, py0, px0 + pw * d / 5, py0 + ph, "#26303a", 1, "4 4")

    def pt(t, v):  # t: 0~5 days, v: 0~20
        return px0 + pw * t / 5, py0 + ph * (1 - v / 20)
    shelf_pts = [(0, 16), (0.35, 6), (0.55, 2), (0.6, 14), (1.0, 14), (1.35, 5), (1.55, 1), (1.6, 15), (2.0, 15), (2.3, 4), (2.42, 0),
                 (3.0, 0), (3.6, 0), (3.62, 0), (4.0, 0), (4.05, 13), (4.35, 4), (4.6, 1), (5, 1)]
    ledger_pts = [(0, 16), (0.35, 6), (0.55, 2), (0.6, 14), (1.0, 14), (1.35, 5), (1.55, 1), (1.6, 15), (2.0, 15), (2.3, 9), (2.42, 5),
                  (3.0, 5), (3.6, 5), (4.0, 5), (4.05, 18), (4.35, 9), (4.6, 6), (5, 6)]
    # 어긋난 구간 음영
    x1, _ = pt(2.42, 0)
    x2, _ = pt(4.05, 0)
    s.rect(x1, py0, x2 - x1, ph, BAD, rx=0, op=0.12)
    s.text((x1 + x2) / 2, py0 + 24, "결품 19시간 40분", 15, "#ffb4ae", 800, "middle")
    s.path("M " + " L ".join(f"{pt(t, v)[0]:.1f} {pt(t, v)[1]:.1f}" for t, v in ledger_pts), AI, 3, dash="8 6")
    s.path("M " + " L ".join(f"{pt(t, v)[0]:.1f} {pt(t, v)[1]:.1f}" for t, v in shelf_pts), TXT, 3)
    ax, ay = pt(2.42, 5)
    s.circle(ax, ay, 7, BAD)
    s.rect(x1 + 16, py0 + 44, 280, 84, "#2d1214", BAD, rx=8)
    s.text(x1 + 32, py0 + 74, "장부 5 · 매대 0", 17, "#ffb4ae", 800)
    s.text(x1 + 32, py0 + 98, "AI는 '5개 있다'고 보고", 14, "#ffb4ae", 500)
    s.text(x1 + 32, py0 + 118, "다음 날까지 도시락을 발주하지 않았습니다", 14, "#ffb4ae", 500)

    # 복기
    ry = 770
    s.rect(60, ry, 1060, 250, PANEL, LINE, rx=12)
    s.text(84, ry + 40, "복기", 20, TXT, 800)
    notes = [(AI, "AI가 놓친 것", "3일째 오후, 도시락 매대가 비었는데 장부엔 5개가 남아 있었습니다. 손님 23명 중 14명이 내 가게로 왔습니다."),
             (ME, "내가 잘한 것", "비 오기 전날 우산과 컵라면 발주를 올렸습니다. 우산 9개가 팔려 31,500원을 더 남겼습니다."),
             (BAD, "내가 놓친 것", "2일째 점심, 직원 둘이 계산대에 묶여 컵라면 매대가 47분 동안 비어 있었습니다.")]
    for i, (c, tag, body) in enumerate(notes):
        yy = ry + 82 + i * 46
        s.rect(84, yy - 22, 118, 30, c, rx=6, op=0.18)
        s.text(143, yy - 1, tag, 15, c, 800, "middle")
        s.text(220, yy, body, 16, TXT, 400)
    s.rect(84, ry + 200, 1012, 36, "#13202d", "#24405b", rx=6)
    s.text(102, ry + 224, "현장에서는", 15, BLUE, 800)
    s.text(196, ry + 224, "장부에 재고가 남아 있으면 자동발주는 그 상품을 다시 주문하지 않습니다. 매대를 직접 확인하는 일이 발주만큼 중요한 이유입니다.", 15, TXT)

    # 공유 카드
    cx, cy, cw = 1170, 200, 690
    s.rect(cx, cy, cw, 600, PANEL, LINE, rx=12)
    s.text(cx + 32, cy + 48, "결과 공유", 20, TXT, 800)
    s.rect(cx + 32, cy + 72, cw - 64, 380, "#0b0f14", LINE, rx=10)
    s.text(cx + 60, cy + 116, "STORE DUEL 12/16 · 오피스가", 20, ME, 800)
    s.text(cx + 60, cy + 146, "AI 점장 상대 승 · 순이익 +222,200", 17, TXT, 600)
    cols = ["매출", "폐기", "결품", "손님", "그날"]
    grid = [["g", "y", "g", "g", "g"], ["g", "r", "r", "y", "r"], ["g", "g", "g", "g", "g"], ["y", "g", "g", "g", "g"], ["g", "y", "g", "g", "g"]]
    cmap = {"g": "#2ea043", "y": "#d29922", "r": "#da3633"}
    for j, c in enumerate(cols):
        s.text(cx + 170 + j * 74 + 28, cy + 192, c, 14, MUTED, 500, "middle")
    for i, row in enumerate(grid):
        s.text(cx + 120, cy + 236 + i * 46, f"{i + 1}일", 15, MUTED, 500, "middle")
        for j, v in enumerate(row):
            s.rect(cx + 170 + j * 74, cy + 210 + i * 46, 56, 38, cmap[v], rx=6)
    s.text(cx + cw / 2, cy + 486, "같은 날 오피스가를 고른 점장 중 38%가 AI를 이겼습니다", 17, TXT, 600, "middle")
    s.button(cx + 32, cy + 516, 300, 56, "결과 이미지 복사", primary=True)
    s.button(cx + 350, cy + 516, 150, 56, "다시 하기")
    s.button(cx + 516, cy + 516, 142, 56, "다른 상권")
    # 랭크
    s.rect(cx, 830, cw, 190, PANEL, LINE, rx=12)
    s.text(cx + 32, 872, "점장 기록", 20, TXT, 800)
    recs = [("오피스가", "3승 1패", ME), ("주거지", "2승 0패", ME), ("대학가", "0승 2패", AI)]
    for i, (n, r, c) in enumerate(recs):
        s.text(cx + 32, 916 + i * 34, n, 17, MUTED)
        s.text(cx + 200, 916 + i * 34, r, 17, c, 800)
    s.text(cx + cw - 32, 916, "다음 상권 해금까지", 15, MUTED, 400, "end")
    s.text(cx + cw - 32, 950, "대학가 1승", 22, WARN, 800, "end")
    (OUT / "screen3.svg").write_text(s.svg(), encoding="utf-8")


if __name__ == "__main__":
    screen1(); screen2(); screen3()
    print("ok")
