// v2/index.html 한 장 만들기: src를 묶고, 글꼴은 쓰는 글자만 남겨 넣음.
// 쓰는 법: npm i && npm run build
import { build } from 'esbuild';
import subsetFont from 'subset-font';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const V2 = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), ROOT = path.join(V2, '..');
const r = await build({ entryPoints: [path.join(V2, 'src/main.js')], bundle: true, minify: true, format: 'iife', write: false, target: 'es2020', legalComments: 'none', charset: 'utf8' });
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script'), css = readFileSync(path.join(V2, 'src/style.css'), 'utf8'), src = ['main', 'ui', 'sim', 'world', 'art'].map(f => readFileSync(path.join(V2, `src/${f}.js`), 'utf8')).join('') + css;
let ascii = ''; for (let c = 32; c < 127; c++) ascii += String.fromCharCode(c);
const text = [...new Set(src + ascii + '₩·…−×→↑↓←‘’“”%▲▼')].join('');
const font = async w => (await subsetFont(readFileSync(path.join(ROOT, `assets/fonts/Pretendard-${w}.otf`)), text, { targetFormat: 'woff2' })).toString('base64');
const [reg, bold] = await Promise.all([font('Regular'), font('Bold')]);
writeFileSync(path.join(V2, 'index.html'), `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="theme-color" content="#14161d">
<title>STORE DUEL · 모퉁이 편의점</title>
<meta name="description" content="길 건너에 AI 편의점이 생겼어요. 닷새 동안 누가 더 남길까요?">
<meta property="og:type" content="website"><meta property="og:title" content="STORE DUEL · 모퉁이 편의점"><meta property="og:description" content="길 건너에 AI 편의점이 생겼어요. 닷새 동안 누가 더 남길까요?"><meta property="og:url" content="https://rustyhaa.github.io/store-duel/"><meta property="og:image" content="https://rustyhaa.github.io/store-duel/v2/share.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(readFileSync(path.join(V2, 'src/icon.svg'), 'utf8').trim())}"><link rel="apple-touch-icon" href="icon.png"><link rel="manifest" href="app.webmanifest">
<meta name="claude:search" content="편의점 점장이 되어 길 건너 AI 편의점과 닷새 동안 이익을 겨루는 3D 웹 게임. 밤에 날씨 예보를 보고 발주하고, 새벽에 들어온 물건을 매대에 채우고, 낮에 손님을 맞아 계산한다. 비 오는 밤거리와 매장을 위에서 내려다보는 경영 시뮬레이션. Convenience store tycoon game.">
<!-- three.js (MIT, © three.js authors) · Pretendard (SIL OFL 1.1) -->
<style>
@font-face{font-family:Pretendard;font-weight:400;src:url(data:font/woff2;base64,${reg}) format('woff2')}
@font-face{font-family:Pretendard;font-weight:700;src:url(data:font/woff2;base64,${bold}) format('woff2')}
${css}
</style>
</head>
<body>
<canvas id="gl"></canvas><div id="fx"></div><div id="ui"></div>
<noscript>자바스크립트를 켜야 게임이 돌아가요.</noscript>
<script>${js}</script>
</body>
</html>
`);
console.log('v2/index.html', Math.round((js.length + css.length + reg.length + bold.length) / 1024) + 'KB', '글자', text.length);
