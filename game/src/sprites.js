// ===== 도트 스프라이트 (docs: 도트 레퍼런스 규칙 — 16×18칸, 머리 약 55%, 잉크색 외곽선, 색은 소속) =====
var SPR = (function () {
  'use strict';
  var PAL = {
    K: '#342E32', W: '#FFFDF8', L: '#D9D3CA', D: '#969198', N: '#58525C',
    S: '#F3CFB3', s: '#D6A58A', H: '#6B5148',
    G: '#4CAF6E', g: '#2F7D4F', O: '#F0904A', o: '#C0652B', X: '#E0525C', R: '#F0A0A0', Y: '#F5C842',
    M: '#D9D3CA', m: '#969198', C: '#FFFDF8'
  };
  function headCap(c, d) {
    return [
      '....KKKKKKKK....',
      '...K' + rep(d, 8) + 'K...',
      '..K' + d + rep(c, 8) + d + 'K..',
      '..K' + rep(c, 10) + 'K..',
      '.KKKKKKKKKKKKKK.',
      '.KHSSSSSSSSSSHK.',
      '.KSSSKSSSSKSSSK.',
      '.KSSSKSSSSKSSSK.',
      '.KSRRSSSSSSRRSK.',
      '..KSSSSKKSSSSK..'
    ];
  }
  function headHair(h) {
    h = h || 'H';
    return [
      '....KKKKKKKK....',
      '...K' + rep(h, 8) + 'K...',
      '..K' + rep(h, 10) + 'K..',
      '..K' + rep(h, 10) + 'KK.',
      '.K' + h + h + 'SSSSSSS' + h + h + 'K' + h + 'K',
      '.K' + h + 'SSSSSSSSSSK' + h + 'K',
      '.KSSSKSSSSKSSSKK',
      '.KSSSKSSSSKSSSK.',
      '.KSRRSSSSSSRRSK.',
      '..KSSSSKKSSSSK..'
    ];
  }
  function headShort(h) {
    return [
      '....KKKKKKKK....',
      '...K' + rep(h, 8) + 'K...',
      '..K' + rep(h, 10) + 'K..',
      '..K' + h + h + 'SS' + h + 'SSS' + h + h + 'K..',
      '.KK' + h + 'SSSSSSSS' + h + 'KK.',
      '.KSSSSSSSSSSSSK.',
      '.KSSSKSSSSKSSSK.',
      '.KSSSKSSSSKSSSK.',
      '.KSRRSSSSSSRRSK.',
      '..KSSSSKKSSSSK..'
    ];
  }
  function body(t, d, tag, legs) {
    var mid = rep(t, 3) + (tag ? 'Y' : t) + rep(t, 4);
    var rows = [
      '...KKSSSSSSKK...',
      '..KW' + rep(t, 8) + 'WK..',
      '.KSK' + mid + 'KSK.',
      '.KsK' + rep(t, 8) + 'KsK.',
      '..KK' + rep(d, 8) + 'KK..'
    ];
    if (legs === 0) rows.push('...KNNNKKNNNK...', '...KNNK..KNNK...', '...KKK....KKK...');
    else if (legs === 1) rows.push('...KNNNKKNNNK...', '..KNNK....KKK...', '..KKK...........');
    else rows.push('...KNNNKKNNNK...', '...KKK....KNNK..', '...........KKK..');
    return rows;
  }
  function rep(c, n) { var s = ''; for (var i = 0; i < n; i++) s += c; return s; }
  function person(head, t, d, tag, legs, bob) {
    var rows = head.concat(body(t, d, tag, legs)), blank = rep('.', 16);
    return bob ? rows.concat([blank]) : [blank].concat(rows);
  }
  function robot(level, frame) {
    var bl = frame === 0 ? 'Y' : 'O', top;
    if (level === 1) top = ['................', '.......KK.......', '......K' + bl + bl + 'K......', '.......KK.......'];
    else if (level === 2) top = ['................', '...KK......KK...', '..K' + bl + bl + 'K....K' + bl + bl + 'K..', '...KK......KK...'];
    else top = ['................', '...K..K..K..K...', '...KYKYKKYKYK...', '...KYYYYYYYYK...'];
    var face = [
      '..KKKKKKKKKKKK..', '.KMMMMMMMMMMMMK.', '.KMKKKKKKKKKKMK.', '.KMKCCCCCCCCKMK.',
      frame === 0 ? '.KMKCKCCCCKCKMK.' : '.KMKCCCCCCCCKMK.',
      frame === 0 ? '.KMKCKCCCCKCKMK.' : '.KMKCKKCCKKCKMK.',
      '.KMKCCCKKCCCKMK.'
    ];
    var b = ['.KmKKKKKKKKKKmK.', '..KKOOOOOOOOKK..', '.KMKOOOCCOOOKMK.', '.KmKOOOOOOOOKmK.', '..KKooooooooKK..',
      '...KmmmKKmmmK...', '...KmmK..KmmK...', '...KKK....KKK...'];
    return top.concat(face, b);
  }
  var WEATHER = {
    sun: ['................', '.......Y........', '..Y....Y....Y...', '...Y.......Y....', '......KKKK......', '.....KYYYYK.....',
      '....KYYYYYYK....', '.YY.KYKYYKYK.YY.', '....KYYYYYYK....', '....KYRYYRYK....', '.....KYKKYK.....', '......KKKK......',
      '...Y.......Y....', '..Y....Y....Y...', '.......Y........', '................'],
    cloud: ['................', '................', '................', '.....KKKK.......', '....KWWWWKKK....', '..KKWWWWWWWWK...',
      '.KWWWWWWWWWWWK..', '.KWWKWWWWKWWWK..', '.KWWWWWKKWWWWK..', '..KKKKKKKKKKK...', '................', '................',
      '................', '................', '................', '................'],
    rain: ['................', '................', '.....KKKK.......', '....KWWWWKKK....', '..KKWWWWWWWWK...', '.KWWWWWWWWWWWK..',
      '.KWWKWWWWKWWWK..', '.KWWWWWKKWWWWK..', '..KKKKKKKKKKK...', '................', '...D...D...D....', '..D...D...D.....',
      '......D...D.....', '....D...D.......', '...D...D........', '................'],
    cold: ['................', '.....KKKK.......', '....KWWWWKKK....', '..KKWWWWWWWWK...', '.KWWWWWWWWWWWK..', '.KWWKWWWWKWWWK..',
      '.KWWWWWKKWWWWK..', '..KKKKKKKKKKK...', '................', '...W.....W......', '..WDW...WDW.....', '...W..W..W......',
      '.....WDW......W.', '......W......WDW', '..............W.', '................'],
    // 폭염: 빨강은 문제 전용이라 노란 해 + 회색 아지랑이
    heat: ['................', '..Y....Y....Y...', '...Y.......Y....', '......KKKK......', '.....KYYYYK.....', '....KYYYYYYK....',
      '.YY.KYKYYKYK.YY.', '....KYYYYYYK....', '....KYRYYRYK....', '.....KYKKYK.....', '......KKKK......', '................',
      '..DD..DD..DD....', '.D..DD..DD..D...', '..DD..DD..DD....', '................']
  };
  var COIN = ['................', '.....KKKKKK.....', '...KKYYYYYYKK...', '..KYYYYYYYYYYK..', '..KYYYKKKKYYYK..', '.KYYYKYYYYYYYYK.',
    '.KYYYKYYYYYYYYK.', '.KYYYKYYYYYYYYK.', '.KYYYKYYYYYYYYK.', '..KYYYKKKKYYYK..', '..KYYYYYYYYYYK..', '...KKYYYYYYKK...',
    '.....KKKKKK.....', '................'];
  var TROPHY = ['................', '..KKKKKKKKKKKK..', '.KYKYYYYYYYYKYK.', '.KYKYYYYWYYYKYK.', '.KYKYYYYWYYYKYK.', '..KKYYYYYYYYKK..',
    '....KYYYYYYK....', '.....KYYYYK.....', '......KYYK......', '......KYYK......', '.....KYYYYK.....', '....KKKKKKKK....',
    '....KYYYYYYK....', '....KKKKKKKK....'];

  var cache = {};
  function mk(w, h) {
    if (typeof document !== 'undefined' && document.createElement) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
    return new OffscreenCanvas(w, h);
  }
  function render(rows, scale, key) {
    if (key && cache[key]) return cache[key];
    var h = rows.length, w = rows[0].length;
    var c = mk(w * scale, h * scale), x = c.getContext('2d');
    for (var y = 0; y < h; y++) for (var i = 0; i < w; i++) {
      var ch = rows[y][i]; if (!PAL[ch]) continue;
      x.fillStyle = PAL[ch]; x.fillRect(i * scale, y * scale, scale, scale);
    }
    if (key) cache[key] = c;
    return c;
  }
  // 캐릭터 종류: mgr(점장, 초록 모자) · alba(알바, 초록 옷) · temp(단기 알바) · cust0~3(손님, 회색 계열)
  function char(kind, legs, bob, scale) {
    var key = kind + ':' + legs + ':' + bob + ':' + scale, rows;
    if (cache[key]) return cache[key];
    if (kind === 'mgr') rows = person(headCap('G', 'g'), 'G', 'g', true, legs, bob);
    else if (kind === 'alba') rows = person(headHair('H'), 'G', 'g', false, legs, bob);
    else if (kind === 'temp') rows = person(headShort('N'), 'G', 'g', false, legs, bob);
    else if (kind === 'cust0') rows = person(headCap('D', 'N'), 'L', 'D', false, legs, bob);
    else if (kind === 'cust1') rows = person(headHair('H'), 'W', 'L', false, legs, bob);
    else if (kind === 'cust2') rows = person(headShort('K'), 'L', 'D', false, legs, bob);
    else rows = person(headHair('N'), 'D', 'N', false, legs, bob);
    return render(rows, scale, key);
  }
  function bot(level, frame, scale) { return render(robot(level, frame), scale, 'bot' + level + frame + ':' + scale); }
  function weather(kind, scale) { return render(WEATHER[kind] || WEATHER.cloud, scale, 'w' + kind + scale); }
  function coin(scale) { return render(COIN, scale, 'coin' + scale); }
  function trophy(scale) { return render(TROPHY, scale, 'tro' + scale); }
  return { PAL: PAL, char: char, bot: bot, weather: weather, coin: coin, trophy: trophy, mk: mk };
})();
