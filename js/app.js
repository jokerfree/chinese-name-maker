/* ============================================================
 * 国风起名 · 界面交互 (app.js)
 * 依赖：data.js -> window.NAME_DATA, generator.js -> window.NameGen
 * ============================================================ */
(function () {
  'use strict';
  var D = window.NAME_DATA;
  var G = window.NameGen;

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function val(id) { var el = $(id); return el ? el.value.trim() : ''; }

  /* ---------- 标签页 ---------- */
  function initTabs() {
    var tabs = document.querySelectorAll('.tab');
    tabs.forEach(function (t) {
      t.addEventListener('click', function () {
        tabs.forEach(function (x) { x.classList.remove('active'); });
        document.querySelectorAll('.panel').forEach(function (p) { p.classList.remove('active'); });
        t.classList.add('active');
        $('panel-' + t.dataset.tab).classList.add('active');
      });
    });
  }

  /* ---------- 多选风格 chips ---------- */
  function initChips() {
    ['s-styles', 'f-styles'].forEach(function (id) {
      var box = $(id);
      if (!box) return;
      box.querySelectorAll('.chip').forEach(function (c) {
        c.addEventListener('click', function () { c.classList.toggle('active'); });
      });
    });
  }

  function selectedStyles(id) {
    var box = $(id);
    if (!box) return [];
    var out = [];
    box.querySelectorAll('.chip.active').forEach(function (c) { out.push(c.dataset.style); });
    return out;
  }

  /* ---------- 干支提示 ---------- */
  function showGanZhi(year, el) {
    if (!el) return;
    var gz = year ? G.ganZhi(+year) : null;
    el.textContent = gz
      ? year + ' 年为 ' + gz.ganzhi + ' 年（' + gz.zodiac + '），天干属' + gz.ganWx + '、地支属' + gz.zhiWx + '。'
      : '';
  }

  /* ---------- 单名生成 ---------- */
  /* ---------- 长辈避讳解析 / 八字卡片 / 族谱导出 ---------- */
  function parseAncestors(str, surname) {
    var chars = [], pys = [];
    if (!str) return { chars: chars, pinyin: pys };
    var skip = surname ? surname.split('') : [];
    String(str).split(/[\s,，、;；]+/).filter(Boolean).forEach(function (n) {
      n.split('').forEach(function (ch) {
        if (!ch || ch === ' ') return;
        if (skip.indexOf(ch) >= 0) return;
        if (chars.indexOf(ch) < 0) chars.push(ch);
        var e = G.charByName(ch);
        if (e) {
          var pp = e.py.replace(/[1-5]$/, '');
          if (pys.indexOf(pp) < 0) pys.push(pp);
        }
      });
    });
    return { chars: chars, pinyin: pys };
  }

  function baziCard(bz) {
    var p = bz.pillars;
    var miss = bz.missing.length ? bz.missing.join('、') : '无（五行俱全）';
    return '<div class="name-card">' +
      '<div class="name-top"><span class="big-name" style="font-size:26px;letter-spacing:4px">八字排盘</span></div>' +
      '<div class="char-rows">' +
        '<div class="char-info">四柱：<b>' + esc(p.year.ganzhi) + '</b> 年　<b>' + esc(p.month.ganzhi) + '</b> 月　<b>' + esc(p.day.ganzhi) + '</b> 日　<b>' + esc(p.hour.ganzhi) + '</b> 时</div>' +
        '<div class="char-info">五行分布：金' + bz.wuxing['金'] + ' · 木' + bz.wuxing['木'] + ' · 水' + bz.wuxing['水'] + ' · 火' + bz.wuxing['火'] + ' · 土' + bz.wuxing['土'] + '</div>' +
        '<div class="char-info"><b>五行缺：' + esc(miss) + '</b></div>' +
        '<div class="hint">' + esc(bz.note) + '</div>' +
      '</div></div>';
  }

  function exportFamilySheet(res) {
    var sheet = $('print-sheet');
    if (!sheet) return;
    var surname = res.members[0].full.charAt(0);
    var meta = [];
    if (res.meta.genChar) meta.push('字辈字「' + res.meta.genChar + '」（名第' + res.meta.genPos + '位）');
    if (res.meta.rankSeq) meta.push('排行序「' + res.meta.rankSeq + '」');
    var rows = res.members.map(function (m) {
      return '<tr><td>' + esc(m.label) + '</td><td class="fname">' + esc(m.full) + '</td><td>' + esc(m.pinyin) + '</td><td>' + esc(m.wuxing) + '</td><td>' + m.chars.map(function (c) { return esc(c.c) + '·' + esc(c.m); }).join('<br>') + '</td></tr>';
    }).join('');
    var d = new Date();
    sheet.innerHTML =
      '<h1>' + esc(surname) + '氏族谱 · 字辈世系</h1>' +
      '<p class="psub">' + esc(meta.join('　')) + '</p>' +
      '<table><thead><tr><th>排行</th><th>姓名</th><th>拼音</th><th>五行</th><th>字义</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<p class="pfoot">国风起名 生成于 ' + d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日</p>';
    window.print();
  }
  function initSingle() {
    var yearEl = $('s-year');
    if (yearEl) yearEl.addEventListener('input', function () { showGanZhi(yearEl.value, $('s-ganzhi-hint')); });
    $('s-go').addEventListener('click', function () {
      var surname = val('s-surname');
      var wx = val('s-wx');
      var anc = parseAncestors(val('s-ancestors'), surname);
      var bz = null, baziYear = null;
      var birthDate = val('s-birthdate');
      var birthHour = val('s-birthhour');
      if (birthDate) {
        var parts = birthDate.split('-');
        baziYear = parseInt(parts[0], 10);
        bz = G.bazi(baziYear, parseInt(parts[1], 10), parseInt(parts[2], 10), birthHour === '' ? null : parseInt(birthHour, 10));
      }
      if (wx === 'bazi' && !bz) {
        $('s-results').innerHTML = '<div class="warn">按八字补缺需要先填写出生日期与出生时辰。</div>';
        return;
      }
      var opts = {
        surname: surname,
        count: parseInt(val('s-count'), 10) || 2,
        gender: val('s-gender'),
        wx: wx,
        baziMissing: bz ? bz.missing : [],
        birthYear: baziYear || (val('s-year') ? parseInt(val('s-year'), 10) : null),
        avoidChars: [val('s-avoid'), anc.chars.join(',')].filter(Boolean).join(','),
        avoidPinyin: anc.pinyin,
        numNames: parseInt(val('s-num'), 10) || 5,
        styles: selectedStyles('s-styles'),
        poem: selectedStyles('s-styles').indexOf('poem') >= 0
      };
      if (!surname) { $('s-results').innerHTML = '<div class="warn">请先填写姓氏。</div>'; return; }
      var box = $('s-results');
      var res;
      try { res = G.genIndividual(opts); }
      catch (e) { box.innerHTML = '<div class="warn">生成出错：' + esc(e && e.message ? e.message : e) + '</div>'; return; }
      if (res.error) { box.innerHTML = '<div class="warn">' + esc(res.error) + '</div>'; return; }
      if (!res.names.length) { box.innerHTML = '<div class="warn">暂无可生成的名字，请放宽条件。</div>'; return; }
      $('s-bazi-box').innerHTML = bz ? baziCard(bz) : '';
      var pre = [];
      if (anc.chars.length) {
        pre.push('<p class="hint">已避讳长辈名用字：' + esc(anc.chars.join('、')) + (anc.pinyin.length ? '；同音：' + esc(anc.pinyin.join('、')) : '') + '</p>');
      }
      box.innerHTML = pre.join('') + res.names.map(nameCard).join('');
      bindCopy(box);
    });
  }
  function wxBadge(wx) {
    if (!wx) return '<span class="wx-badge wx-none">—</span>';
    var cls = { '金': 'wx-jin', '木': 'wx-mu', '水': 'wx-shui', '火': 'wx-huo', '土': 'wx-tu' }[wx] || '';
    return '<span class="wx-badge ' + cls + '">' + esc(wx) + '</span>';
  }
  function nameCard(n) {
    var rows = n.chars.map(function (c) {
      var tags = c.t.map(function (t) { return '#' + t; }).join(' ');
      var src = c.s ? '<div class="source">出处：' + esc(c.s) + '</div>' : '';
      return '<div class="char-row">' +
        '<div class="char-cell">' + esc(c.c) + '</div>' +
        '<div class="char-info">' +
          wxBadge(c.wx) + '<b>' + esc(c.pyMark) + '</b>（' + esc(c.ping) + '声 · ' + c.st + '画）' +
          '<div>' + esc(c.m) + '</div>' + src +
          '<div style="font-size:11.5px;color:#a99f8d">' + esc(tags) + '</div>' +
        '</div></div>';
    }).join('');

    var extra = [];
    if (n.ganzhi) {
      extra.push('干支 <b>' + esc(n.ganzhi.ganzhi) + '</b>（' + esc(n.ganzhi.zodiac) + ' · 天干' + esc(n.ganzhi.ganWx) + ' · 地支' + esc(n.ganzhi.zhiWx) + '）');
    }
    if (n.wuge) {
      extra.push('五格(简化) 天' + n.wuge.tian + ' 人' + n.wuge.ren + ' 地' + n.wuge.di + ' 外' + n.wuge.wai + ' 总' + n.wuge.zong +
        ' · 三才 ' + n.wuge.sancai.join('') + ' · ' + esc(n.wuge.note));
    }
    var extraHtml = extra.length
      ? '<div class="extra-line">' + extra.map(function (x) { return x + '<br>'; }).join('') + '</div>'
      : '';
    var allusionHtml = n.allusion
      ? '<div class="extra-line source">典故：<b>' + esc(n.allusion.name) + '</b> —— ' + esc(n.allusion.src) + '（' + esc(n.allusion.m) + '）</div>'
      : '';
    var warnHtml = n.homophone.length
      ? '<div class="warn">⚠ ' + n.homophone.map(esc).join('；') + '</div>'
      : '';

    return '<div class="name-card">' +
      '<div class="name-top">' +
        '<span class="big-name">' + esc(n.full) + '</span>' +
        '<div class="name-meta">' +
          '<span>拼音 <b>' + esc(n.pinyin) + '</b></span>' +
          '<span>五行 <b>' + esc(n.wuxing) + '</b></span>' +
          '<span>平仄 <b>' + esc(n.pingze) + '</b></span>' +
        '</div>' +
      '</div>' +
      '<div class="char-rows">' + rows + '</div>' +
      allusionHtml + extraHtml + warnHtml +
      '<button class="copy-btn" data-copy="' + esc(n.full + '（' + n.pinyin + '）') + '">复制</button>' +
    '</div>';
  }
  function initFamily() {
    var poemSel = $('f-poem');
    D.ZIBEI_POEMS.forEach(function (p, i) {
      var o = document.createElement('option');
      o.value = String(i);
      o.textContent = p.name;
      poemSel.appendChild(o);
    });
    poemSel.addEventListener('change', function () {
      var show = $('f-poem-show');
      var idx = poemSel.value;
      if (idx === '') { show.textContent = ''; return; }
      var p = D.ZIBEI_POEMS[+idx];
      $('f-gen').value = p.poem.charAt(0);
      show.textContent = '『' + p.poem + '』 已取第 1 字「' + p.poem.charAt(0) + '」填入字辈字，可手动修改。' + p.note;
    });

    var rankSel = $('f-rank');
    rankSel.addEventListener('change', function () {
      $('f-rankcustom-wrap').hidden = rankSel.value !== 'custom';
    });

    $('f-go').addEventListener('click', function () {
      var surname = val('f-surname');
      var anc = parseAncestors(val('f-ancestors'), surname);
      var opts = {
        surname: surname,
        memberCount: parseInt(val('f-count'), 10) || 3,
        nameLen: parseInt(val('f-len'), 10) || 2,
        genChar: val('f-gen'),
        genPos: parseInt(val('f-genpos'), 10) || 1,
        rankType: val('f-rank'),
        rankSeqName: val('f-rank'),
        rankCustom: val('f-rankcustom'),
        wx: val('f-wx'),
        gender: val('f-gender'),
        avoidChars: [val('f-avoid'), anc.chars.join(',')].filter(Boolean).join(','),
        avoidPinyin: anc.pinyin,
        styles: selectedStyles('f-styles')
      };
      if (!surname) { $('f-results').innerHTML = '<div class="warn">请先填写家族姓氏。</div>'; return; }
      var box = $('f-results');
      var res;
      try { res = G.genFamily(opts); }
      catch (e) { box.innerHTML = '<div class="warn">生成出错：' + esc(e && e.message ? e.message : e) + '</div>'; return; }
      if (!res.members.length) { box.innerHTML = '<div class="warn">生成失败：候选字不足或条件过严，请放宽条件。</div>'; return; }
      var pre = [];
      if (anc.chars.length) {
        pre.push('<p class="hint">已避讳长辈名用字：' + esc(anc.chars.join('、')) + (anc.pinyin.length ? '；同音：' + esc(anc.pinyin.join('、')) : '') + '</p>');
      }
      box.innerHTML = pre.join('') + familyHtml(res);
      bindCopy(box);
      var exp = document.getElementById('f-export');
      if (exp) exp.addEventListener('click', function () { exportFamilySheet(res); });
    });
  }
  function familyHtml(res) {
    var meta = [];
    if (res.meta.genChar) meta.push('同辈共用字「' + res.meta.genChar + '」（名第' + res.meta.genPos + '位）');
    if (res.meta.rankSeq) meta.push('排行序「' + res.meta.rankSeq + '」依次取用');
    var head = '<div class="family-box">' +
      '<h3 class="family-title">' + esc(res.members[0].full.charAt(0) || '') + '氏 · 家族谱名' +
      (meta.length ? '　<small style="font-size:12px;color:#6b6355">' + meta.map(esc).join(' · ') + '</small>' : '') +
      '</h3>' +
      '<table class="family-table"><thead><tr><th>排行</th><th>姓名</th><th>拼音</th><th>五行</th><th>字义</th></tr></thead><tbody>';

    var body = res.members.map(function (m) {
      var meanings = m.chars.map(function (c) {
        return esc(c.c) + '·' + esc(c.m) + (c.s ? '（' + esc(c.s) + '）' : '');
      }).join('<br>');
      var pinyins = m.chars.map(function (c) { return esc(c.pyMark); }).join(' ');
      return '<tr>' +
        '<td>' + esc(m.label) + '</td>' +
        '<td class="fname">' + esc(m.full) + '</td>' +
        '<td>' + pinyins + '</td>' +
        '<td>' + m.chars.map(function (c) { return wxBadge(c.wx || ''); }).join('') + '</td>' +
        '<td class="fchars">' + meanings + '</td>' +
      '</tr>';
    }).join('');
    var warn = res.members.some(function (m) { return m.homophone.length; })
      ? '<div class="warn">⚠ ' + res.members.filter(function (m) { return m.homophone.length; })
          .map(function (m) { return m.full + '：' + m.homophone.join('；'); }).join('；') + '</div>'
      : '';
    var note = res.members.length < res.count
      ? '<div class="warn">候选字不足，仅生成 ' + res.members.length + ' 位，请放宽条件。</div>'
      : '<p class="hint">排行字若少于人数会循环使用；本页为文化参考原型，具体字辈请以族谱为准。</p>';
    return head + body + '</tbody></table>' + warn + note +
      '<button class="copy-btn" data-copy="' + esc(res.members.map(function (m) { return m.full; }).join(' ')) + '">复制全部姓名</button>' +
      '<button class="copy-btn" id="f-export">导出族谱（打印 / 存 PDF）</button>' +
      '</div>';
  }
  function bindCopy(root) {
    root.querySelectorAll('.copy-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        var text = b.dataset.copy || '';
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () {
            var old = b.textContent; b.textContent = '已复制'; setTimeout(function () { b.textContent = old; }, 1200);
          });
        } else {
          var ta = document.createElement('textarea');
          ta.value = text; document.body.appendChild(ta); ta.select();
          try { document.execCommand('copy'); } catch (e) {}
          document.body.removeChild(ta);
          var old = b.textContent; b.textContent = '已复制'; setTimeout(function () { b.textContent = old; }, 1200);
        }
      });
    });
  }
  /* ---------- 文化字库 ---------- */
  function initLibrary() {
    var state = { q: '', wx: 'all', g: 'all' };
    function render() {
      var list = D.CHARS.filter(function (c) {
        if (state.wx !== 'all' && c.wx !== state.wx) return false;
        if (state.g === 'm' && c.g === 'f') return false;
        if (state.g === 'f' && c.g === 'm') return false;
        if (state.q) {
          var q = state.q.toLowerCase();
          var py = c.py.replace(/[1-5]$/, '');
          if (c.c.indexOf(state.q) < 0 && py.indexOf(q) < 0 && c.m.indexOf(state.q) < 0) return false;
        }
        return true;
      });
      $('lib-total').textContent = list.length;
      $('lib-grid').innerHTML = list.map(function (c) {
        return '<div class="lib-item">' +
          '<span class="lc">' + esc(c.c) + '</span><span class="lpy">' + esc(G.toneMark(c.py)) + '</span>' +
          '<div class="lm">' + esc(c.m) + (c.s ? '　<span class="source">' + esc(c.s) + '</span>' : '') + '</div>' +
          wxBadge(c.wx) +
          '</div>';
      }).join('');
    }
    $('lib-search').addEventListener('input', function () { state.q = this.value.trim(); render(); });
    $('lib-wx').querySelectorAll('.chip').forEach(function (c) {
      c.addEventListener('click', function () {
        $('lib-wx').querySelectorAll('.chip').forEach(function (x) { x.classList.remove('active'); });
        c.classList.add('active');
        state.wx = c.dataset.wx; render();
      });
    });
    $('lib-gender').querySelectorAll('.chip').forEach(function (c) {
      c.addEventListener('click', function () {
        $('lib-gender').querySelectorAll('.chip').forEach(function (x) { x.classList.remove('active'); });
        c.classList.add('active');
        state.g = c.dataset.g; render();
      });
    });
    render();
  }

  /* ---------- 文化小知识 ---------- */
  function initKnowledge() {
    var y = $('k-year');
    function show() { showGanZhi(y.value, $('k-year-out')); }
    y.addEventListener('input', show);

    var rows = D.ZODIAC.map(function (z) {
      return '<tr><td><b>' + z + '</b></td><td>' + esc(D.ZODIAC_TIPS[z]) + '</td></tr>';
    }).join('');
    $('k-zodiac').innerHTML = '<thead><tr><th>生肖</th><th>传统取名习俗（民俗参考）</th></tr></thead><tbody>' + rows + '</tbody>';

    $('k-poems').innerHTML = D.ZIBEI_POEMS.map(function (p) {
      return '<div class="poem-item"><div class="pn">' + esc(p.name) + '</div>' +
        '<div class="pt">' + esc(p.poem) + '</div>' +
        '<div class="pnote">' + esc(p.note) + '</div></div>';
    }).join('');
  }

  /* ---------- 开屏：不多逼逼，直接随机 ---------- */
  function randomSurname() {
    var list = (D && D.GRAND_SURNAMES) || ['王', '李', '张'];
    return list[Math.floor(Math.random() * list.length)];
  }

  function histCard(n) {
    var rows = n.chars.map(function (c) {
      var info = c.pyMark ? wxBadge(c.wx) + '<b>' + esc(c.pyMark) + '</b> ' + esc(c.m) : '';
      return '<div class="char-row"><div class="char-cell">' + esc(c.c) + '</div><div class="char-info">' + info + '</div></div>';
    }).join('');
    return '<div class="name-card">' +
      '<div class="name-top"><span class="big-name">' + esc(n.full) + '</span>' +
      '<div class="name-meta"><span>出处 <b>' + esc(n.src) + '</b></span><span>五行 <b>' + esc(n.wuxing || '—') + '</b></span></div></div>' +
      '<div class="char-rows">' + rows + '</div>' +
      '<div class="extra-line source">寓意：' + esc(n.meaning) + '</div>' +
      '<button class="copy-btn" data-copy="' + esc(n.full) + '">复制</button>' +
    '</div>';
  }
  function splashRandom() {
    var surname = val('sp-surname') || randomSurname();
    var box = $('sp-results');
    var html = [];
    // 6 个历史/小说风字号 + 3 个大器名
    var hist;
    var grand;
    try {
      hist = G.genHistorical({ surname: surname, numNames: 6 });
      grand = G.genIndividual({ surname: surname, count: 2, gender: 'any', wx: 'auto', styles: ['grand'], numNames: 3 });
    } catch (e) {
      box.innerHTML = '<div class="warn">生成出错：' + esc(e && e.message ? e.message : e) + '</div>'; return;
    }
    (hist.names || []).forEach(function (n) { html.push(histCard(n)); });
    if (grand && grand.names) grand.names.forEach(function (n) { html.push(nameCard(n)); });
    if (!html.length) { box.innerHTML = '<div class="warn">暂无可生成的名字，请重试。</div>'; return; }
    box.innerHTML = html.join('');
    bindCopy(box);
    $('sp-sub').hidden = false;
  }

  function initSplash() {
    var splashEl = $('splash');
    if (!splashEl) return;
    splashEl.classList.add('show');
    $('sp-go').addEventListener('click', splashRandom);
    $('sp-more').addEventListener('click', splashRandom);
    $('sp-skip').addEventListener('click', function () { splashEl.classList.remove('show'); });
    $('sp-enter').addEventListener('click', function () { splashEl.classList.remove('show'); window.scrollTo(0, 0); });
  }
  /* ---------- 启动 ---------- */
  document.addEventListener('DOMContentLoaded', function () {
    try {
      initTabs(); initChips(); initSingle(); initFamily(); initLibrary(); initKnowledge(); initSplash();
    } catch (e) {
      var box = document.createElement('div');
      box.className = 'warn';
      box.style.margin = '14px auto';
      box.style.maxWidth = '640px';
      box.textContent = '脚本初始化出错：' + (e && e.message ? e.message : e) + '。若页面无样式或按钮无反应，请改用单文件版 index-single.html 打开。';
      document.body.appendChild(box);
      if (window.console && console.error) console.error(e);
    }
  });
})();