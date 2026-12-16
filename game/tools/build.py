#!/usr/bin/env python3
"""game/index.html 한 장 만들기.

- data/products.json → game/src/data.js (상품표를 게임에 넣음)
- Pretendard Bold·Regular를 게임에 쓰는 글자만 남겨 woff2로 줄이고 base64로 넣음(서버 없이 더블클릭으로 열리게)
- src/*.js를 순서대로 넣음

쓰는 법: python3 game/tools/build.py   (fontTools, brotli 필요: pip install fonttools brotli)
"""
import base64, io, json, os, string
from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
GAME = os.path.join(ROOT, 'game')
SRC = os.path.join(GAME, 'src')
ORDER = ['data.js', 'engine.js', 'sprites.js', 'ui.js']


def write_data():
    with open(os.path.join(ROOT, 'data', 'products.json'), encoding='utf-8') as f:
        d = json.load(f)
    keep = ['id', 'name', 'category', 'price', 'cost', 'shelf_life_days', 'demand', 'peak', 'rain', 'heat', 'shrink', 'buy', 'sub']
    prods = [{k: p[k] for k in keep if k in p} for p in d['products']]
    cats = [{'id': c['id'], 'name': c['name']} for c in d['categories']]
    js = ('// 자동 생성: game/tools/build.py (원본 data/products.json)\n'
          'var SD_DATA = ' + json.dumps({'categories': cats, 'products': prods}, ensure_ascii=False, separators=(',', ':')) + ';\n')
    with open(os.path.join(SRC, 'data.js'), 'w', encoding='utf-8') as f:
        f.write(js)


def font_b64(path, text):
    opts = subset.Options()
    opts.flavor = 'woff2'
    opts.layout_features = ['*']
    opts.name_IDs = ['*']
    opts.notdef_outline = True
    font = TTFont(path)
    sub = subset.Subsetter(options=opts)
    sub.populate(text=text)
    sub.subset(font)
    buf = io.BytesIO()
    font.flavor = 'woff2'
    font.save(buf)
    return base64.b64encode(buf.getvalue()).decode('ascii')


def main():
    if os.path.exists(os.path.join(ROOT, 'data', 'products.json')):
        write_data()
    scripts = []
    for name in ORDER:
        with open(os.path.join(SRC, name), encoding='utf-8') as f:
            scripts.append('// ---- ' + name + ' ----\n' + f.read())
    code = '\n'.join(scripts)
    chars = set(code) | set(string.printable) | set('₩·…−×→↑↓“”‘’')
    text = ''.join(sorted(c for c in chars if c.isprintable()))
    reg = font_b64(os.path.join(ROOT, 'assets', 'fonts', 'Pretendard-Regular.otf'), text)
    bold = font_b64(os.path.join(ROOT, 'assets', 'fonts', 'Pretendard-Bold.otf'), text)
    html = f"""<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<title>STORE DUEL · 편의점 점장 5일</title>
<style>
/* Pretendard (SIL Open Font License 1.1) — 게임에 쓰는 글자만 남긴 판 */
@font-face {{ font-family: 'Pretendard'; font-weight: 400; src: url(data:font/woff2;base64,{reg}) format('woff2'); }}
@font-face {{ font-family: 'Pretendard'; font-weight: 700; src: url(data:font/woff2;base64,{bold}) format('woff2'); }}
html, body {{ margin: 0; height: 100%; background: #F4F0E8; overflow: hidden; overscroll-behavior: none; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; }}
canvas {{ display: block; touch-action: none; }}
</style>
</head>
<body>
<canvas id="game"></canvas>
<noscript>자바스크립트를 켜야 게임이 돌아가요.</noscript>
<script>
{code}
</script>
<script>
(function () {{
  var go = function () {{ GAME.boot(document.getElementById('game')); }};
  if (document.fonts && document.fonts.load) {{
    Promise.all([document.fonts.load('16px Pretendard'), document.fonts.load('bold 16px Pretendard')]).then(go, go);
  }} else go();
}})();
</script>
</body>
</html>
"""
    out = os.path.join(GAME, 'index.html')
    with open(out, 'w', encoding='utf-8') as f:
        f.write(html)
    print('wrote', out, round(os.path.getsize(out) / 1024), 'KB', '·', len(text), 'glyph chars')


if __name__ == '__main__':
    main()
