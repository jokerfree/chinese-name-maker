/* ============================================================
 * 中式起名 · 生成逻辑 (generator.js)
 * 纯函数，无 DOM 依赖，浏览器与 Node 通用
 * ============================================================ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) { module.exports = factory(require('./data.js')); }
  else { root.NameGen = factory(root.NAME_DATA); }
})(typeof self !== 'undefined' ? self : this, function (DATA) {
  'use strict';

  var GAN = DATA.GAN, ZHI = DATA.ZHI, ZODIAC = DATA.ZODIAC;
  var CHARS = DATA.CHARS;

  /* ---------- 工具 ---------- */

  function randInt(n) { return Math.floor(Math.random() * n); }
  function pick(arr) { return arr[randInt(arr.length)]; }
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = randInt(i + 1);
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function dedupe(arr, key) {
    var seen = {}, out = [];
    arr.forEach(function (x) {
      var k = key ? x[key] : x;
      if (seen[k]) return;
      seen[k] = 1; out.push(x);
    });
    return out;
  }

  var TONE_CHARS = 'aeiou\u00fc';
  var MARKS = {
    1: '\u0101\u0113\u012b\u014d\u016b\u01d6',
    2: '\u00e1\u00e9\u00ed\u00f3\u00fa\u01d8',
    3: '\u01ce\u011b\u01d0\u01d2\u01d4\u01da',
    4: '\u00e0\u00e8\u00ec\u00f2\u00f9\u01dc'
  };

  // shan1 -> shān
  function toneMark(py) {
    var mm = /^([a-z]+?)([1-5])$/.exec(py);
    if (!mm) return py;
    var body = mm[1], t = +mm[2];
    if (t === 5) return body;
    var idx = -1, i;
    for (i = 0; i < 3; i++) { // a e o 优先
      var c = 'aeo'.charAt(i);
      var at = body.indexOf(c);
      if (at >= 0) { idx = at; break; }
    }
    if (idx < 0) {
      var li = body.lastIndexOf('i'), lu = body.lastIndexOf('u');
      idx = Math.max(li, lu);
    }
    var vi = TONE_CHARS.indexOf(body.charAt(idx));
    var mark = MARKS[t].charAt(vi);
    return body.slice(0, idx) + mark + body.slice(idx + 1);
  }

  function toneOf(py) { var m = /([1-5])$/.exec(py); return m ? +m[1] : 0; }
  function isPing(py) { var t = toneOf(py); return t === 1 || t === 2; }
  function pingze(py) {
    var t = toneOf(py);
    if (t === 1 || t === 2) return '平';
    if (t === 3 || t === 4) return '仄';
    return '轻';
  }

  function charByName(c) {
    for (var i = 0; i < CHARS.length; i++) if (CHARS[i].c === c) return CHARS[i];
    return null;
  }

  // 天干地支 / 生肖
  function ganZhi(year) {
    if (!year || year < 0) return null;
    var i = ((year - 4) % 60 + 60) % 60;
    var gi = i % 10, zi = i % 12;
    return {
      gan: GAN[gi], zhi: ZHI[zi], zodiac: ZODIAC[zi],
      ganzhi: GAN[gi] + ZHI[zi],
      ganWx: DATA.GAN_WX[gi], zhiWx: DATA.ZHI_WX[zi]
    };
  }

  function surnameStrokes(s) {
    if (!s) return null;
    if (DATA.SURNAME_STROKES[s]) return DATA.SURNAME_STROKES[s];
    return null;
  }

  /* ---------- 候选筛选 ---------- */

  // 五行：UI 下拉用拼音值，这里映射到汉字（也兼容直接传汉字）
  var WX_MAP = { 'jin': '金', 'mu': '木', 'shui': '水', 'huo': '火', 'tu': '土' };

  var STYLE_TAGS = {
    nature:   ['自然', '山水', '天象', '花木'],
    poem:     ['诗词', '文雅'],
    lucky:    ['吉庆'],
    elegant:  ['文雅', '品德', '智慧'],
    strong:   ['刚健', '志向'],
    gentle:   ['温婉'],
    grand:    ['大气', '排行']
  };

  function filterCandidates(opts) {
    opts = opts || {};
    var styles = opts.styles || [];
    var wx = WX_MAP[opts.wx] || opts.wx || 'auto';
    var gender = opts.gender || 'any';
    var avoid = (opts.avoidChars || '').split(/[\s,，、;；]+/).filter(Boolean);
    var avoidPy = (opts.avoidPinyin || []).map(function (p) { return String(p).replace(/[1-5]$/, '').trim(); }).filter(Boolean);

    var pool = CHARS.filter(function (ch) {
      if (gender === 'm' && ch.g === 'f') return false;
      if (gender === 'f' && ch.g === 'm') return false;
      if (wx === 'bazi') {
        var miss = opts.baziMissing || [];
        if (miss.length && miss.indexOf(ch.wx) < 0) return false;
      } else if (wx !== 'any' && wx !== 'auto') {
        if (ch.wx !== wx) return false;
      }
      if (styles.length) {
        var ok = false;
        styles.forEach(function (s) {
          var tags = STYLE_TAGS[s];
          if (s === 'poem') {
            if ((tags && tags.some(function (t) { return ch.t.indexOf(t) >= 0; })) || ch.s) ok = true;
          } else if (tags && tags.some(function (t) { return ch.t.indexOf(t) >= 0; })) {
            ok = true;
          }
        });
        if (!ok) return false;
      }
      if (avoid.indexOf(ch.c) >= 0) return false;
      if (avoidPy.indexOf(ch.py.replace(/[1-5]$/, '')) >= 0) return false;
      return true;
    });
    return pool;
  }

  /* ---------- 谐音检查（带声调，避免误报） ---------- */
  function homophoneWarnings(chars) {
    var bad = {};
    DATA.BAD_SYLLABLES.forEach(function (p) { bad[p] = 1; });
    return chars.filter(function (ch) { return bad[ch.py]; }).map(function (ch) {
      return '“' + ch.c + '”（' + toneMark(ch.py) + '）可能谐音不佳，请自行斟酌';
    });
  }

  /* ---------- 名字评分（音韵/五行） ---------- */
  function scoreChars(chars) {
    var score = 0;
    var tones = chars.map(function (c) { return toneOf(c.py); });
    var wxs = chars.map(function (c) { return c.wx; });
    for (var i = 0; i < tones.length - 1; i++) {
      score += (tones[i] === tones[i + 1]) ? -2 : 1;
    }
    var uniqWx = dedupe(wxs);
    score += uniqWx.length >= Math.min(2, chars.length) ? 2 : -1;
    var pys = chars.map(function (c) { return c.py; });
    if (dedupe(pys).length === pys.length) score += 1; else score -= 2;
    // 末字响亮：避免与前字同声调
    if (tones.length > 1 && tones[tones.length - 1] !== tones[tones.length - 2]) score += 1;
    return score;
  }

  function describeChar(ch) {
    if (!ch) return null;
    return {
      c: ch.c, py: ch.py, pyMark: toneMark(ch.py), wx: ch.wx, m: ch.m,
      s: ch.s || '', t: ch.t, st: ch.st, g: ch.g,
      ping: pingze(ch.py), tone: toneOf(ch.py)
    };
  }

  /* ---------- 单名生成 ---------- */

  function genIndividual(opts) {
    opts = opts || {};
    var surname = (opts.surname || '').trim();
    var nameLen = opts.count || 2;
    var numNames = opts.numNames || 5;
    var poem = !!opts.poem;
    var wx = opts.wx || 'auto';
    var styles = opts.styles || [];

    var pool = filterCandidates(opts);
    if (!pool.length) return { names: [], error: '没有符合当前条件的字，请放宽筛选条件' };
    // 典故匹配用宽松池（忽略 poem 风格标签，避免典故字被风格过滤掉）
    var looseOpts = Object.assign({}, opts, { styles: (opts.styles || []).filter(function (s) { return s !== 'poem'; }) });

    var results = [];
    var usedFull = {};

    // 诗词典故模式：优先从典故库取
    if (poem && nameLen === 2 && DATA.ALLUSIONS.length) {
      var allus = shuffle(DATA.ALLUSIONS);
      for (var a = 0; a < allus.length && results.length < numNames; a++) {
        var al = allus[a];
        var cs = al.chars.map(charByName).filter(Boolean);
        if (cs.length !== al.chars.length) continue;
        if (!matchesOpts(cs, looseOpts)) continue;
        var full = surname + cs.map(function (x) { return x.c; }).join('');
        if (usedFull[full]) continue;
        usedFull[full] = 1;
        results.push(buildName(surname, cs, opts, { allusion: al }));
      }
      if (results.length >= numNames) return finalize(results, opts);
    }

    // 随机生成 + 择优
    var attempts = Math.max(40, numNames * 12);
    var best = [];
    for (var t = 0; t < attempts; t++) {
      var chosen = pickChars(pool, nameLen, opts);
      if (!chosen) continue;
      var full = surname + chosen.map(function (x) { return x.c; }).join('');
      if (usedFull[full]) continue;
      if (surname && full.length < 2) continue;
      usedFull[full] = 1;
      var score = scoreChars(chosen) + (poem ? 0 : Math.random() * 0.6);
      best.push({ chosen: chosen, score: score, full: full });
    }
    best.sort(function (x, y) { return y.score - x.score; });
    var seen = {};
    best.forEach(function (b) {
      if (results.length >= numNames) return;
      var key = b.chosen.map(function (x) { return x.c; }).join('');
      if (seen[key]) return;
      seen[key] = 1;
      results.push(buildName(surname, b.chosen, opts, {}));
    });
    return finalize(results, opts);
  }

  function matchesOpts(chars, opts) {
    var poolCheck = filterCandidates(opts);
    var set = {};
    poolCheck.forEach(function (c) { set[c.c] = 1; });
    return chars.every(function (c) { return !!set[c.c]; });
  }

  function pickChars(pool, n, opts) {
    if (pool.length < 1) return null;
    var pool2 = shuffle(pool);
    var chosen = [];
    var wxs = [];
    var usedC = {}, usedPy = {};
    for (var i = 0; i < pool2.length && chosen.length < n; i++) {
      var ch = pool2[i];
      if (usedC[ch.c]) continue;
      if (usedPy[ch.py]) continue;
      if (chosen.length && chosen[chosen.length - 1].py === ch.py) continue;
      // auto 五行：尽量与前一字不同
      if (opts.wx === 'auto' && chosen.length && ch.wx === chosen[chosen.length - 1].wx) {
        if (Math.random() < 0.55) continue;
      }
      chosen.push(ch);
      usedC[ch.c] = 1; usedPy[ch.py] = 1; wxs.push(ch.wx);
    }
    return chosen.length === n ? chosen : null;
  }

  function buildName(surname, chars, opts, extra) {
    var desc = chars.map(describeChar);
    var ganzhi = opts.birthYear ? ganZhi(+opts.birthYear) : null;
    var wuge = null;
    if (surname) wuge = calcWuge(surname, chars);
    return {
      full: surname + chars.map(function (x) { return x.c; }).join(''),
      surname: surname,
      chars: desc,
      charsC: chars.map(function (x) { return x.c; }),
      pinyin: desc.map(function (d) { return d.pyMark; }).join(' '),
      pingze: desc.map(function (d) { return d.ping; }).join(''),
      wuxing: desc.map(function (d) { return d.wx; }).join(''),
      homophone: homophoneWarnings(chars),
      wuge: wuge,
      ganzhi: ganzhi,
      allusion: extra.allusion || null
    };
  }

  function finalize(list, opts) {
    return {
      names: list,
      count: list.length,
      meta: {
        poolSize: filterCandidates(opts).length,
        wx: opts.wx || 'auto',
        styles: opts.styles || []
      }
    };
  }

  /* ---------- 三才五格（简化娱乐参考） ---------- */

  var NUM_WX = ['水', '木', '木', '火', '火', '土', '土', '金', '金', '水']; // 尾数0-9
  var SHENG = { '木': '火', '火': '土', '土': '金', '金': '水', '水': '木' };

  function calcWuge(surname, chars) {
    var sStrokes = surnameStrokes(surname);
    if (sStrokes == null) return null;
    var givenStrokes = chars.map(function (c) { return c.st; });
    if (givenStrokes.some(function (s) { return !s; })) return null;
    var gStrokes = givenStrokes.reduce(function (a, b) { return a + b; }, 0);
    var lastSurnameStroke = sStrokes; // 单姓；复姓此处近似取总笔画
    var tian = sStrokes + 1;
    var ren = lastSurnameStroke + givenStrokes[0];
    var di = gStrokes;
    var zong = sStrokes + gStrokes;
    var wai = zong - ren + 1;

    function wxOf(n) { return NUM_WX[Math.abs(n) % 10]; }
    var tianWx = wxOf(tian), renWx = wxOf(ren), diWx = wxOf(di);
    var sancai = [tianWx, renWx, diWx];
    var shengCount = 0;
    if (SHENG[tianWx] === renWx) shengCount++;
    if (SHENG[renWx] === diWx) shengCount++;
    var note = shengCount === 2 ? '三才相生，布局顺畅（参考）'
      : shengCount === 1 ? '三才半吉，较为平稳（参考）'
      : '三才相克偏多，可作参考（娱乐性质）';
    return {
      tian: tian, ren: ren, di: di, wai: wai, zong: zong,
      tianWx: tianWx, renWx: renWx, diWx: diWx,
      sancai: sancai, note: note,
      disclaimer: '简化算法，未按《康熙字典》繁体笔画与流派规则细分，仅供娱乐参考'
    };
  }

  /* ---------- 八字排盘（节气按常见日期近似，±1 天，仅供参考） ---------- */
  // 每月之"节"：立春/惊蛰/清明/立夏/芒种/小暑/立秋/白露/寒露/立冬/大雪/小寒
  var JIE = [ {m:2,d:4},{m:3,d:6},{m:4,d:5},{m:5,d:6},{m:6,d:6},{m:7,d:7},{m:8,d:8},{m:9,d:8},{m:10,d:8},{m:11,d:7},{m:12,d:7},{m:1,d:6} ];
  // 五虎遁：年干 -> 寅月天干序号（甲己丙作首…）
  var WUHU = { '甲':2,'乙':4,'丙':6,'丁':8,'戊':0,'己':2,'庚':4,'辛':6,'壬':8,'癸':0 };
  // 五鼠遁：日干 -> 子时天干序号（甲己还加甲…）
  var WUSHU = { '甲':0,'乙':2,'丙':4,'丁':6,'戊':8,'己':0,'庚':2,'辛':4,'壬':6,'癸':8 };

  function shiZhiIdx(hour) { return Math.floor(((hour + 1) % 24) / 2); }

  // 输入公历年月日时(0-23)，返回四柱与五行统计
  function bazi(year, month, day, hour) {
    var y = +year, m = +month, d = +day, h = (hour == null || hour === '') ? 12 : +hour;
    if (!y || !m || !d || m < 1 || m > 12 || d < 1 || d > 31 || h < 0 || h > 23 || isNaN(y)) return null;
    // 月序：1=寅月 … 12=丑月（按"节"近似）
    var jd = JIE[m - 1].d, idx;
    if (m === 1) idx = (d >= jd ? 12 : 11);
    else if (m === 2) idx = (d >= jd ? 1 : 12);
    else idx = (d >= jd ? m - 1 : m - 2);
    // 立春（约2/4）前归上一年
    var yy = (m < 2 || (m === 2 && d < 4)) ? y - 1 : y;
    var yg = GAN[(((yy - 4) % 10) + 10) % 10];
    var yz = ZHI[(((yy - 4) % 12) + 12) % 12];
    var mg = GAN[(WUHU[yg] + idx - 1 + 10) % 10];
    var mz = ZHI[(idx + 1) % 12];
    // 日柱：1900-01-01 = 甲戌（序号10）
    var days = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(1900, 0, 1)) / 86400000);
    var dIdx = (((days % 60) + 60 + 10) % 60);
    var dg = GAN[dIdx % 10], dz = ZHI[dIdx % 12];
    var hzIdx = shiZhiIdx(h);
    var hg = GAN[(WUSHU[dg] + hzIdx) % 10];
    var hz = ZHI[hzIdx];
    var pillars = {
      year:  { gan: yg, zhi: yz, ganzhi: yg + yz },
      month: { gan: mg, zhi: mz, ganzhi: mg + mz },
      day:   { gan: dg, zhi: dz, ganzhi: dg + dz },
      hour:  { gan: hg, zhi: hz, ganzhi: hg + hz }
    };
    var wuxing = { '金': 0, '木': 0, '水': 0, '火': 0, '土': 0 };
    var chars8 = [yg, yz, mg, mz, dg, dz, hg, hz];
    chars8.forEach(function (ch) {
      var gi = GAN.indexOf(ch);
      var zi = ZHI.indexOf(ch);
      var wxCh = gi >= 0 ? DATA.GAN_WX[gi] : DATA.ZHI_WX[zi];
      wuxing[wxCh]++;
    });
    var missing = ['金', '木', '水', '火', '土'].filter(function (e) { return wuxing[e] === 0; });
    return {
      pillars: pillars,
      wuxing: wuxing,
      missing: missing,
      monthIdx: idx,
      note: '节气按常见日期近似（±1 天），晚子时(23:00-24:00)按当日处理；如需精确请核对万年历'
    };
  }

  /* ---------- 家族/字辈 生成 ---------- */

  function genFamily(opts) {
    opts = opts || {};
    var surname = (opts.surname || '').trim();
    var nameLen = opts.nameLen || 2;
    var memberCount = Math.max(1, opts.memberCount || 3);
    var genChar = (opts.genChar || '').trim() || null;      // 字辈共用字
    var genPos = opts.genPos || 1;                          // 1/2/3（名中第几位）
    var rankType = opts.rankType || 'none';                 // none | sequence 名
    var rankSeqName = opts.rankSeqName || '';               // RANK_SEQUENCES 的键
    var rankCustom = (opts.rankCustom || '').trim();        // 自定义排行序列
    var wx = opts.wx || 'auto';
    var styles = opts.styles || [];

    if (genChar && genPos > nameLen) genPos = nameLen;

    var rankSeq = '';
    if (rankType === 'sequence') {
      rankSeq = rankCustom || (DATA.RANK_SEQUENCES[rankSeqName] || '');
    }

    var pool = filterCandidates(opts);
    var freePool = pool;
    // 字辈字若在库中则从候选剔除避免重复
    var genEntry = genChar ? charByName(genChar) : null;
    if (genEntry) freePool = freePool.filter(function (c) { return c.c !== genChar; });

    var usedFull = {};
    var members = [];
    var usedFree = {}; // 尽量让自由位不重复

    for (var i = 0; i < memberCount; i++) {
      var slots = new Array(nameLen); // 每个元素: {c, py, wx, m, s, st, g} 或 null(待填)
      var freeSlots = [];

      if (genChar) {
        slots[genPos - 1] = genEntry ? genEntry : { c: genChar, py: '', wx: '', m: '家族字辈字', s: '', st: 0, g: 'n', t: ['排行'] };
      }
      if (rankSeq) {
        var rc = rankSeq.charAt(i % rankSeq.length);
        var rankEntry = charByName(rc);
        var rpos = -1;
        // 排行字放在未被字辈占用的最后一个位置
        for (var p = nameLen - 1; p >= 0; p--) { if (!slots[p]) { rpos = p; break; } }
        if (rpos >= 0) {
          slots[rpos] = rankEntry ? rankEntry : { c: rc, py: '', wx: '', m: '家族排行字', s: '', st: 0, g: 'n', t: ['排行'] };
        }
      }

      // 填充自由位
      for (var q = 0; q < nameLen; q++) if (!slots[q]) freeSlots.push(q);

      // 从候选池为自由位选字（优先不重复）
      var chosenFree = [];
      var candidates = shuffle(freePool);
      // 先过滤掉已用自由字与同音
      for (var ci = 0; ci < candidates.length && chosenFree.length < freeSlots.length; ci++) {
        var cd = candidates[ci];
        if (usedFree[cd.c]) continue;
        var clash = false;
        for (var j = 0; j < chosenFree.length; j++) if (chosenFree[j].py === cd.py) { clash = true; break; }
        if (clash) continue;
        chosenFree.push(cd);
      }
      // 不足则放宽（允许重复字）
      for (var ci2 = 0; ci2 < candidates.length && chosenFree.length < freeSlots.length; ci2++) {
        var cd2 = candidates[ci2];
        if (chosenFree.some(function (x) { return x.py === cd2.py; })) continue;
        chosenFree.push(cd2);
      }
      // 仍不足则完全随机补
      while (chosenFree.length < freeSlots.length && candidates.length) {
        chosenFree.push(pick(candidates));
      }

      var fi = 0;
      for (var s = 0; s < nameLen; s++) {
        if (!slots[s] && chosenFree[fi]) {
          slots[s] = chosenFree[fi];
          usedFree[chosenFree[fi].c] = 1;
          fi++;
        }
      }
      if (slots.some(function (x) { return !x; })) continue;

      var full = surname + slots.map(function (x) { return x.c; }).join('');
      if (usedFull[full]) continue;
      usedFull[full] = 1;

      members.push({
        index: i,
        label: rankLabel(i, rankSeq),
        full: full,
        chars: slots.map(describeChar),
        pinyin: slots.map(function (x) { return x.py ? toneMark(x.py) : ''; }).filter(Boolean).join(' '),
        pingze: slots.map(function (x) { return x.py ? pingze(x.py) : ''; }).filter(Boolean).join(''),
        wuxing: slots.map(function (x) { return x.wx || ''; }).filter(Boolean).join(''),
        homophone: homophoneWarnings(slots.filter(function (x) { return x.py; }))
      });
      if (members.length >= memberCount) break;
    }

    return {
      members: members,
      count: members.length,
      meta: {
        genChar: genChar, genPos: genPos,
        rankSeq: rankSeq, rankType: rankType,
        poolSize: freePool.length
      }
    };
  }

  function rankLabel(i, rankSeq) {
    if (rankSeq) {
      var c = rankSeq.charAt(i % rankSeq.length);
      return '第' + (i + 1) + '位 · “' + c + '”字辈';
    }
    var ord = ['长', '次', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'];
    return (i < ord.length ? ord[i] : '第' + (i + 1)) + '子';
  }

  /* ---------- 历史/小说风字号（开屏随机优先） ---------- */
  function genHistorical(opts) {
    opts = opts || {};
    var surname = (opts.surname || '').trim();
    var numNames = opts.numNames || 8;
    var pool = shuffle(DATA.HISTORICAL || []);
    var used = {}, names = [];
    for (var i = 0; i < pool.length && names.length < numNames; i++) {
      var h = pool[i];
      var full = surname + h.chars.join('');
      if (used[full]) continue;
      used[full] = 1;
      var desc = h.chars.map(function (ch) {
        var e = charByName(ch);
        return e ? describeChar(e) : { c: ch, py: '', pyMark: '', wx: '', m: '', s: '', t: [], st: 0, g: 'n', ping: '', tone: 0 };
      });
      names.push({
        full: full,
        surname: surname,
        chars: desc,
        charsC: h.chars.slice(),
        pinyin: desc.map(function (d) { return d.pyMark; }).filter(Boolean).join(' '),
        wuxing: desc.map(function (d) { return d.wx; }).filter(Boolean).join(''),
        src: h.src,
        meaning: h.m,
        historical: true
      });
    }
    return { names: names, count: names.length };
  }
  /* ---------- 导出 ---------- */
  return {
    ganZhi: ganZhi,
    bazi: bazi,
    toneMark: toneMark,
    pingze: pingze,
    charByName: charByName,
    surnameStrokes: surnameStrokes,
    filterCandidates: filterCandidates,
    homophoneWarnings: homophoneWarnings,
    calcWuge: calcWuge,
    genIndividual: genIndividual,
    genFamily: genFamily,
    genHistorical: genHistorical,
    STYLE_TAGS: STYLE_TAGS,
    DATA: DATA
  };
});