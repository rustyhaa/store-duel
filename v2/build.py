"""src.html + rules.js + game.js + 도트 그림 + 글꼴(쓰는 글자만) → index.html 한 장. pip install fonttools brotli"""
import base64, io, pathlib
from fontTools import subset
H = pathlib.Path(__file__).parent; A = H.parent
rd = lambda p: p.read_text('utf-8')
src, rules, game, spr = rd(H/'src.html'), rd(H/'rules.js'), rd(H/'game.js'), rd(A/'game/src/sprites.js')
chars = set(src + game) | set(map(chr, range(32, 127)))
def font(name, w):
    o = subset.Options(); o.flavor = 'woff2'; f = subset.load_font(str(A/'assets/fonts'/name), o)
    s = subset.Subsetter(o); s.populate(text=''.join(chars)); s.subset(f); b = io.BytesIO(); f.flavor = 'woff2'; f.save(b)
    return '@font-face{font-family:P;font-weight:%d;src:url(data:font/woff2;base64,%s)}' % (w, base64.b64encode(b.getvalue()).decode())
out = src.replace('/*FONTS*/', font('Pretendard-Regular.otf', 400) + font('Pretendard-Bold.otf', 700)).replace('/*SPRITES*/', spr).replace('/*RULES*/', rules).replace('/*GAME*/', game)
(H/'index.html').write_text(out, 'utf-8'); print(len(out)//1024, 'KB')
