"""2D 도트(픽셀아트) 캐주얼 버전 화면 시안. 로직 없음, 보여 주기용.
python3 mockup/build_pixel.py → mockup/pixel/screen1~3.svg
"""
import random, pathlib
from xml.sax.saxutils import escape

OUT = pathlib.Path(__file__).resolve().parent / "pixel"
OUT.mkdir(exist_ok=True)
W, H = 1920, 1080
FONT = "'Noto Sans CJK KR','Noto Sans KR','Apple SD Gothic Neo','Malgun Gothic',sans-serif"
INK = "#3b2a20"        # 테두리·글자
CREAM = "#fff6e0"      # 패널
CREAM2 = "#f6e7c1"
SKY = "#9ad7f0"
ME, ME_D = "#5cc85a", "#2f8a3a"
AI, AI_D = "#ff9a3c", "#c25e12"
RED, YEL, BLUE = "#e8504a", "#ffcc33", "#4a9fe8"
MUTE = "#8a7560"

# ---------- 스프라이트 (1글자=1픽셀) ----------
PERSON = ["..hhh..", ".hhhhh.", ".hfffh.", "..fff..", ".sssss.", "sssssss", "f.sss.f", "..sss..", "..p.p..", "..p.p..", "..b.b.."]
CAPPED = ["..ccc..", ".ccccc.", "ccfffh.", "..fff..", ".sasas.", "saaaaas", "f.aaa.f", "..aaa..", "..p.p..", "..p.p..", "..b.b.."]
ROBOT = ["...r...", "...g...", ".ggggg.", ".gcgcg.", ".ggggg.", "..ggg..", ".ooooo.", "ooooooo", "g.ooo.g", "..g.g..", "..g.g.."]
CRATE = ["kkkkkk", "kllllk", "kkkkkk", "kllllk", "kkkkkk"]
SUN = ["..y..y..", "...yy...", "y.yyyy.y", ".yyyyyy.", ".yyyyyy.", "y.yyyy.y", "...yy...", "..y..y.."]
CLOUD = ["...ww...", ".wwwwww.", "wwwwwwww", "wwwwwwww", ".b..b...", "..b..b..", ".b..b..."]
GREY = ["...ww...", ".wwwwww.", "wwwwwwww", "wwwwwwww"]
TROPHY = ["yyyyyyyy", "yyyyyyyy", ".yyyyyy.", ".yyyyyy.", "..yyyy..", "...yy...", "...yy...", "..dddd..", ".dddddd."]
HAIRS = ["#3b2a20", "#7a4a26", "#1d1d2b", "#b36b2c", "#5a3d8a"]
SHIRTS = ["#e8504a", "#4a9fe8", "#ffcc33", "#9b6be0", "#ff7fae", "#43b6a8", "#7a8a99"]


class S:
    def __init__(s, bg):
        s.o, s.bg = [], bg

    def add(s, x): s.o.append(x)

    def r(s, x, y, w, h, fill, op=1):
        s.add(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{fill}" fill-opacity="{op}"/>')

    def box(s, x, y, w, h, fill=CREAM, border=INK, bw=4, shadow=True):
        if shadow:
            s.r(x + bw * 2, y + bw * 2, w, h, INK, 0.25)
        s.r(x, y, w, h, border)
        s.r(x + bw, y + bw, w - 2 * bw, h - 2 * bw, fill)

    def t(s, x, y, txt, size=18, fill=INK, w=700, anchor="start"):
        s.add(f'<text x="{x}" y="{y}" font-family="{FONT}" font-size="{size}" font-weight="{w}" fill="{fill}" '
              f'text-anchor="{anchor}">{escape(txt)}</text>')

    def sprite(s, x, y, rows, cmap, px=4):
        for j, row in enumerate(rows):
            for i, ch in enumerate(row):
                if ch != "." and ch in cmap:
                    s.r(x + i * px, y + j * px, px, px, cmap[ch])

    def btn(s, x, y, w, h, label, fill=ME, fg="#ffffff", size=20):
        s.r(x, y + 6, w, h, INK)
        s.r(x, y, w, h, INK)
        s.r(x + 4, y + 4, w - 8, h - 8, fill)
        s.r(x + 4, y + 4, w - 8, 6, "#ffffff", 0.35)
        s.t(x + w / 2, y + h / 2 + size * 0.36, label, size, fg, 800, "middle")

    def bubble(s, x, y, w, h, lines, tail=None, fill="#ffffff", border=INK, color=INK):
        s.box(x, y, w, h, fill, border, 4, shadow=False)
        if tail:  # (tx, ty) 꼬리 끝
            tx, ty = tail
            for k in range(4):
                s.r(tx - 2 + (k if ty > y else -k) * 0, ty + (-k * 4 if ty > y else k * 4), 8, 4, border)
        for i, (txt, sz, col) in enumerate(lines):
            s.t(x + w / 2, y + 30 + i * (sz + 8), txt, sz, col or color, 800, "middle")

    def svg(s):
        return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" '
                f'shape-rendering="crispEdges"><rect width="{W}" height="{H}" fill="{s.bg}"/>' + "".join(s.o) + "</svg>")


def person(s, x, y, shirt, hair, px=4):
    s.sprite(x, y, PERSON, {"h": hair, "f": "#f5c9a0", "s": shirt, "p": "#3a4a6b", "b": INK}, px)


def manager(s, x, y, px=4):  # 나: 초록 모자·앞치마
    s.sprite(x, y, CAPPED, {"c": ME_D, "h": "#3b2a20", "f": "#f5c9a0", "s": "#ffffff", "a": ME, "p": "#3a4a6b", "b": INK}, px)


def staff(s, x, y, px=4):  # 알바: 파란 앞치마
    s.sprite(x, y, CAPPED, {"c": "#2c6fb8", "h": "#7a4a26", "f": "#f5c9a0", "s": "#ffffff", "a": BLUE, "p": "#3a4a6b", "b": INK}, px)


def robot(s, x, y, px=4):
    s.sprite(x, y, ROBOT, {"r": RED, "g": "#a9b4c0", "c": "#3be0ff", "o": AI}, px)


def tag(s, x, y, txt, fill=YEL, fg=INK, size=15):
    w = len(txt) * size * 0.95 + 20
    s.r(x, y, w, size + 14, INK)
    s.r(x + 3, y + 3, w - 6, size + 8, fill)
    s.t(x + w / 2, y + size + 4, txt, size, fg, 800, "middle")
    return w


def stars(s, x, y, n, of=3):
    st = ["...y...", "..yyy..", "yyyyyyy", ".yyyyy.", "..yyy..", ".yy.yy.", "yy...yy"]
    for i in range(of):
        s.sprite(x + i * 34, y, st, {"y": YEL if i < n else "#d9c9a3"}, 4)


def logo(s, x=32, y=20):
    s.box(x, y, 330, 50, YEL, INK, 4, shadow=True)
    s.t(x + 18, y + 35, "STORE DUEL", 22, INK, 900)
    s.t(x + 186, y + 34, "길 건너 AI 점장", 15, INK, 700)


# ======================= 화면 1: 상권 고르기 =======================
def screen1():
    s = S(SKY)
    logo(s)
    s.box(400, 20, 760, 50, CREAM, INK, 4)
    s.t(420, 54, "어디에 가게를 차릴까요?  길 건너엔 AI 점장이 이미 문을 열었어요", 20, INK, 800)
    # 마을 지도
    mx, my, mw, mh = 40, 100, 1140, 940
    s.box(mx, my, mw, mh, "#8fd16a", INK, 6)
    rnd = random.Random(5)
    for _ in range(140):  # 풀 점
        s.r(mx + 10 + rnd.randrange(0, mw - 30, 4), my + 10 + rnd.randrange(0, mh - 30, 4), 4, 4, "#76bd55")
    # 도로
    s.r(mx + 6, my + 452, mw - 12, 56, "#7d7f86")
    s.r(mx + 556, my + 6, 56, mh - 12, "#7d7f86")
    for k in range(0, mw - 40, 40):
        s.r(mx + 20 + k, my + 478, 20, 4, "#f2f2f2")
    for k in range(0, mh - 40, 40):
        s.r(mx + 582, my + 20 + k, 4, 20, "#f2f2f2")

    def apt(x, y):
        s.r(x, y, 120, 150, INK); s.r(x + 4, y + 4, 112, 142, "#f3e3c3")
        s.r(x + 4, y + 4, 112, 14, "#d98a5b")
        for i in range(4):
            for j in range(5):
                s.r(x + 14 + i * 26, y + 28 + j * 22, 14, 12, "#7ec8f0")

    def office(x, y, h):
        s.r(x, y, 90, h, INK); s.r(x + 4, y + 4, 82, h - 8, "#6fa8dc")
        for j in range(0, h - 20, 16):
            s.r(x + 10, y + 12 + j, 70, 6, "#b9e0fb")

    def uni(x, y):
        s.r(x, y, 230, 140, INK); s.r(x + 4, y + 4, 222, 132, "#c8553d")
        s.r(x + 90, y - 50, 50, 54, INK); s.r(x + 94, y - 46, 42, 50, "#c8553d")
        s.r(x + 103, y - 36, 24, 24, "#fff6e0"); s.r(x + 113, y - 32, 4, 12, INK); s.r(x + 113, y - 24, 10, 4, INK)
        for i in range(6):
            s.r(x + 16 + i * 36, y + 30, 18, 26, "#ffe7a8"); s.r(x + 16 + i * 36, y + 80, 18, 26, "#ffe7a8")

    def station(x, y):
        s.r(x, y, 260, 120, INK); s.r(x + 4, y + 4, 252, 112, "#b8a58a")
        s.r(x + 4, y + 4, 252, 24, "#5b6b8c")
        s.t(x + 130, y + 24, "지하철역", 16, "#ffffff", 800, "middle")
        s.r(x + 100, y + 60, 60, 56, "#3b2a20")

    apt(mx + 40, my + 40); apt(mx + 190, my + 60); apt(mx + 340, my + 30); apt(mx + 120, my + 250)
    office(mx + 660, my + 60, 220); office(mx + 770, my + 30, 260); office(mx + 880, my + 90, 190); office(mx + 990, my + 50, 240)
    uni(mx + 140, my + 640)
    for k in range(5):
        s.r(mx + 60 + k * 90, my + 830, 30, 30, "#4f9a3a")
    station(mx + 620, my + 680)

    def pin(x, y, name, sub, col, sel=False, locked=False):
        if sel:
            s.r(x - 16, y - 16, 112, 112, YEL, 0.45)
        s.r(x + 36, y, 8, 80, INK)
        s.r(x + 44, y + 4, 44, 30, INK); s.r(x + 44, y + 8, 40, 22, col if not locked else "#a8a8a8")
        w = 210
        s.box(x - 70, y + 86, w, 70, "#ffffff" if not locked else "#e6e0d6", INK, 4, shadow=sel)
        s.t(x + 35, y + 118, name + ("  (잠김)" if locked else ""), 20, INK, 900, "middle")
        s.t(x + 35, y + 142, sub, 14, MUTE, 700, "middle")

    pin(mx + 230, my + 230, "주거지", "쉬움 · 저녁·주말", ME)
    pin(mx + 820, my + 260, "오피스가", "보통 · 점심 폭발", BLUE, sel=True)
    pin(mx + 330, my + 560, "대학가", "보통 · 심야·시험 기간", "#9b6be0")
    pin(mx + 950, my + 570, "역세권", "어려움 · 준비 중", MUTE, locked=True)

    # 오른쪽 카드
    px, py, pw, ph = 1220, 100, 660, 940
    s.box(px, py, pw, ph, CREAM, INK, 6)
    s.r(px + 6, py + 6, pw - 12, 70, BLUE)
    s.t(px + 30, py + 56, "오피스가", 34, "#ffffff", 900)
    stars(s, px + 210, py + 30, 2)
    s.t(px + 30, py + 116, "점심 한 시간에 하루 장사의 3분의 1이 몰려요", 19, INK, 700)
    robot(s, px + pw - 120, py + 96, 6)
    s.bubble(px + pw - 330, py + 150, 260, 56, [("점심 줄은 제가 이겨요", 16, None)])
    rows = [("하루 손님", "약 620명", "주말엔 절반 아래"), ("피크", "11:40~12:50", "계산대 하나면 줄이 서요"),
            ("잘 팔리는 것", "도시락·컵커피·샐러드", ""), ("함정", "금요일 저녁 뚝", "주말 도시락은 폐기 각")]
    y = py + 250
    for k, v, sub in rows:
        s.r(px + 30, y - 32, pw - 60, 4, CREAM2)
        s.t(px + 30, y, k, 17, MUTE, 700)
        s.t(px + 210, y, v, 21, INK, 900)
        if sub:
            s.t(px + 210, y + 26, sub, 15, MUTE, 700)
        y += 74
    s.t(px + 30, y + 4, "이번 판 5일 날씨", 17, MUTE, 700)
    days = [("월", "sun"), ("화", "sun"), ("수", "rain"), ("목", "grey"), ("금", "sun")]
    for i, (d, w) in enumerate(days):
        bx = px + 30 + i * 120
        s.box(bx, y + 22, 108, 104, "#ffffff", INK, 4, shadow=False)
        s.t(bx + 54, y + 52, d, 17, INK, 800, "middle")
        if w == "sun":
            s.sprite(bx + 38, y + 64, SUN, {"y": "#ffb703"}, 4)
        elif w == "rain":
            s.sprite(bx + 38, y + 64, CLOUD, {"w": "#b7c3cf", "b": BLUE}, 4)
        else:
            s.sprite(bx + 38, y + 72, GREY, {"w": "#a3adb7"}, 4)
    y += 160
    s.box(px + 30, y, pw - 60, 84, "#e3f6d8", ME_D, 4, shadow=False)
    s.t(px + 52, y + 36, "오늘의 판 · 12월 16일", 18, ME_D, 900)
    s.t(px + 52, y + 64, "같은 날 같은 상권은 모두 같은 날씨·사건이 와요", 15, INK, 700)
    y += 112
    s.t(px + 30, y + 10, "어제 오피스가에서 AI를 이긴 점장", 17, MUTE, 700)
    s.t(px + pw - 30, y + 14, "38%", 30, INK, 900, "end")
    s.r(px + 30, y + 28, pw - 60, 20, INK); s.r(px + 34, y + 32, pw - 68, 12, "#e6dcc6")
    s.r(px + 34, y + 32, int((pw - 68) * 0.38), 12, ME)
    s.btn(px + 30, py + ph - 100, pw - 60, 70, "이 동네에 가게 열기!", ME, "#ffffff", 24)
    (OUT / "screen1.svg").write_text(s.svg(), encoding="utf-8")


# ======================= 화면 2: 영업 중 =======================
def floor(s, x, y, w, h):
    s.r(x, y, w, h, "#f3e6c8")
    for i in range(0, w, 32):
        for j in range(0, h, 32):
            if (i // 32 + j // 32) % 2 == 0:
                s.r(x + i, y + j, min(32, w - i), min(32, h - j), "#ead9b5")


def shelf(s, x, y, w, items, empty_from=None, colors=None, label=None, alert=False):
    """곤돌라: 나무 선반 2단, items=칸 수, empty_from 이후 칸은 빈 칸"""
    s.r(x, y, w, 44, RED if alert else INK)
    s.r(x + 4, y + 4, w - 8, 36, "#c99a6b")
    s.r(x + 4, y + 20, w - 8, 4, "#8a5e3b")
    rnd = random.Random(x * 7 + y)
    slot = (w - 12) / items
    for i in range(items):
        for row in range(2):
            sx, sy = x + 6 + i * slot, y + 6 + row * 17
            if empty_from is not None and i >= empty_from:
                s.r(sx + 1, sy + 1, slot - 3, 12, "#7a5636", 0.5)
            else:
                c = colors[rnd.randrange(len(colors))]
                s.r(sx + 1, sy + 1, slot - 3, 12, c)
                s.r(sx + 1, sy + 1, slot - 3, 3, "#ffffff", 0.45)
    if label:
        tag(s, x + 8, y - 30, label, "#ffffff", INK, 13)


def fridge(s, x, y, w, h, colors, fill_ratio=1.0, label=None, alert=False, vertical=False):
    s.r(x, y, w, h, RED if alert else INK)
    s.r(x + 4, y + 4, w - 8, h - 8, "#cfe9f7")
    rnd = random.Random(x + y)
    if vertical:
        n = int((h - 12) / 22)
        for j in range(n):
            s.r(x + 6, y + 8 + j * 22, w - 12, 3, "#9fc6dc")
            if j < n * fill_ratio:
                for k in range(int((w - 16) / 10)):
                    s.r(x + 8 + k * 10, y + 12 + j * 22, 7, 12, colors[rnd.randrange(len(colors))])
    else:
        n = int((w - 12) / 12)
        for k in range(n):
            if k < n * fill_ratio:
                s.r(x + 8 + k * 12, y + 10, 8, h - 20, colors[rnd.randrange(len(colors))])
                s.r(x + 8 + k * 12, y + 10, 8, 4, "#ffffff", 0.5)
    s.r(x + 4, y + 4, w - 8, 6, "#ffffff", 0.5)
    if label:
        tag(s, x, y - 30, label, "#ffffff", INK, 13)


def store_px(s, x0, y0, w, h, mirror, who):
    def X(x, ww=0):
        return x0 + (w - (x - x0) - ww) if mirror else x
    col = ME if not mirror else AI
    s.r(x0 - 6, y0 - 6, w + 12, h + 12, INK)
    # 벽(벽돌)
    s.r(x0, y0, w, 26, "#b5553c")
    for i in range(0, w, 24):
        s.r(x0 + i + (0 if (i // 24) % 2 else 12), y0 + 12, 4, 14, "#8e3d2a")
    floor(s, x0, y0 + 26, w, h - 26)
    # 간판
    s.r(x0 + w / 2 - 110, y0 - 34, 220, 40, INK)
    s.r(x0 + w / 2 - 106, y0 - 30, 212, 32, col)
    s.t(x0 + w / 2, y0 - 7, "내 가게" if not mirror else "AI 편의점", 19, "#ffffff", 900, "middle")
    # 창고
    sx = X(x0 + 14, 160)
    s.r(sx, y0 + 36, 160, 170, INK); s.r(sx + 4, y0 + 40, 152, 162, "#c9b48f")
    s.t(sx + 80, y0 + 62, "창고", 15, INK, 900, "middle")
    for i in range(8):
        s.sprite(sx + 14 + (i % 4) * 34, y0 + 76 + (i // 4) * 30, CRATE, {"k": "#8a5e3b", "l": "#c99a6b"}, 5)
    # 냉장 벽면
    fridge(s, X(x0 + 196, 130), y0 + 64, 130, 52, ["#ffffff", "#ffe08a", "#ffb6c8"], 0.9, "유제품")
    fridge(s, X(x0 + 336, 150), y0 + 64, 150, 52, ["#4a9fe8", "#e8504a", "#5cc85a", "#ffcc33"], 0.95, "음료")
    fridge(s, X(x0 + 496, 110), y0 + 64, 110, 52, ["#c8a23a", "#5bb26b", "#9b6be0"], 0.8, "주류")
    # 곤돌라
    snack = ["#ffcc33", "#e8504a", "#ff7fae", "#9b6be0"]
    shelf(s, X(x0 + 196, 290), y0 + 262, 290, 12, None, snack, "과자·간식")
    if not mirror:
        shelf(s, X(x0 + 196, 290), y0 + 352, 290, 12, 2, ["#e8504a", "#ff8a3c"], "즉석·조리", alert=True)
    else:
        shelf(s, X(x0 + 196, 290), y0 + 352, 290, 12, None, ["#e8504a", "#ff8a3c"], "즉석·조리")
    shelf(s, X(x0 + 196, 290), y0 + 442, 290, 12, None, ["#d9d9d9", "#a3b8cc", "#f2f2f2"], "생활용품")
    # 아이스크림 냉동고
    fridge(s, X(x0 + 520, 76), y0 + 262, 76, 140, ["#ffb6c8", "#bde8ff", "#fff0a8"], 0.8, None, vertical=True)
    tag(s, X(x0 + 510, 96), y0 + 232, "아이스크림", "#ffffff", INK, 13)
    # 도시락 냉장(벽 쪽)
    bx = X(x0 + 18, 56)
    if not mirror:
        fridge(s, bx, y0 + 262, 56, 250, ["#5cc85a", "#ffcc33", "#e8504a"], 0.6, None, vertical=True)
    else:
        fridge(s, bx, y0 + 262, 56, 250, ["#5cc85a"], 0.0, None, alert=True, vertical=True)
    tag(s, bx - (0 if not mirror else 40), y0 + 232, "도시락·김밥", "#ffffff", INK, 13)
    # 계산대
    cx = X(x0 + w - 220, 170)
    s.r(cx, y0 + h - 130, 170, 50, INK); s.r(cx + 4, y0 + h - 126, 162, 42, "#8a5e3b")
    s.r(cx + 4, y0 + h - 126, 162, 8, "#c99a6b")
    s.r(cx + (110 if not mirror else 20), y0 + h - 150, 40, 26, INK); s.r(cx + (114 if not mirror else 24), y0 + h - 146, 32, 18, "#3be0ff")
    # 문 매트
    dx = x0 + w - 10 if not mirror else x0 - 2
    s.r(dx, y0 + h - 170, 12, 90, "#7d7f86")


def screen2():
    s = S("#7d7f86")
    # 상단 HUD
    s.r(0, 0, W, 92, INK); s.r(0, 0, W, 86, "#4a3a2e")
    logo(s, 20, 18)
    s.box(380, 18, 300, 52, CREAM, INK, 4, shadow=False)
    s.t(400, 53, "3일째 · 수", 20, INK, 900)
    s.t(560, 55, "12:47", 26, INK, 900)
    s.sprite(700, 22, CLOUD, {"w": "#dfe7ee", "b": "#7fc3ff"}, 6)
    for i, (lab, on) in enumerate([("❚❚", False), ("1x", True), ("2x", False)]):
        s.btn(780 + i * 70, 20, 62, 46, lab, ME if on else CREAM, "#ffffff" if on else INK, 18)
    s.box(1010, 14, 420, 60, CREAM, INK, 4, shadow=False)
    s.t(1030, 40, "발주 마감 22:00", 15, MUTE, 800)
    s.t(1030, 64, "9시간 13분 남음", 19, AI_D, 900)
    s.r(1210, 40, 200, 18, INK); s.r(1214, 44, 192, 10, "#e6dcc6"); s.r(1214, 44, 119, 10, AI)
    s.box(1600, 14, 300, 60, YEL, INK, 4, shadow=False)
    s.t(1620, 52, "현금", 16, INK, 800)
    s.t(1880, 54, "₩3,418,200", 24, INK, 900, "end")

    # 비
    rnd = random.Random(9)
    for _ in range(90):
        x, y = rnd.randrange(0, 1400, 4), rnd.randrange(100, 800, 4)
        s.r(x, y, 4, 12, "#bfe3ff", 0.55)

    # 사건 배너
    s.box(300, 104, 820, 52, "#fff1b8", INK, 4)
    s.sprite(318, 112, CLOUD, {"w": "#b7c3cf", "b": BLUE}, 4)
    s.t(366, 140, "비가 와요! 우산이랑 컵라면 찾는 손님이 늘어나요", 20, INK, 900)

    sx0, sy0, sw_, sh_ = 30, 210, 620, 580
    ax0 = 770
    # 도로·횡단보도
    s.r(sx0 + sw_ + 6, sy0 - 10, ax0 - sx0 - sw_ - 12, sh_ + 20, "#666870")
    for k in range(8):
        s.r(sx0 + sw_ + 22, sy0 + 330 + k * 22, 76, 12, "#f2f2f2")
    store_px(s, sx0, sy0, sw_, sh_, False, "me")
    store_px(s, ax0, sy0, sw_, sh_, True, "ai")

    # 내 가게 손님
    rp = random.Random(3)
    def cust(x, y):
        person(s, x, y, SHIRTS[rp.randrange(len(SHIRTS))], HAIRS[rp.randrange(len(HAIRS))], 4)
    for i in range(5):  # 계산 줄
        cust(sx0 + 372 - i * 34, sy0 + sh_ - 112)
    tag(s, sx0 + 220, sy0 + sh_ - 40, "줄 5명", "#ffe08a", INK, 14)
    for (x, y) in [(110, 300), (120, 420), (300, 304), (420, 300), (330, 404), (260, 496), (440, 500)]:
        cust(sx0 + x, sy0 + y)
    # AI 가게 손님
    for (x, y) in [(470, 400), (300, 300), (220, 404), (380, 496), (160, 496), (450, 230)]:
        cust(ax0 + x, sy0 + y)
    for i in range(2):
        cust(ax0 + 230 + i * 34, sy0 + sh_ - 112)
    # 길 건너오는 손님 + 화살표
    cust(sx0 + sw_ + 36, sy0 + 360); cust(sx0 + sw_ + 76, sy0 + 392)
    for k in range(6):
        s.r(sx0 + sw_ + 22 + k * 12, sy0 + 470, 8, 8, YEL)
    s.r(sx0 + sw_ + 14, sy0 + 462, 8, 24, YEL)
    s.bubble(sx0 + sw_ - 2, sy0 + 230, 128, 78, [("도시락", 15, None), ("없대요~", 15, None)])

    # 직원
    manager(s, sx0 + 444, sy0 + sh_ - 186, 5)
    staff(s, sx0 + 486, sy0 + sh_ - 186, 5)
    robot(s, ax0 + 110, sy0 + sh_ - 186, 5)
    robot(s, ax0 + 150, sy0 + sh_ - 186, 5)
    s.bubble(sx0 + 430, sy0 + sh_ - 66, 180, 52, [("계산 바빠요!", 16, None)])

    # 차별점 말풍선 1: 내 가게 컵라면
    s.bubble(sx0 + 200, sy0 + 156, 280, 82, [("컵라면  창고 24개", 17, RED), ("매대엔 2개뿐!", 17, RED)],
             fill="#ffecea", border=RED)
    # 차별점 말풍선 2: AI 도시락 장부 5 · 매대 0 (가격표처럼)
    fx = ax0 + sw_ - 18 - 56
    s.r(fx + 24, sy0 + 520, 8, 30, INK)
    s.box(fx - 230, sy0 + 520, 260, 86, "#ffecea", RED, 4, shadow=True)
    s.t(fx - 100, sy0 + 556, "장부 5개 · 매대 0개", 19, RED, 900, "middle")
    s.t(fx - 100, sy0 + 588, "AI는 아직 몰라요", 16, INK, 800, "middle")
    s.bubble(ax0 + 20, sy0 + sh_ - 66, 200, 52, [("재고 충분합니다", 16, None)], fill="#e9f3ff", border="#2c6fb8")

    # 오른쪽 점수판
    px, py, pw = 1440, 106, 460
    s.box(px, py, pw, 420, CREAM, INK, 6)
    s.t(px + 26, py + 46, "오늘 성적", 22, INK, 900)
    manager(s, px + 270, py + 14, 3); robot(s, px + 380, py + 14, 3)
    rows = [("매출", "412,300", "398,700", 0), ("폐기", "18,600", "9,200", 1), ("결품", "42분", "1시간35분", 0),
            ("떠난 손님", "6명", "11명", 0), ("순이익(누적)", "804,500", "771,200", 0)]
    y = py + 100
    for k, a, b, bad in rows:
        s.r(px + 20, y - 30, pw - 40, 4, CREAM2)
        s.t(px + 26, y, k, 17, MUTE, 800)
        s.t(px + 290, y, a, 19, RED if bad else INK, 900, "middle")
        s.t(px + 400, y, b, 19, INK, 900, "middle")
        y += 54
    s.t(px + 26, y + 4, "누적 격차", 16, MUTE, 800)
    s.t(px + pw - 26, y + 6, "나 +33,300", 21, ME_D, 900, "end")
    s.r(px + 26, y + 20, pw - 52, 20, INK); s.r(px + 30, y + 24, pw - 60, 12, AI); s.r(px + 30, y + 24, int((pw - 60) * 0.53), 12, ME)

    # 발주서
    oy = 548
    s.box(px, oy, pw, 262, CREAM, INK, 6)
    s.t(px + 26, oy + 42, "내일 아침 들어올 발주", 20, INK, 900)
    s.t(px + 26, oy + 70, "추천대로 52품목 · 내가 고친 3품목", 15, MUTE, 800)
    for i, (n, a, b) in enumerate([("비닐우산", "2", "10"), ("매운 컵라면(대)", "12", "20"), ("제육 도시락", "11", "9")]):
        yy = oy + 86 + i * 40
        s.r(px + 22, yy, pw - 44, 34, "#ffffff")
        s.t(px + 36, yy + 24, n, 17, INK, 800)
        s.t(px + 310, yy + 24, f"추천 {a} →", 15, MUTE, 800, "end")
        s.t(px + pw - 36, yy + 25, f"{b}개", 19, AI_D, 900, "end")
    s.btn(px + 22, oy + 208, pw - 44, 38, "발주서 열기", BLUE, "#ffffff", 17)

    # 하단: 직원 배치
    by = 830
    s.box(20, by, 900, 172, CREAM, INK, 6)
    s.t(42, by + 40, "직원 배치", 20, INK, 900)
    s.t(148, by + 40, "캐릭터를 끌어다 일에 놓아요", 15, MUTE, 800)
    s.btn(680, by + 14, 220, 40, "+ 알바 고용 10,320원/시", YEL, INK, 14)
    tasks = [("계산", 2, "줄 5명", AI_D), ("진열", 0, "컵라면 2개 남음", RED), ("검수", 0, "입고 내일 07:00", MUTE),
             ("실사", 0, "마지막 2일 전", MUTE), ("폐기", 0, "오후 6개 예정", MUTE)]
    for i, (t, n, note, nc) in enumerate(tasks):
        tx = 40 + i * 174
        s.box(tx, by + 62, 160, 94, "#ffffff" if n else "#f6efe0", RED if t == "진열" else INK, 4, shadow=False)
        s.t(tx + 14, by + 90, t, 17, INK, 900)
        if n:
            manager(s, tx + 90, by + 70, 3); staff(s, tx + 120, by + 70, 3)
        else:
            s.t(tx + 120, by + 90, "비어 있음", 13, MUTE, 800, "middle")
        s.t(tx + 14, by + 140, note, 14, nc, 800)

    # 투자
    ix = 940
    s.box(ix, by, 480, 172, CREAM, INK, 6)
    s.t(ix + 22, by + 40, "투자", 20, INK, 900)
    for i, (n, c, d) in enumerate([("키오스크", "120만", "계산대 1명 풀림 · 분실↑"), ("CCTV", "40만", "분실↓"), ("냉장고 확장", "80만", "냉장 칸 +6")]):
        yy = by + 56 + i * 36
        s.r(ix + 20, yy, 440, 32, "#ffffff")
        s.t(ix + 32, yy + 23, n, 16, INK, 900)
        s.t(ix + 150, yy + 23, d, 14, MUTE, 800)
        s.t(ix + 448, yy + 23, c, 16, AI_D, 900, "end")

    # 지난 중계
    s.box(1440, 830, 460, 172, CREAM, INK, 6)
    s.t(1462, 868, "지난 소식", 18, INK, 900)
    s.t(1462, 904, "12:45  줄 서던 손님 1명이 나갔어요", 15, MUTE, 800)
    s.t(1462, 934, "12:44  AI 가게 도시락 매대가 텅 비었어요", 15, MUTE, 800)
    s.t(1462, 964, "12:40  비가 오기 시작했어요", 15, MUTE, 800)

    # 하단 중계 한 줄
    s.r(0, 1018, W, 62, INK)
    s.r(0, 1022, W, 58, "#fff6e0")
    s.t(30, 1062, "12:47", 24, ME_D, 900)
    s.t(120, 1062, "손님 2명이 AI 가게에서 도시락을 못 찾고 길을 건너와요. 내 도시락은 6개 남았어요!", 22, INK, 800)
    (OUT / "screen2.svg").write_text(s.svg(), encoding="utf-8")


# ======================= 화면 3: 결과 =======================
def screen3():
    s = S("#ffe9b0")
    rnd = random.Random(2)
    for _ in range(80):  # 꽃가루
        s.r(rnd.randrange(0, W, 4), rnd.randrange(0, 200, 4), 8, 8, [RED, BLUE, ME, AI, "#9b6be0"][rnd.randrange(5)], 0.8)
    logo(s)
    s.sprite(60, 100, TROPHY, {"y": "#ffcc33", "d": "#c08a12"}, 10)
    s.t(160, 160, "5일 영업 끝! 이겼어요", 50, INK, 900)
    s.t(162, 196, "오피스가 · 12월 16일 판", 19, MUTE, 800)
    manager(s, 760, 92, 9)
    s.bubble(830, 96, 200, 56, [("오늘은 내가 이김!", 17, None)])
    robot(s, 1060, 104, 7)
    s.bubble(1120, 108, 230, 56, [("장부엔 있었는데...", 16, None)], fill="#e9f3ff", border="#2c6fb8")

    tiles = [("순이익", "2,184,500", "AI 1,962,300", True), ("폐기율", "3.1%", "AI 1.8%", False),
             ("결품 시간", "2시간 10분", "AI 19시간 40분", True), ("떠난 손님", "31명", "AI 88명", True)]
    for i, (k, a, b, win) in enumerate(tiles):
        tx = 40 + i * 272
        s.box(tx, 230, 256, 112, "#ffffff", ME_D if win else INK, 4)
        s.t(tx + 20, 262, k, 16, MUTE, 800)
        s.t(tx + 20, 300, a, 26, INK, 900)
        s.t(tx + 20, 328, b, 15, AI_D, 900)

    # 그래프(계단식)
    gx, gy, gw, gh = 40, 370, 1080, 380
    s.box(gx, gy, gw, gh, CREAM, INK, 6)
    s.t(gx + 24, gy + 42, "AI 가게 도시락 — 장부 vs 매대", 21, INK, 900)
    s.r(gx + 600, gy + 26, 36, 8, AI); s.t(gx + 646, gy + 38, "장부", 15, INK, 800)
    s.r(gx + 720, gy + 26, 36, 8, BLUE); s.t(gx + 766, gy + 38, "매대(실제)", 15, INK, 800)
    px0, py0, pw, ph = gx + 70, gy + 70, gw - 110, gh - 130
    s.r(px0, py0, pw, ph, "#fffdf6")
    for j in range(5):
        yy = py0 + j * ph / 4
        s.r(px0, yy, pw, 2, CREAM2)
        s.t(px0 - 12, yy + 6, str(20 - j * 5), 14, MUTE, 800, "end")
    for d in range(5):
        s.t(px0 + pw * (d + 0.5) / 5, py0 + ph + 28, f"{d + 1}일째", 15, INK, 800, "middle")

    def pt(t, v):
        return px0 + pw * t / 5, py0 + ph * (1 - v / 20)
    shelf_v = [16, 12, 7, 3, 14, 14, 10, 5, 1, 15, 15, 9, 4, 0, 0, 0, 0, 0, 0, 0, 13, 8, 3, 1, 1]
    ledger_v = [16, 12, 7, 3, 14, 14, 10, 5, 1, 15, 15, 11, 7, 5, 5, 5, 5, 5, 5, 5, 18, 12, 8, 6, 6]
    n = len(shelf_v)
    x1, _ = pt(13 * 5 / n, 0); x2, _ = pt(20 * 5 / n, 0)
    for k in range(0, int(x2 - x1), 8):  # 빗금
        s.r(x1 + k, py0, 4, ph, RED, 0.12)
    tag(s, x1 + 10, py0 + 8, "결품 19시간 40분", "#ffecea", RED, 15)
    for vals, col, off in [(ledger_v, AI, -4), (shelf_v, BLUE, 4)]:
        for i, v in enumerate(vals):
            x, y = pt(i * 5 / n, v)
            xn, _ = pt((i + 1) * 5 / n, v)
            s.r(x, y - 4 + off, xn - x, 8, col)
            if i + 1 < n:
                _, y2 = pt((i + 1) * 5 / n, vals[i + 1])
                s.r(xn - 4, min(y, y2) - 4 + off, 8, abs(y2 - y) + 8, col)
    s.box(x1 + 20, py0 + 60, 300, 90, "#ffecea", RED, 4, shadow=False)
    s.t(x1 + 170, py0 + 94, "장부 5개 · 매대 0개", 18, RED, 900, "middle")
    s.t(x1 + 170, py0 + 124, "AI는 다음 날까지 발주 안 함", 15, INK, 800, "middle")

    # 복기
    ry = 772
    s.box(40, ry, 1080, 250, CREAM, INK, 6)
    s.t(62, ry + 42, "복기", 21, INK, 900)
    notes = [(AI, "AI가 놓친 것", "3일째 오후 도시락 매대가 비었는데 장부엔 5개. 손님 23명 중 14명이 내 가게로 왔어요."),
             (ME, "내가 잘한 것", "비 오기 전날 우산·컵라면 발주를 올렸어요. 우산 9개로 31,500원 더 남겼어요."),
             (RED, "내가 놓친 것", "2일째 점심, 둘 다 계산대에 묶여 컵라면 매대가 47분 비었어요.")]
    for i, (c, t_, body) in enumerate(notes):
        yy = ry + 66 + i * 44
        s.r(62, yy, 136, 32, INK); s.r(65, yy + 3, 130, 26, c)
        s.t(130, yy + 23, t_, 15, "#ffffff", 900, "middle")
        s.t(214, yy + 23, body, 16, INK, 800)
    s.box(62, ry + 196, 1036, 40, "#e9f3ff", "#2c6fb8", 4, shadow=False)
    s.t(80, ry + 223, "현장에서는", 15, "#2c6fb8", 900)
    s.t(180, ry + 223, "장부에 재고가 남아 있으면 자동발주는 다시 주문하지 않아요. 매대를 직접 보는 일이 발주만큼 중요해요.", 15, INK, 800)

    # 공유 카드
    cx, cy, cw = 1160, 230, 720
    s.box(cx, cy, cw, 560, CREAM, INK, 6)
    s.t(cx + 28, cy + 44, "결과 공유", 21, INK, 900)
    s.box(cx + 28, cy + 66, cw - 56, 360, "#ffffff", INK, 4, shadow=False)
    s.t(cx + 52, cy + 108, "STORE DUEL 12/16 · 오피스가", 20, ME_D, 900)
    s.t(cx + 52, cy + 138, "AI 점장 상대 승! 순이익 +222,200", 17, INK, 800)
    cols = ["매출", "폐기", "결품", "손님", "그날"]
    grid = ["gygg g".replace(" ", "g"), "grryr", "ggggg", "ygggg", "gyggg"]
    cmap = {"g": ME, "y": YEL, "r": RED}
    for j, c in enumerate(cols):
        s.t(cx + 190 + j * 80 + 28, cy + 180, c, 14, MUTE, 800, "middle")
    for i, row in enumerate(grid):
        s.t(cx + 130, cy + 222 + i * 44, f"{i + 1}일", 15, INK, 800, "middle")
        for j, v in enumerate(row[:5]):
            s.r(cx + 190 + j * 80, cy + 196 + i * 44, 56, 38, INK)
            s.r(cx + 194 + j * 80, cy + 200 + i * 44, 48, 30, cmap[v])
            s.r(cx + 194 + j * 80, cy + 200 + i * 44, 48, 6, "#ffffff", 0.4)
    s.t(cx + cw / 2, cy + 458, "같은 날 오피스가 점장 중 38%가 AI를 이겼어요", 17, INK, 900, "middle")
    s.btn(cx + 28, cy + 480, 300, 56, "결과 이미지 복사", ME, "#ffffff", 18)
    s.btn(cx + 346, cy + 480, 160, 56, "다시 하기", CREAM, INK, 18)
    s.btn(cx + 524, cy + 480, 168, 56, "다른 동네", CREAM, INK, 18)
    # 기록
    s.box(cx, 812, cw, 210, CREAM, INK, 6)
    s.t(cx + 28, 852, "점장 기록", 21, INK, 900)
    for i, (n_, r_, c) in enumerate([("오피스가", "3승 1패", ME_D), ("주거지", "2승 0패", ME_D), ("대학가", "0승 2패", AI_D)]):
        s.t(cx + 28, 896 + i * 36, n_, 17, MUTE, 800)
        s.t(cx + 190, 896 + i * 36, r_, 18, c, 900)
    s.t(cx + cw - 28, 896, "역세권 열리기까지", 15, MUTE, 800, "end")
    s.t(cx + cw - 28, 934, "대학가 1승", 24, AI_D, 900, "end")
    (OUT / "screen3.svg").write_text(s.svg(), encoding="utf-8")


if __name__ == "__main__":
    screen1(); screen2(); screen3()
    print("ok")
