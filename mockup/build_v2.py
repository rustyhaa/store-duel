"""시안 v2: 섞은 그림체(매장 = 16px 타일 도트, 표·그래프 = Pretendard 두 굵기).

규칙(docs/design.md 디자인 원칙, 도트 레퍼런스 조사 결과)
- 바탕 무채색 8색 + 포인트 4색. 초록 = 내 편, 주황 = AI, 빨강 = 장부·매대 불일치·결품·폐기만, 노랑 = 돈·강조·맑음.
- 캐릭터 16x18칸, 머리 약 55%, 점 눈·볼 홍조, 잉크색 외곽선. 손님은 회색 옷.
- AI 레벨은 로봇 머리 장식: 안테나 1개(신입) · 2개(경력) · 왕관(본사 자동발주 AI).
- 글자는 Pretendard Bold(제목·숫자) · Regular(나머지)만.

python3 mockup/build_v2.py [출력 폴더]   (기본: mockup/png/v2)
"""
from PIL import Image, ImageDraw, ImageFont, ImageOps
import os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "png", "v2")
os.makedirs(OUT, exist_ok=True)
FB = os.path.join(ROOT, "assets", "fonts", "Pretendard-Bold.otf")
FR = os.path.join(ROOT, "assets", "fonts", "Pretendard-Regular.otf")
_fc = {}
def F(sz, b=False):
    k = (sz, b)
    if k not in _fc:
        _fc[k] = ImageFont.truetype(FB if b else FR, sz)
    return _fc[k]

# ---------------- 색 ----------------
PAL = {
    'K': (52, 46, 50), 'W': (255, 253, 248), 'L': (217, 211, 202), 'D': (150, 145, 152),
    'N': (88, 82, 92), 'S': (243, 207, 179), 's': (214, 165, 138), 'H': (107, 81, 72),
    'G': (76, 175, 110), 'g': (47, 125, 79),
    'O': (240, 144, 74), 'o': (192, 101, 43),
    'X': (224, 82, 92), 'R': (240, 160, 160),
    'Y': (245, 200, 66),
    'M': (217, 211, 202), 'm': (150, 145, 152), 'C': (255, 253, 248),
}
INK, WHITE, LG, MG, DG = PAL['K'], PAL['W'], PAL['L'], PAL['D'], PAL['N']
GREEN, GREEN_D, ORANGE, ORANGE_D, RED, YELLOW = PAL['G'], PAL['g'], PAL['O'], PAL['o'], PAL['X'], PAL['Y']
BG = (246, 241, 231)          # 바탕(종이)
LINE = (230, 222, 208)        # 표 구분선
FLOOR_A, FLOOR_B = (250, 247, 240), (238, 233, 223)
WALL = (120, 112, 118)
STREET = (196, 190, 184)
GREEN_T = (224, 242, 230)     # 초록 옅게(내 편 배경)
ORANGE_T = (252, 232, 214)    # 주황 옅게(AI 배경)
RED_T = (250, 224, 226)       # 빨강 옅게(문제 구간)
YELLOW_T = (252, 241, 205)    # 노랑 옅게(돈)

# ---------------- 스프라이트 (레퍼런스와 같은 칸 그림) ----------------
def grid(rows, w=16):
    for i, r in enumerate(rows):
        assert len(r) == w, (i, len(r), r)
    return rows

def head_cap(c, d):
    return ["....KKKKKKKK....", "...K" + d * 8 + "K...", "..K" + d + c * 8 + d + "K..", "..K" + c * 10 + "K..",
            ".KKKKKKKKKKKKKK.", ".KHSSSSSSSSSSHK.", ".KSSSKSSSSKSSSK.", ".KSSSKSSSSKSSSK.",
            ".KSRRSSSSSSRRSK.", "..KSSSSKKSSSSK.."]

def head_cap_happy(c, d):   # 웃는 눈(^ ^)
    return ["....KKKKKKKK....", "...K" + d * 8 + "K...", "..K" + d + c * 8 + d + "K..", "..K" + c * 10 + "K..",
            ".KKKKKKKKKKKKKK.", ".KHSSSSSSSSSSHK.", ".KSSKSKSSKSKSSK.", ".KSSSSSSSSSSSSK.",
            ".KSRRSSKKSSRRSK.", "..KSSSSSSSSSSK.."]

def head_hair():
    return ["....KKKKKKKK....", "...KHHHHHHHHK...", "..KHHHHHHHHHHK..", "..KHHHHHHHHHHKK.",
            ".KHHSSSSSSSHHKHK", ".KHSSSSSSSSSSKHK", ".KSSSKSSSSKSSSKK", ".KSSSKSSSSKSSSK.",
            ".KSRRSSSSSSRRSK.", "..KSSSSKKSSSSK.."]

def body(t, d, tag=True, legs=0):
    mid = t * 3 + ("Y" if tag else t) + t * 4
    rows = ["...KKSSSSSSKK...", "..KW" + t * 8 + "WK..", ".KSK" + mid + "KSK.", ".KsK" + t * 8 + "KsK.",
            "..KK" + d * 8 + "KK.."]
    if legs == 0:
        rows += ["...KNNNKKNNNK...", "...KNNK..KNNK...", "...KKK....KKK..."]
    elif legs == 1:
        rows += ["...KNNNKKNNNK...", "..KNNK....KKK...", "..KKK..........."]
    else:
        rows += ["...KNNNKKNNNK...", "...KKK....KNNK..", "...........KKK.."]
    return rows

def person(h, t, d, tag=True, legs=0):
    return grid(["." * 16] + h + body(t, d, tag, legs))

def mgr(legs=0, happy=False):
    return person(head_cap_happy('G', 'g') if happy else head_cap('G', 'g'), 'G', 'g', True, legs)
def alba(legs=0):
    return person(head_hair(), 'G', 'g', False, legs)
def cust1(legs=0):
    return person(head_cap('D', 'N'), 'L', 'D', False, legs)
def cust2(legs=0):
    return person(head_hair(), 'W', 'L', False, legs)

def robot(level=1, sad=False):
    if level == 1:
        top = ["................", ".......KK.......", "......KYYK......", ".......KK......."]
    elif level == 2:
        top = ["................", "...KK......KK...", "..KYYK....KYYK..", "...KK......KK..."]
    else:
        top = ["................", "...K..K..K..K...", "...KYKYKKYKYK...", "...KYYYYYYYYK..."]
    face = [".KKKKKKKKKKKKKK."[0:0] + "..KKKKKKKKKKKK..", ".KMMMMMMMMMMMMK.", ".KMKKKKKKKKKKMK.", ".KMKCCCCCCCCKMK."]
    if sad:
        face += [".KMKCKKCCKKCKMK.", ".KMKCCCCCCCCKMK.", ".KMKCCKKKKCCKMK."]
    else:
        face += [".KMKCKCCCCKCKMK.", ".KMKCKCCCCKCKMK.", ".KMKCCCKKCCCKMK."]
    bodyr = [".KmKKKKKKKKKKmK.", "..KKOOOOOOOOKK..", ".KMKOOOCCOOOKMK.", ".KmKOOOOOOOOKmK.",
             "..KKooooooooKK..", "...KmmmKKmmmK...", "...KmmK..KmmK...", "...KKK....KKK..."]
    return grid(top + face + bodyr)

def weather(kind):
    sun = ["................", ".......Y........", "..Y....Y....Y...", "...Y.......Y....", "......KKKK......",
           ".....KYYYYK.....", "....KYYYYYYK....", ".YY.KYKYYKYK.YY.", "....KYYYYYYK....", "....KYRYYRYK....",
           ".....KYKKYK.....", "......KKKK......", "...Y.......Y....", "..Y....Y....Y...", ".......Y........",
           "................"]
    cloud = ["................", "................", ".....KKKK.......", "....KWWWWKKK....", "..KKWWWWWWWWK...",
             ".KWWWWWWWWWWWK..", ".KWWKWWWWKWWWK..", ".KWWWWWKKWWWWK..", "..KKKKKKKKKKK..."]
    if kind == "sun":
        return grid(sun)
    if kind == "rain":
        return grid(cloud + ["................", "...D...D...D....", "..D...D...D.....", "......D...D.....",
                             "....D...D.......", "...D...D........", "................", "................"][:7])
    if kind == "cloud":
        return grid(["................"] * 3 + cloud + ["................"] * 4)
    if kind == "hot":   # 폭염: 큰 해 + 회색 아지랑이 (빨강은 문제 신호 전용이라 쓰지 않음)
        return grid(["................", "......KKKK......", "....KKYYYYKK....", "...KYYYYYYYYK...",
                     "..KYYYKYYKYYYK..", "..KYYYKYYKYYYK..", "..KYRRYYYYRRYK..", "...KYYYKKYYYK...",
                     "....KKYYYYKK....", "......KKKK......", "................", "..D..D..D..D....",
                     ".D..D..D..D.....", "..D..D..D..D....", "................", "................"])

def coin():
    return grid(["..KKKK..", ".KYYYYK.", "KYYKKYYK", "KYKYYYYK", "KYKYYYYK", "KYYKKYYK", ".KYYYYK.", "..KKKK.."], 8)

def lock():
    return grid(["..KKKK..", ".K....K.", ".K....K.", "KKKKKKKK", "KLLLLLLK", "KLLKKLLK", "KLLLLLLK", "KKKKKKKK"], 8)

def trophy():
    return grid(["..KKKKKKKKKKKK..", "KKKYYYYYYYYYYKKK", "KYKYYYYYYYYWYKYK", "KYKYYYYYYYYWYKYK",
                 ".KKYYYYYYYYYYKK.", "...KYYYYYYYYK...", "....KYYYYYYK....", ".....KKYYKK.....",
                 "......KYYK......", ".....KKYYKK.....", "....KYYYYYYK....", "....KKKKKKKK...."])

def sparkle():
    return grid(["...K...", "..KYK..", "KKYYYKK", "KYYWYYK", "KKYYYKK", "..KYK..", "...K..."], 7)

def render(rows, scale):
    h, w = len(rows), len(rows[0])
    im = Image.new("RGBA", (w * scale, h * scale), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch in PAL:
                d.rectangle([x * scale, y * scale, (x + 1) * scale - 1, (y + 1) * scale - 1], fill=PAL[ch])
    return im

def sprite(img, rows, x, y, scale, flip=False, shadow=True):
    sp = render(rows, scale)
    if flip:
        sp = ImageOps.mirror(sp)
    if shadow:
        w, h = sp.size
        sh = Image.new("RGBA", (w, h + scale), (0, 0, 0, 0))
        ImageDraw.Draw(sh).ellipse([3 * scale, h - scale * 1.2, w - 3 * scale, h + scale * 0.6], fill=(59, 42, 48, 70))
        img.alpha_composite(sh, (int(x), int(y)))
    img.alpha_composite(sp, (int(x), int(y)))

# ---------------- 정돈된 화면 도구 ----------------
class Canvas:
    def __init__(self, w=1920, h=1080, bg=BG):
        self.im = Image.new("RGBA", (w, h), bg)
        self.d = ImageDraw.Draw(self.im)

    def t(self, x, y, s, sz=22, b=False, c=INK, a="la"):
        self.d.text((x, y), s, font=F(sz, b), fill=c, anchor=a)

    def tw(self, s, sz=22, b=False):
        return self.d.textlength(s, font=F(sz, b))

    def panel(self, x0, y0, x1, y1, fill=WHITE, outline=INK, r=14, w=3):
        self.d.rounded_rectangle([x0 + 4, y0 + 5, x1 + 4, y1 + 5], radius=r, fill=(226, 218, 204))
        self.d.rounded_rectangle([x0, y0, x1, y1], radius=r, fill=fill, outline=outline, width=w)

    def box(self, x0, y0, x1, y1, fill=WHITE, outline=INK, r=8, w=2):
        self.d.rounded_rectangle([x0, y0, x1, y1], radius=r, fill=fill, outline=outline, width=w)

    def button(self, x0, y0, x1, y1, label, primary=False, sz=24):
        if primary:
            self.d.rounded_rectangle([x0, y0 + 5, x1, y1 + 5], radius=10, fill=GREEN_D)
            self.d.rounded_rectangle([x0, y0, x1, y1], radius=10, fill=GREEN, outline=INK, width=3)
            self.t((x0 + x1) / 2, (y0 + y1) / 2, label, sz, True, WHITE, "mm")
        else:
            self.d.rounded_rectangle([x0, y0 + 5, x1, y1 + 5], radius=10, fill=LG)
            self.d.rounded_rectangle([x0, y0, x1, y1], radius=10, fill=WHITE, outline=INK, width=3)
            self.t((x0 + x1) / 2, (y0 + y1) / 2, label, sz, True, INK, "mm")

    def tag(self, x, y, label, color, sz=18, text=WHITE):
        w = self.tw(label, sz, True) + 24
        self.d.rounded_rectangle([x, y, x + w, y + sz + 14], radius=8, fill=color, outline=INK, width=2)
        self.t(x + w / 2, y + (sz + 14) / 2, label, sz, True, text, "mm")
        return w

    def bubble(self, x0, y0, x1, y1, tail=None, outline=INK, fill=WHITE, w=3):
        d = self.d
        if tail:
            tx, ty, side = tail
            if side == "down":
                d.polygon([(tx - 10, y1 - 2), (tx + 10, y1 - 2), (tx, ty)], fill=fill, outline=outline)
            elif side == "left":
                d.polygon([(x0 + 2, ty - 12), (x0 + 2, ty + 12), (tx, ty)], fill=fill, outline=outline)
            else:
                d.polygon([(tx - 10, y0 + 2), (tx + 10, y0 + 2), (tx, ty)], fill=fill, outline=outline)
        d.rounded_rectangle([x0, y0, x1, y1], radius=10, fill=fill, outline=outline, width=w)
        if tail:
            tx, ty, side = tail
            if side == "left":
                d.line([x0 + 1, ty - 10, x0 + 1, ty + 10], fill=fill, width=4)
            else:
                yy = y1 - 2 if side == "down" else y0 + 1
                xx = tail[3] if len(tail) > 3 else tx
                d.line([xx - 8, yy, xx + 8, yy], fill=fill, width=4)

    def logo(self, x=28, y=22):
        self.d.rounded_rectangle([x, y, x + 330, y + 56], radius=12, fill=INK)
        self.t(x + 20, y + 28, "STORE DUEL", 28, True, WHITE, "lm")
        self.t(x + 196, y + 28, "길 건너 AI 점장", 18, False, LG, "lm")

    def icon(self, rows, x, y, scale):
        self.im.alpha_composite(render(rows, scale), (int(x), int(y)))

    def save(self, name):
        self.im.convert("RGB").save(os.path.join(OUT, name))

T = 16
Z = 3
TS = T * Z   # 48px 타일

def floor(c, x0, y0, cols, rows_):
    for ty in range(rows_):
        for tx in range(cols):
            col = FLOOR_A if (tx + ty) % 2 == 0 else FLOOR_B
            c.d.rectangle([x0 + tx * TS, y0 + ty * TS, x0 + (tx + 1) * TS - 1, y0 + (ty + 1) * TS - 1], fill=col)

def shelf(c, x0, y0, wt, fill_ratio=1.0, label=None, outline_red=False, side="top"):
    """매대 한 줄(가로 wt 타일, 높이 1타일). 상품은 무채색 상자만."""
    d = c.d
    x1 = x0 + wt * TS
    d.rectangle([x0, y0 + 6, x1, y0 + TS + 6], fill=INK)
    d.rectangle([x0 + 3, y0 + 9, x1 - 3, y0 + TS + 3], fill=LG)
    slots = list(range(x0 + 9, x1 - 12, 15))
    n = round(len(slots) * fill_ratio)
    shades = "WWLW"
    for i, xx in enumerate(slots[:n]):
        d.rectangle([xx, y0 + 15, xx + 9, y0 + 30], fill=PAL[shades[i % 4]], outline=INK)
        d.rectangle([xx, y0 + 33, xx + 9, y0 + 45], fill=PAL[shades[(i + 1) % 4]], outline=INK)
    if outline_red:
        d.rectangle([x0 - 5, y0 + 1, x1 + 5, y0 + TS + 11], outline=RED, width=4)
    if label:
        lw = c.tw(label, 16) + 16
        ly = y0 - 24 if side == "top" else y0 + TS + 12
        d.rounded_rectangle([x0, ly, x0 + lw, ly + 24], radius=6, fill=WHITE, outline=INK, width=2)
        c.t(x0 + 8, ly + 12, label, 16, False, INK, "lm")

def fridge(c, x0, y0, ht, fill_ratio=1.0, label=None, outline_red=False):
    """벽 냉장고(세로 ht 타일, 폭 1타일)."""
    d = c.d
    y1 = y0 + ht * TS
    d.rectangle([x0, y0, x0 + TS, y1], fill=INK)
    d.rectangle([x0 + 3, y0 + 3, x0 + TS - 3, y1 - 3], fill=(232, 236, 238))
    rows_ = list(range(y0 + 10, y1 - 14, 16))
    n = round(len(rows_) * fill_ratio)
    for i, yy in enumerate(rows_):
        d.line([x0 + 4, yy + 12, x0 + TS - 4, yy + 12], fill=MG, width=2)
        if i < n:
            for k in range(3):
                d.rectangle([x0 + 9 + k * 11, yy, x0 + 16 + k * 11, yy + 10], fill=PAL["WLW"[k]], outline=INK)
    if outline_red:
        d.rectangle([x0 - 5, y0 - 5, x0 + TS + 5, y1 + 5], outline=RED, width=4)
    if label:
        lw = c.tw(label, 16) + 16
        d.rounded_rectangle([x0, y0 - 28, x0 + lw, y0 - 4], radius=6, fill=WHITE, outline=INK, width=2)
        c.t(x0 + 8, y0 - 16, label, 16, False, INK, "lm")

def counter(c, x0, y0, wt):
    d = c.d
    d.rectangle([x0, y0, x0 + wt * TS, y0 + TS], fill=INK)
    d.rectangle([x0 + 3, y0 + 3, x0 + wt * TS - 3, y0 + TS - 3], fill=MG)
    d.rectangle([x0 + 12, y0 - 18, x0 + 42, y0 + 6], fill=INK)
    d.rectangle([x0 + 15, y0 - 15, x0 + 39, y0 + 3], fill=WHITE)

def storage(c, x0, y0, wt, ht, boxes):
    d = c.d
    d.rectangle([x0, y0, x0 + wt * TS, y0 + ht * TS], fill=(226, 220, 210), outline=INK, width=3)
    c.t(x0 + 10, y0 + 8, "창고", 16, True, DG)
    for i in range(boxes):
        bx = x0 + 12 + (i % 4) * 30
        by = y0 + ht * TS - 36 - (i // 4) * 26
        d.rectangle([bx, by, bx + 24, by + 22], fill=LG, outline=INK, width=2)
        d.line([bx + 3, by + 8, bx + 21, by + 8], fill=MG, width=2)

def door(c, x0, y0):
    c.d.rectangle([x0, y0, x0 + 2 * TS, y0 + 10], fill=(200, 222, 228), outline=INK, width=2)

def store(c, x0, y0, cols, rows_, mine):
    floor(c, x0, y0, cols, rows_)
    c.d.rectangle([x0, y0, x0 + cols * TS - 1, y0 + TS - 1], fill=WALL)
    c.d.rectangle([x0, y0 + TS - 6, x0 + cols * TS - 1, y0 + TS - 1], fill=INK)
    c.d.rectangle([x0, y0, x0 + cols * TS, y0 + rows_ * TS], outline=INK, width=4)

# =====================================================================
# 화면 1: 상권과 AI 레벨 고르기
# =====================================================================
def screen1():
    c = Canvas()
    c.logo()
    c.t(392, 50, "어디에 가게를 차릴까요? 길 건너엔 AI 점장이 이미 문을 열었어요", 26, True, INK, "lm")

    # ---- 지도(도트) ----
    mx, my, cols, rows_ = 28, 104, 24, 19   # 24x19 타일 = 1152x912
    c.d.rectangle([mx, my, mx + cols * TS, my + rows_ * TS], fill=(236, 231, 221))
    for ty in range(rows_):            # 바닥 점무늬
        for tx in range(cols):
            if (tx * 7 + ty * 3) % 5 == 0:
                px, py = mx + tx * TS + 20, my + ty * TS + 22
                c.d.rectangle([px, py, px + 5, py + 5], fill=(222, 216, 205))
    # 길: 가로 1줄, 세로 1줄
    ry = my + 9 * TS
    rx = mx + 11 * TS
    c.d.rectangle([mx, ry, mx + cols * TS, ry + 2 * TS], fill=STREET)
    c.d.rectangle([rx, my, rx + 2 * TS, my + rows_ * TS], fill=STREET)
    for k in range(0, cols * TS, 48):
        c.d.rectangle([mx + k + 8, ry + TS - 3, mx + k + 30, ry + TS + 3], fill=WHITE)
    for k in range(0, rows_ * TS, 48):
        if not (ry - my - 10 < k < ry - my + 2 * TS):
            c.d.rectangle([rx + TS - 3, my + k + 8, rx + TS + 3, my + k + 30], fill=WHITE)
    c.d.rectangle([mx, my, mx + cols * TS, my + rows_ * TS], outline=INK, width=4)

    def building(tx, ty, wt, ht, roof=DG, win=True):
        x0, y0 = mx + tx * TS, my + ty * TS
        x1, y1 = x0 + wt * TS, y0 + ht * TS
        c.d.rectangle([x0 + 6, y0 + 8, x1 + 6, y1 + 8], fill=(210, 203, 192))
        c.d.rectangle([x0, y0, x1, y1], fill=LG, outline=INK, width=3)
        c.d.rectangle([x0, y0, x1, y0 + 16], fill=roof, outline=INK, width=3)
        if win:
            for yy in range(y0 + 30, y1 - 24, 30):
                for xx in range(x0 + 16, x1 - 20, 28):
                    c.d.rectangle([xx, yy, xx + 14, yy + 16], fill=WHITE, outline=INK, width=2)

    # 주거지(왼쪽 위)
    building(1, 1, 3, 4); building(5, 1, 3, 3); building(1, 6, 2, 2, win=False); building(4, 5, 3, 3)
    # 오피스가(오른쪽 위) — 높은 건물
    building(14, 1, 2, 7, INK); building(17, 1, 3, 7, INK); building(21, 2, 2, 6, INK)
    # 대학가(왼쪽 아래)
    building(1, 12, 6, 4, DG); building(8, 12, 2, 3)
    c.d.rectangle([mx + 3 * TS + 20, my + 12 * TS - 30, mx + 4 * TS + 28, my + 12 * TS + 4], fill=LG, outline=INK, width=3)
    # 역세권(오른쪽 아래, 잠김)
    sx0, sy0 = mx + 14 * TS, my + 13 * TS
    c.d.rectangle([sx0, sy0, sx0 + 6 * TS, sy0 + 3 * TS], fill=(226, 220, 210), outline=INK, width=3)
    c.d.rectangle([sx0, sy0, sx0 + 6 * TS, sy0 + 30], fill=DG, outline=INK, width=3)
    c.t(sx0 + 3 * TS, sy0 + 15, "지하철역", 16, True, WHITE, "mm")
    c.d.rectangle([sx0 + 2 * TS + 24, sy0 + 2 * TS, sx0 + 3 * TS + 24, sy0 + 3 * TS], fill=INK)

    # 오피스가 선택: 내 가게 자리(초록 테두리) + 길 건너 AI 가게
    shop_me = (mx + 14 * TS, my + 9 * TS - 64)
    c.d.rectangle([mx + 13 * TS + 8, my + 8 * TS - 10, mx + 24 * TS - 8, my + 11 * TS + 2 * TS - 8], outline=GREEN, width=5)

    def mini_shop(x, y, mine):
        col = GREEN if mine else ORANGE
        c.d.rectangle([x, y, x + 2 * TS, y + TS + 8], fill=WHITE, outline=INK, width=3)
        c.d.rectangle([x, y, x + 2 * TS, y + 16], fill=col, outline=INK, width=3)
        for k in range(4):
            c.d.line([x + 6 + k * 24, y + 3, x + 6 + k * 24, y + 13], fill=WHITE, width=4)
        c.d.rectangle([x + 34, y + 30, x + 62, y + TS + 8], fill=(200, 222, 228), outline=INK, width=2)
    mini_shop(mx + 15 * TS, my + 8 * TS - 4, True)
    mini_shop(mx + 20 * TS, my + 11 * TS + 10, False)
    sprite(c.im, mgr(), mx + 17 * TS + 4, my + 8 * TS - 18, 3)
    sprite(c.im, robot(2), mx + 22 * TS + 4, my + 11 * TS - 4, 3)
    c.bubble(mx + 18 * TS + 10, my + 10 * TS - 26, mx + 22 * TS + 20, my + 10 * TS + 14, (mx + 22 * TS + 0, my + 11 * TS - 4, "down"))
    c.t(mx + 20 * TS + 15, my + 10 * TS - 6, "점심 줄은 제가 이겨요", 16, False, INK, "mm")

    # 상권 이름표
    def area_label(x, y, name, sub, sel=False, locked=False):
        w = 190
        c.d.rounded_rectangle([x, y, x + w, y + 64], radius=10, fill=WHITE, outline=GREEN if sel else INK, width=4 if sel else 3)
        c.t(x + 16, y + 20, name, 22, True, MG if locked else INK, "lm")
        c.t(x + 16, y + 46, sub, 16, False, MG, "lm")
        if locked:
            c.icon(lock(), x + w - 40, y + 14, 3)
    area_label(mx + 6 * TS, my + 6 * TS + 20, "주거지", "쉬움 · 저녁·주말")
    area_label(mx + 13 * TS + 24, my + 11 * TS + 18, "오피스가", "보통 · 점심 폭발", sel=True)
    area_label(mx + 7 * TS + 30, my + 16 * TS - 6, "대학가", "보통 · 심야")
    area_label(mx + 20 * TS + 8, my + 16 * TS + 20, "역세권", "어려움 · 준비 중", locked=True)

    # ---- 오른쪽 패널 ----
    px0, py0, px1, py1 = 1212, 104, 1892, 1016
    c.panel(px0, py0, px1, py1)
    c.t(px0 + 32, py0 + 44, "오피스가", 36, True, INK, "lm")
    c.t(px0 + 32 + c.tw("오피스가", 36, True) + 16, py0 + 48, "난이도 보통", 20, False, MG, "lm")
    rows = [("하루 손님", "약 620명", "주말엔 절반 아래"), ("피크", "11:40~12:50", "계산대 하나면 줄이 서요"),
            ("잘 팔리는 것", "도시락 · 컵커피 · 샐러드", ""), ("함정", "금요일 저녁 뚝", "주말 도시락은 폐기 각")]
    y = py0 + 92
    for k, v, sub in rows:
        c.d.line([px0 + 28, y - 10, px1 - 28, y - 10], fill=LINE, width=2)
        c.t(px0 + 32, y + 6, k, 20, False, MG)
        c.t(px0 + 220, y + 2, v, 24, True, INK)
        if sub:
            c.t(px0 + 220, y + 34, sub, 17, False, MG)
        y += 70 if sub else 56

    # 5일 날씨(유일한 랜덤 사건)
    y += 6
    c.t(px0 + 32, y, "이번 판 5일 날씨", 20, True, INK)
    c.t(px1 - 32, y + 2, "무작위로 바뀌는 건 날씨뿐", 16, False, MG, "ra")
    wx = [("월", "sun", "맑음"), ("화", "sun", "맑음"), ("수", "rain", "비"), ("목", "cloud", "흐림"), ("금", "hot", "폭염")]
    for i, (dname, k, nm) in enumerate(wx):
        bx = px0 + 32 + i * 124
        c.box(bx, y + 34, bx + 112, y + 158, fill=WHITE, outline=INK, w=2)
        c.t(bx + 56, y + 52, dname, 18, True, INK, "mm")
        c.icon(weather(k), bx + 32, y + 66, 3)
        c.t(bx + 56, y + 138, nm, 16, False, DG, "mm")

    # AI 레벨 고르기
    y += 186
    c.t(px0 + 32, y, "길 건너 AI 점장", 20, True, INK)
    c.t(px1 - 32, y + 2, "이기면 다음 점장이 열려요", 16, False, MG, "ra")
    lv = [(1, "신입 점장", "장부만 보고 발주", "이긴 적 있음", False, False),
          (2, "경력 점장", "요일은 보는데 비는 늦게 알아요", "", True, False),
          (3, "본사 자동발주 AI", "예보까지 보고 미리 발주", "경력 점장을 이기면", False, True)]
    for i, (lvl, name, desc, note, sel, locked) in enumerate(lv):
        bx = px0 + 32 + i * 208
        bw, bh = 196, 216
        c.d.rounded_rectangle([bx, y + 32, bx + bw, y + 32 + bh], radius=12,
                              fill=ORANGE_T if sel else (WHITE if not locked else (240, 236, 228)),
                              outline=ORANGE if sel else INK, width=5 if sel else 2)
        r = robot(lvl)
        sp = render(r, 4)
        if locked:
            sp = Image.blend(sp, Image.new("RGBA", sp.size, (0, 0, 0, 0)), 0.55)
        c.im.alpha_composite(sp, (bx + bw // 2 - 32, y + 44))
        c.t(bx + bw / 2, y + 44 + 76 + 22, f"Lv{lvl}", 16, True, ORANGE_D if not locked else MG, "mm")
        c.t(bx + bw / 2, y + 44 + 76 + 46, name, 19, True, INK if not locked else MG, "mm")
        c.t(bx + bw / 2, y + 44 + 76 + 72, desc if len(desc) <= 12 else desc[:desc.find(' ', 6)], 15, False, DG, "mm")
        if len(desc) > 12:
            c.t(bx + bw / 2, y + 44 + 76 + 92, desc[desc.find(' ', 6) + 1:], 15, False, DG, "mm")
        if locked:
            c.icon(lock(), bx + bw - 36, y + 44, 3)
            c.t(bx + bw / 2, y + 32 + bh - 4, note, 14, False, MG, "mb")
        elif note:
            c.t(bx + bw / 2, y + 32 + bh - 4, note, 14, False, GREEN_D, "mb")

    # 오늘의 판 + 시작
    y += 268
    c.t(px0 + 32, y + 4, "12월 16일 판 · 오늘 오피스가에서 경력 점장을 이긴 점장", 17, False, DG)
    c.t(px1 - 32, y, "38%", 30, True, INK, "ra")
    c.button(px0 + 32, py1 - 92, px1 - 32, py1 - 28, "이 동네에 가게 열기", primary=True, sz=28)
    c.save("screen1.png")

# =====================================================================
# 화면 2: 영업 중
# =====================================================================
def screen2():
    c = Canvas()
    c.logo()
    # 날짜·시간
    c.box(380, 22, 650, 78, r=12, w=3)
    c.t(400, 50, "3일째 · 수", 22, True, INK, "lm")
    c.t(632, 50, "12:47", 30, True, INK, "rm")
    # 날씨
    c.box(668, 22, 812, 78, r=12, w=3)
    c.icon(weather("rain"), 676, 26, 3)
    c.t(732, 50, "비", 22, True, INK, "lm")
    # 속도
    for i, (lab, on) in enumerate([("❚❚", False), ("1x", True), ("2x", False)]):
        bx = 830 + i * 72
        c.d.rounded_rectangle([bx, 22, bx + 62, 78], radius=10, fill=GREEN if on else WHITE, outline=INK, width=3)
        if lab == "❚❚":
            c.d.rectangle([bx + 21, 37, bx + 27, 63], fill=INK); c.d.rectangle([bx + 35, 37, bx + 41, 63], fill=INK)
        else:
            c.t(bx + 31, 50, lab, 22, True, WHITE if on else INK, "mm")
    # 발주 마감
    c.box(1058, 22, 1508, 78, r=12, w=3)
    c.t(1076, 38, "다음 발주 마감 · 내일 오전 10:00", 16, False, DG, "lm")
    c.t(1076, 62, "21시간 13분 남음", 20, True, INK, "lm")
    c.d.rounded_rectangle([1300, 54, 1490, 68], radius=7, fill=LG)
    c.d.rounded_rectangle([1300, 54, 1300 + int(190 * 0.12), 68], radius=7, fill=INK)
    # 현금(노랑 = 돈)
    c.d.rounded_rectangle([1530, 22, 1892, 78], radius=12, fill=YELLOW_T, outline=INK, width=3)
    c.icon(coin(), 1548, 34, 4)
    c.t(1594, 50, "현금", 18, False, DG, "lm")
    c.t(1876, 50, "₩3,418,200", 28, True, INK, "rm")

    # 날씨 알림 줄
    c.box(28, 98, 1332, 146, r=10, w=2)
    c.icon(weather("rain"), 40, 102, 2)
    c.t(84, 122, "비가 와요. 우산이랑 컵라면 찾는 손님이 늘어나요.", 20, False, INK, "lm")
    c.t(1312, 122, "내일: 흐림", 18, False, MG, "rm")

    # ---- 두 가게 ----
    cols, rws = 12, 12
    lx, ly = 40, 214
    rx = lx + cols * TS + 2 * TS + 16
    # 길
    c.d.rectangle([lx + cols * TS, ly + TS, rx, ly + rws * TS], fill=STREET)
    for k in range(5):
        yy = ly + 6 * TS + k * 26
        c.d.rectangle([lx + cols * TS + 14, yy, rx - 14, yy + 13], fill=WHITE)
    store(c, lx, ly, cols, rws, True)
    store(c, rx, ly, cols, rws, False)
    # 이름표
    c.tag(lx, ly - 46, "내 가게", GREEN, 20)
    w = c.tag(rx, ly - 46, "AI 편의점", ORANGE, 20)
    c.t(rx + w + 12, ly - 30, "Lv2 경력 점장", 18, True, ORANGE_D, "lm")

    def XM(tx):
        return lx + tx * TS
    def XA(tx):
        return rx + tx * TS

    # 내 가게: 창고(왼쪽 위) · 매대 3줄 · 도시락 냉장고(길 쪽) · 계산대
    storage(c, XM(0), ly + TS + 8, 3, 3, 12)
    fridge(c, XM(0), ly + 6 * TS + 4, 5, 0.9, "유제품")
    shelf(c, XM(3) + 24, ly + 2 * TS + 8, 4, 1.0, "음료")
    shelf(c, XM(3) + 24, ly + 4 * TS + 10, 4, 0.95, "과자·간식")
    shelf(c, XM(3) + 24, ly + 6 * TS + 12, 4, 0.12, "컵라면·즉석")   # 거의 빔(창고엔 많음)
    fridge(c, XM(11), ly + 2 * TS, 6, 0.55, "도시락·김밥")
    counter(c, XM(6), ly + 9 * TS, 3)
    door(c, XM(9), ly + rws * TS - 8)
    sprite(c.im, mgr(1), XM(1) + 2, ly + 4 * TS - 4, Z)                # 창고에서 실사 중
    sprite(c.im, alba(), XM(8) - 4, ly + 8 * TS - 6, Z)                    # 계산대 뒤
    q = [(XM(5) + 10, ly + 10 * TS + 4), (XM(4) + 18, ly + 10 * TS + 12), (XM(3) + 24, ly + 10 * TS + 4),
         (XM(2) + 30, ly + 10 * TS + 12), (XM(1) + 34, ly + 10 * TS + 4)]
    for i, (qx, qy) in enumerate(q):
        sprite(c.im, cust1(0) if i % 2 == 0 else cust2(0), qx, qy, Z)
    sprite(c.im, cust2(2), XM(9) + 10, ly + 5 * TS + 20, Z, flip=True)
    sprite(c.im, cust1(1), XM(8) + 30, ly + 2 * TS + 40, Z)
    c.bubble(XM(3) + 16, ly + 7 * TS + 30, XM(3) + 16 + 200, ly + 7 * TS + 74, None)
    c.t(XM(3) + 16 + 100, ly + 7 * TS + 52, "컵라면 창고 24 · 매대 2", 17, True, INK, "mm")
    c.d.rounded_rectangle([XM(0) + 6, ly + 11 * TS + 12, XM(0) + 86, ly + 11 * TS + 40], radius=6, fill=WHITE, outline=INK, width=2)
    c.t(XM(0) + 46, ly + 11 * TS + 26, "줄 5명", 16, True, INK, "mm")

    # AI 가게: 도시락 냉장고(길 쪽, 비었음) · 매대 3줄 · 창고(오른쪽 위) · 계산대
    fridge(c, XA(0), ly + 2 * TS, 6, 0.0, "도시락·김밥", outline_red=True)   # 장부 5 · 매대 0
    storage(c, XA(9), ly + TS + 8, 3, 3, 8)
    fridge(c, XA(11), ly + 5 * TS + 10, 5, 0.9, "유제품")
    shelf(c, XA(6), ly + 2 * TS + 8, 3, 1.0, "음료")
    shelf(c, XA(6), ly + 4 * TS + 10, 3, 1.0, "과자·간식")
    shelf(c, XA(6), ly + 6 * TS + 12, 3, 0.9, "컵라면·즉석")
    counter(c, XA(6), ly + 9 * TS, 3)
    door(c, XA(1), ly + rws * TS - 8)
    sprite(c.im, robot(2), XA(7), ly + 8 * TS - 10, Z)
    sprite(c.im, cust2(0), XA(6) + 20, ly + 10 * TS + 6, Z, flip=True)
    sprite(c.im, cust1(0), XA(8) + 10, ly + 10 * TS + 14, Z)
    sprite(c.im, cust1(2), XA(1) + 6, ly + 3 * TS - 4, Z, flip=True)   # 빈 도시락 냉장고 앞
    c.bubble(XA(2) + 14, ly + 2 * TS + 12, XA(2) + 168, ly + 2 * TS + 52, (XA(2) - 4, ly + 2 * TS + 32, "left"))
    c.t(XA(2) + 91, ly + 2 * TS + 32, "도시락이 없네…", 16, False, INK, "mm")
    # 핵심 순간: 장부 5 · 매대 0
    bx0, by0 = XA(1) + 20, ly + 5 * TS
    c.bubble(bx0, by0, bx0 + 212, by0 + 92, (XA(1) + 2, by0 + 46, "left"), outline=RED, w=4)
    c.t(bx0 + 106, by0 + 32, "장부 5 · 매대 0", 24, True, RED, "mm")
    c.t(bx0 + 106, by0 + 66, "AI는 아직 몰라요", 16, False, DG, "mm")
    # 길 건너오는 손님(도시락 냉장고 아래 길 위)
    sx = lx + cols * TS + 32
    sprite(c.im, cust2(1), sx, ly + 9 * TS - 6, Z, flip=True)
    c.bubble(sx - 46, ly + 8 * TS + 8, sx + 96, ly + 8 * TS + 46, (sx + 24, ly + 9 * TS - 6, "down"))
    c.t(sx + 25, ly + 8 * TS + 27, "건너가 볼래요", 15, False, INK, "mm")

    # ---- 오른쪽: 오늘 성적 ----
    px0, px1 = 1356, 1892
    c.panel(px0, 98, px1, 520)
    c.t(px0 + 28, 140, "오늘 성적", 26, True, INK, "lm")
    sprite(c.im, mgr(), px1 - 210, 112, 2, shadow=False)
    sprite(c.im, robot(2), px1 - 76, 112, 2, shadow=False)
    rows = [("매출", "412,300", "398,700", None), ("폐기", "18,600", "9,200", None),
            ("결품", "42분", "1시간 35분", "ai"), ("떠난 손님", "6명", "11명", "ai")]
    for i, (k, a, b, bad) in enumerate(rows):
        yy = 200 + i * 58
        c.d.line([px0 + 24, yy - 12, px1 - 24, yy - 12], fill=LINE, width=2)
        c.t(px0 + 28, yy + 12, k, 20, False, MG, "lm")
        c.t(px1 - 160, yy + 12, a, 24, True, INK, "rm")
        c.t(px1 - 28, yy + 12, b, 24, True, INK, "rm")
    yy = 200 + 4 * 58 - 4
    c.d.rounded_rectangle([px0 + 24, yy, px1 - 24, yy + 76], radius=10, fill=GREEN_T)
    c.t(px0 + 42, yy + 22, "누적 격차(순이익)", 18, False, GREEN_D, "lm")
    c.t(px0 + 42, yy + 52, "나 +33,300", 28, True, GREEN_D, "lm")
    # 격차 막대
    c.d.rounded_rectangle([px0 + 290, yy + 44, px1 - 40, yy + 60], radius=8, fill=ORANGE)
    c.d.rounded_rectangle([px0 + 290, yy + 44, px0 + 290 + int((px1 - 40 - px0 - 290) * 0.53), yy + 60], radius=8, fill=GREEN)
    c.d.line([px0 + 290 + int((px1 - 40 - px0 - 290) * 0.5), yy + 38, px0 + 290 + int((px1 - 40 - px0 - 290) * 0.5), yy + 66], fill=INK, width=2)

    # ---- 오른쪽: 내일 아침 들어올 발주 ----
    c.panel(px0, 542, px1, 1006)
    c.t(px0 + 28, 582, "내일 아침 들어올 발주", 24, True, INK, "lm")
    c.t(px0 + 28, 614, "추천대로 52품목 · 내가 고친 3품목", 17, False, MG, "lm")
    orders = [("비닐우산", "2", "10", "내일도 흐림"), ("매운 컵라면(대)", "12", "20", "비 오는 날 1.6배"),
              ("제육 도시락", "11", "9", "금요일 저녁 뚝")]
    for i, (nm, rec, mine, why) in enumerate(orders):
        yy = 650 + i * 74
        c.box(px0 + 24, yy, px1 - 24, yy + 64, fill=WHITE, outline=LINE, r=8, w=2)
        c.t(px0 + 42, yy + 22, nm, 20, True, INK, "lm")
        c.t(px0 + 42, yy + 46, why, 15, False, MG, "lm")
        c.t(px1 - 112, yy + 32, f"추천 {rec}  →", 17, False, MG, "rm")
        c.t(px1 - 44, yy + 32, mine + "개", 24, True, GREEN_D, "rm")
    c.t(px0 + 28, 888, "마감 내일 오전 10:00 · 들어오는 건 모레 아침", 16, False, DG, "lm")
    c.button(px0 + 24, 922, px1 - 24, 980, "발주서 열기", primary=True, sz=22)

    # ---- 아래: 직원 배치 ----
    c.panel(28, 822, 900, 1006)
    c.t(52, 856, "직원 배치", 22, True, INK, "lm")
    c.t(52 + c.tw("직원 배치", 22, True) + 14, 858, "캐릭터를 끌어다 일에 놓아요", 16, False, MG, "lm")
    # 알바 고용(돈)
    c.d.rounded_rectangle([636, 836, 880, 876], radius=8, fill=YELLOW_T, outline=INK, width=2)
    c.icon(coin(), 650, 844, 3)
    c.t(684, 856, "알바 고용 10,320원/시", 16, True, INK, "lm")
    jobs = [("계산", [alba()], "줄 5명", False), ("진열", [], "컵라면 2개 남음", True),
            ("검수", [], "입고 내일 07:00", False), ("실사", [mgr(1)], "창고 세는 중", False), ("폐기", [], "오후 6시 예정", False)]
    for i, (nm, who, note, alert) in enumerate(jobs):
        bx = 48 + i * 168
        c.box(bx, 890, bx + 156, 990, fill=WHITE if who else (244, 240, 232), outline=INK, w=2)
        c.t(bx + 14, 912, nm, 19, True, INK, "lm")
        if who:
            for k, r in enumerate(who):
                c.im.alpha_composite(render(r, 2), (bx + 112 - k * 34, 898))
        else:
            c.d.rounded_rectangle([bx + 104, 902, bx + 142, 942], radius=6, outline=MG, width=2)
            c.t(bx + 123, 922, "+", 20, True, MG, "mm")
        c.t(bx + 14, 966, note, 15, True if alert else False, INK if alert else DG, "lm")

    # ---- 아래: 투자 ----
    c.panel(920, 822, 1332, 1006)
    c.t(944, 856, "투자", 22, True, INK, "lm")
    inv = [("키오스크", "1명 풀림 · 분실 늘어남", "120만"), ("CCTV", "분실 줄어듦", "40만"), ("냉장고 확장", "냉장 칸 +6", "80만")]
    for i, (nm, eff, cost) in enumerate(inv):
        yy = 884 + i * 40
        c.t(944, yy + 16, nm, 18, True, INK, "lm")
        c.t(1076, yy + 16, eff, 15, False, DG, "lm")
        c.icon(coin(), 1236, yy + 6, 3)
        c.t(1312, yy + 16, cost, 18, True, INK, "rm")

    # ---- 문자중계 ----
    c.d.rectangle([0, 1026, 1920, 1080], fill=WHITE)
    c.d.line([0, 1026, 1920, 1026], fill=INK, width=3)
    c.t(28, 1053, "12:47", 22, True, INK, "lm")
    c.t(110, 1053, "손님 2명이 AI 가게에서 도시락을 못 찾고 길을 건너와요. 내 도시락은 6개 남았어요!", 22, False, INK, "lm")
    c.save("screen2.png")

# =====================================================================
# 화면 3: 결과
# =====================================================================
def screen3():
    c = Canvas()
    c.logo()
    # 헤더
    c.icon(trophy(), 40, 104, 7)
    for (sx, sy) in [(18, 96), (150, 92), (140, 168)]:
        c.icon(sparkle(), sx, sy, 3)
    c.t(200, 150, "5일 영업 끝! 이겼어요", 56, True, INK, "lm")
    c.t(202, 200, "오피스가 · 경력 점장(Lv2) · 12월 16일 판", 20, False, DG, "lm")
    sprite(c.im, mgr(0, happy=True), 800, 96, 5)
    c.bubble(900, 104, 1080, 150, None)
    c.t(990, 127, "창고부터 봤죠!", 19, True, INK, "mm")
    sprite(c.im, robot(2, sad=True), 1110, 100, 5)
    c.bubble(1200, 160, 1400, 206, None)
    c.t(1300, 183, "장부엔 있었는데…", 18, False, INK, "mm")

    # 요약 카드 4개
    cards = [("순이익", "2,184,500", "AI 1,962,300"), ("폐기율", "3.1%", "AI 1.8%"),
             ("결품 시간", "2시간 10분", "AI 19시간 40분"), ("떠난 손님", "31명", "AI 88명")]
    for i, (k, me, ai) in enumerate(cards):
        x0 = 28 + i * 276
        c.panel(x0, 240, x0 + 256, 356)
        c.t(x0 + 22, 268, k, 18, False, MG, "lm")
        c.t(x0 + 22, 304, me, 32, True, INK, "lm")
        c.t(x0 + 22, 336, ai, 17, True, ORANGE_D, "lm")

    # 그래프: AI 가게 도시락 장부 vs 매대
    gx0, gy0, gx1, gy1 = 28, 380, 1112, 760
    c.panel(gx0, gy0, gx1, gy1)
    c.t(gx0 + 26, gy0 + 34, "AI 가게 도시락 — 장부 vs 매대", 24, True, INK, "lm")
    # 범례
    lx = gx1 - 330
    c.d.line([lx, gy0 + 34, lx + 36, gy0 + 34], fill=MG, width=6)
    c.t(lx + 46, gy0 + 34, "장부", 18, False, INK, "lm")
    c.d.line([lx + 120, gy0 + 34, lx + 156, gy0 + 34], fill=ORANGE, width=6)
    c.t(lx + 166, gy0 + 34, "매대(실제)", 18, False, INK, "lm")
    ax0, ay0, ax1, ay1 = gx0 + 70, gy0 + 76, gx1 - 30, gy1 - 104
    for v in range(0, 21, 5):
        yy = ay1 - (ay1 - ay0) * v / 20
        c.d.line([ax0, yy, ax1, yy], fill=LINE, width=2)
        c.t(ax0 - 14, yy, str(v), 16, False, MG, "rm")
    ledger = [16, 12, 7, 3, 14, 10, 5, 1, 15, 11, 7, 5, 5, 5, 5, 5, 18, 12, 8, 6]
    shelf_ = [15, 11, 6, 2, 13, 9, 4, 0, 14, 8, 3, 0, 0, 0, 0, 0, 7, 2, 1, 1]
    n = len(ledger)
    stepw = (ax1 - ax0) / n
    def Y(v):
        return ay1 - (ay1 - ay0) * v / 20
    # 문제 구간(빨강 = 장부·매대 불일치) : 11~16칸
    c.d.rectangle([ax0 + 11 * stepw, ay0, ax0 + 16 * stepw, ay1], fill=RED_T)
    def steps(vals, col, w):
        pts = []
        for i, v in enumerate(vals):
            pts += [(ax0 + i * stepw, Y(v)), (ax0 + (i + 1) * stepw, Y(v))]
        c.d.line(pts, fill=col, width=w, joint="curve")
    steps(ledger, MG, 6)
    steps(shelf_, ORANGE, 6)
    # 날짜 + 날씨
    wx = ["sun", "sun", "rain", "cloud", "hot"]
    for dday in range(5):
        cx = ax0 + (dday * 4 + 2) * stepw
        c.t(cx, ay1 + 22, f"{dday + 1}일째", 17, False, INK, "mm")
        c.icon(weather(wx[dday]), cx - 16, ay1 + 38, 2)
        if dday:
            c.d.line([ax0 + dday * 4 * stepw, ay0, ax0 + dday * 4 * stepw, ay1], fill=(220, 212, 198), width=2)
    # 핵심 말풍선
    bx0 = ax0 + 11 * stepw + 20
    by0 = ay0 + 24
    c.bubble(bx0, by0, bx0 + 360, by0 + 92, None, outline=RED, w=4)
    c.t(bx0 + 180, by0 + 30, "장부 5 · 매대 0, 19시간 40분", 22, True, RED, "mm")
    c.t(bx0 + 180, by0 + 64, "장부에 남아 있어서 AI가 발주를 안 했어요", 16, False, DG, "mm")

    # 복기
    c.panel(28, 784, 1112, 1048)
    c.t(52, 818, "복기", 24, True, INK, "lm")
    rv = [("AI가 놓친 것", ORANGE, "3일째 비 오던 날 도시락 매대가 비었는데 장부엔 5개. 손님 23명 중 14명이 길을 건너왔어요."),
          ("내가 잘한 것", GREEN, "비 오기 전날 우산·컵라면 발주를 올렸어요. 우산 9개로 31,500원 더 남겼어요."),
          ("내가 놓친 것", RED, "2일째 점심, 둘 다 계산대에 묶여 컵라면 매대가 47분 비었어요.")]
    for i, (lab, col, txt) in enumerate(rv):
        yy = 850 + i * 46
        c.d.rounded_rectangle([52, yy, 64, yy + 30], radius=4, fill=col, outline=INK, width=2)
        c.t(78, yy + 15, lab, 18, True, INK, "lm")
        c.t(214, yy + 15, txt, 18, False, INK, "lm")
    c.d.rounded_rectangle([52, 990, 1088, 1032], radius=8, fill=(240, 236, 228))
    c.t(70, 1011, "현장에서는", 18, True, INK, "lm")
    c.t(180, 1011, "장부에 재고가 남아 있으면 자동발주는 다시 주문하지 않아요. 매대를 직접 보는 일이 발주만큼 중요해요.", 17, False, INK, "lm")

    # 오른쪽: 결과 공유
    rx0, rx1 = 1136, 1892
    c.panel(rx0, 240, rx1, 704)
    c.t(rx0 + 28, 276, "결과 공유", 24, True, INK, "lm")
    c.box(rx0 + 28, 304, rx1 - 28, 604, fill=WHITE, outline=INK, r=10, w=2)
    c.t(rx0 + 52, 338, "STORE DUEL 12/16 · 오피스가 · Lv2", 20, True, INK, "lm")
    c.t(rx0 + 52, 368, "경력 점장 상대 승! 순이익 +222,200", 18, False, INK, "lm")
    heads = ["매출", "폐기", "결품", "손님"]
    res = ["GOGG", "GGGG", "OGGG", "GOGG", "GLGG"]
    gx = rx0 + 290
    for j, h in enumerate(heads):
        c.t(gx + j * 100 + 40, 400, h, 15, False, MG, "mm")
    for i in range(5):
        yy = 414 + i * 32
        c.t(rx0 + 196, yy + 13, f"{i + 1}일", 16, True, INK, "rm")
        c.icon(weather(wx[i]), rx0 + 212, yy - 3, 2)
        for j in range(4):
            col = {"G": GREEN, "O": ORANGE, "L": LG}[res[i][j]]
            c.d.rounded_rectangle([gx + j * 100, yy, gx + j * 100 + 80, yy + 26], radius=5, fill=col, outline=INK, width=2)
    c.t((rx0 + rx1) / 2, 586, "초록 = 내가 이긴 칸 · 주황 = AI가 이긴 칸 · 회색 = 비김", 14, False, MG, "mm")
    c.t((rx0 + rx1) / 2, 626, "같은 날 오피스가 점장 중 38%가 경력 점장을 이겼어요", 17, False, DG, "mm")
    c.button(rx0 + 28, 648, rx0 + 340, 694, "결과 이미지 복사", primary=True, sz=20)
    c.button(rx0 + 356, 648, rx0 + 548, 694, "다시 하기", sz=20)
    c.button(rx0 + 564, 648, rx1 - 28, 694, "다른 동네", sz=20)

    # 오른쪽 아래: 새 점장 열림 + 기록
    c.panel(rx0, 728, rx1, 1048)
    c.d.rounded_rectangle([rx0 + 24, 748, rx1 - 24, 850], radius=10, fill=ORANGE_T)
    sprite(c.im, robot(3), rx0 + 40, 752, 5, shadow=False)
    c.t(rx0 + 136, 784, "본사 자동발주 AI가 열렸어요", 24, True, INK, "lm")
    c.t(rx0 + 136, 818, "예보까지 보고 미리 발주해요. 틈은 낮 동안의 장부 차이뿐.", 16, False, DG, "lm")
    c.t(rx0 + 28, 878, "점장 기록", 20, True, INK, "lm")
    hdr = ["신입", "경력", "본사 AI"]
    for j, h in enumerate(hdr):
        c.t(rx0 + 330 + j * 160, 878, h, 16, True, ORANGE_D, "mm")
    rec = [("오피스가", ["3승 0패", "1승 1패", "새로 열림"]), ("주거지", ["2승 0패", "0승 1패", "잠김"]),
           ("대학가", ["1승 1패", "잠김", "잠김"])]
    for i, (area, vals) in enumerate(rec):
        yy = 912 + i * 42
        c.d.line([rx0 + 24, yy - 16, rx1 - 24, yy - 16], fill=LINE, width=2)
        c.t(rx0 + 28, yy + 4, area, 18, False, INK, "lm")
        for j, v in enumerate(vals):
            col = MG if v == "잠김" else (ORANGE_D if v == "새로 열림" else INK)
            c.t(rx0 + 330 + j * 160, yy + 4, v, 18, v not in ("잠김",), col, "mm")
    c.save("screen3.png")

screen1(); screen2(); screen3()
print("ok", OUT)
