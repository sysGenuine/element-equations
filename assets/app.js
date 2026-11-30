/* app.js - UI logic for the Element Equation Lab. */
(function () {
  "use strict";

  var chem = window.CHEM;
  var speller = window.Speller.create(chem);
  var CATEGORIES = chem.CATEGORIES;
  var ELEMENT_BY_SYM = {};
  chem.ELEMENTS.forEach(function (el) { ELEMENT_BY_SYM[el.sym] = el; });
  chem.FICTIONAL.forEach(function (el) { ELEMENT_BY_SYM[el.sym] = el; });

  var EXAMPLES = [
    { w: "banana", zh: "香蕉" },
    { w: "coffee", zh: "咖啡" },
    { w: "hello", zh: "你好" },
    { w: "chemistry", zh: "化学" },
    { w: "cat", zh: "猫" },
    { w: "dog", zh: "狗" },
    { w: "xenon", zh: "氙" },
    { w: "jazz", zh: "爵士" },
    { w: "ozone", zh: "臭氧" },
    { w: "pizza", zh: "披萨" },
    { w: "hello world", zh: "你好世界" }
  ];

  var state = { allowFictional: true, entries: [], lastInput: "" };

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  var els = {
    form: $("#spellForm"),
    input: $("#wordInput"),
    clear: $("#clearBtn"),
    examples: $("#examples"),
    toggle: $("#fictionalToggle"),
    random: $("#randomBtn"),
    copyAll: $("#copyAllBtn"),
    result: $("#result"),
    tableModal: $("#tableModal"),
    tableGrid: $("#tableGrid"),
    tableInfo: $("#tableInfo"),
    openTable: $("#openTable"),
    footerTable: $("#footerTable"),
    closeTable: $("#closeTable"),
    toast: $("#toast")
  };

  /* ------------------------------------------------------------------ */
  /* analysis                                                            */
  /* ------------------------------------------------------------------ */
  function analyze(raw) {
    var words = raw.match(/[A-Za-z]+/g) || [];
    return words.map(function (w) {
      var strict = speller.solve(w, { allowFictional: false });
      var soft = strict.ok ? null : speller.solve(w, { allowFictional: true });
      return { word: w, strict: strict, soft: soft, alt: 0 };
    });
  }

  function solutionsFor(en) {
    if (en.strict.ok) return en.strict.solutions;
    if (state.allowFictional && en.soft && en.soft.ok) return en.soft.solutions;
    return null;
  }
  function solutionFor(en) {
    var list = solutionsFor(en);
    if (!list || !list.length) return null;
    return list[en.alt % list.length];
  }
  function equationText(en) {
    var sol = solutionFor(en);
    return sol ? speller.eqText(sol) : en.word + " → （真实元素无法拼写）";
  }

  function elTitle(el) {
    if (el.fictional) return el.sym + " · 假想元素（仅用于拼写补位，并非真实元素）";
    return el.sym + " · " + (el.zh || el.en) + " · 原子序数 " + el.z + " · " +
      (CATEGORIES[el.cat] || "") + " · 相对原子质量 " + el.mass;
  }

  /* ------------------------------------------------------------------ */
  /* rendering                                                           */
  /* ------------------------------------------------------------------ */
  function renderIdle() {
    els.result.innerHTML =
      '<section class="card idle-card">' +
      '<div class="idle-flask">⚗</div>' +
      "<h3>输入一个英文单词，看它变成方程式</h3>" +
      "<p>banana 可以按顺序拆成 <b>Ba</b>（钡）+ <b>Na</b>（钠）× 2；coffee 则拆成 <b>Co</b> + <b>2Fe</b>，字母重排后正好拼回原词。</p>" +
      '<p class="hint-eq">Ba + 2Na → banana&nbsp;&nbsp;·&nbsp;&nbsp;Co + 2Fe → coffee</p>' +
      "</section>";
  }

  function renderMessage(title, text) {
    els.result.innerHTML =
      '<section class="card idle-card">' +
      '<div class="idle-flask">⏳</div>' +
      "<h3>" + esc(title) + "</h3><p>" + esc(text) + "</p>" +
      "</section>";
  }

  function render() {
    var entries = state.entries;
    if (!entries.length) { renderIdle(); return; }
    var used = Object.create(null);
    var orderCt = 0;
    entries.forEach(function (en) {
      var sol = solutionFor(en);
      if (!sol) return;
      sol.groups.forEach(function (g) {
        var key = g.el.sym;
        if (!used[key]) used[key] = { el: g.el, count: 0, order: orderCt++ };
        used[key].count += g.count;
      });
    });
    var parts = [];
    if (entries.length > 1) parts.push(summaryHTML(entries));
    entries.forEach(function (en, i) { parts.push(cardHTML(en, i)); });
    parts.push(elementPanelHTML(used));
    els.result.innerHTML = parts.join("");
    syncCopyBtn();
  }

  function summaryHTML(entries) {
    var real = 0, fict = 0;
    entries.forEach(function (en) {
      var sol = solutionFor(en);
      if (!sol) return;
      if (sol.fic) fict++; else real++;
    });
    var bits = ['<span class="sb-item">共 <b>' + entries.length + "</b> 个词</span>"];
    bits.push('<span class="sb-item ok">真实元素 <b>' + real + "</b></span>");
    if (fict) bits.push('<span class="sb-item warn">假想补位 <b>' + fict + "</b></span>");
    return '<div class="summary-bar">' + bits.join("") + "</div>";
  }

  function cardHTML(en, index) {
    if (!en.strict.ok && !state.allowFictional) return errorCardHTML(en);
    var sol = solutionFor(en);
    if (!sol) return errorCardHTML(en);
    var list = solutionsFor(en);
    var fic = sol.fic;
    var html = '<article class="card result-card">';
    var pills = '<span class="pill ' + (fic ? "warn" : "ok") + '">' +
      (fic ? "⚠ 含 " + fic + " 个假想元素" : "✓ 100% 真实元素") + "</span>";
    if (!sol.ordered) pills += '<span class="pill neutral">🔀 字母重排</span>';
    html += '<div class="rc-head"><div class="rc-status">' + pills + '</div><div class="rc-actions">';
    if (list.length > 1) {
      html += '<button type="button" class="mini-btn" data-act="cycle" data-i="' + index + '">换一种写法 ↻</button>';
    }
    html += '<button type="button" class="mini-btn" data-act="copy" data-i="' + index + '">复制</button>';
    html += "</div></div>";
    html += eqHTML(sol);
    html += metricsHTML(sol);
    if (fic) html += fictNoteHTML(sol);
    if (!sol.ordered) html += reorderNoteHTML(sol);
    html += altsHTML(en, list, sol, index);
    html += "</article>";
    return html;
  }

  function errorCardHTML(en) {
    var diag = en.strict.diagnostics || [];
    var items = diag.map(function (d) {
      var head = d.letter ? "<b>" + esc(d.letter.toUpperCase()) + "</b>" : "";
      if (d.count > 1) head += '<span class="err-pos">×' + d.count + "</span>";
      return "<li>" + head + " · " + esc(d.reason) + "</li>";
    }).join("");
    var hint = state.allowFictional ? "" :
      '<p class="err-hint">打开上方的「允许假想元素补位」，这个词就能继续反应。</p>';
    return '<article class="card result-card err"><div class="rc-head"><span class="pill err">✗ 真实元素无法拼写</span></div>' +
      '<div class="err-word">' + esc(en.word) + "</div>" +
      '<p class="err-lead">这些字母无法由真实元素符号拼出：</p>' +
      '<ul class="err-list">' + items + "</ul>" + hint + "</article>";
  }

  function eqHTML(sol) {
    var groups = sol.groups;
    var terms = groups.map(function (g) {
      var cls = "term cat-" + g.el.cat + (g.el.fictional ? " fict" : "");
      var coef = g.count > 1 ? '<span class="coef">' + g.count + "</span>" : "";
      var sym = g.el.fictional
        ? esc(g.el.letter.toUpperCase()) + '<sup class="star">*</sup>'
        : esc(g.el.sym);
      return '<span class="' + cls + '" title="' + esc(elTitle(g.el)) + '">' + coef +
        '<span class="sym">' + sym + "</span></span>";
    }).join('<span class="op">+</span>');

    var assign = assignProduct(sol.word, groups);
    var letters = "";
    for (var p = 0; p < sol.word.length; p++) {
      var gi = assign ? assign[p] : -1;
      var chunk = sol.word.charAt(p);
      if (gi >= 0 && groups[gi]) {
        var g = groups[gi];
        letters += '<span class="pl cat-' + g.el.cat + (g.el.fictional ? " fict" : "") +
          '" title="' + esc(elTitle(g.el)) + '">' + esc(chunk) + "</span>";
      } else {
        letters += '<span class="pl">' + esc(chunk) + "</span>";
      }
    }

    return '<div class="equation">' +
      '<div class="reactants">' + terms + "</div>" +
      '<div class="rhs">' +
      '<div class="arrow" aria-hidden="true"><span class="arrow-line"></span><span class="arrow-head">→</span></div>' +
      '<div class="product" aria-label="' + esc(sol.word) + '">' + letters + "</div>" +
      "</div></div>";
  }

  function metric(key, val) {
    return '<div class="metric"><span class="m-key">' + key + '</span><span class="m-val">' + val + "</span></div>";
  }

  function metricsHTML(sol) {
    var items = [];
    items.push(metric("分子式", sol.fic ? "—" : esc(speller.formula(sol))));
    items.push(metric("相对分子质量", sol.fic ? "—" : sol.mass.toFixed(2)));
    items.push(metric("原子总数", String(sol.tok)));
    items.push(metric("字母顺序", sol.ordered ? "✓ 一致" : "🔀 重排"));
    items.push('<div class="metric"><span class="m-key">配平</span><span class="m-val ok">✓ 左右相等</span></div>');
    return '<div class="metrics">' + items.join("") + "</div>";
  }

  function fictNoteHTML(sol) {
    var letters = [];
    sol.groups.forEach(function (g) {
      if (g.el.fictional && letters.indexOf(g.el.letter.toUpperCase()) < 0) {
        letters.push(g.el.letter.toUpperCase());
      }
    });
    return '<div class="fict-note">⚠ 真实元素拼不出这个词：<b>' + letters.join("、") +
      "</b> 在真实元素符号中没有单字母形态，已用<b>假想元素</b>（红色虚线）补位。" +
      "关闭顶部的开关可以只看严格结果。</div>";
  }

  /* Map every letter of the product word to the element group that supplies it. */
  function assignProduct(word, groups) {
    var remain = groups.map(function (g) {
      var s = g.el.fictional ? g.el.letter : g.el.sym.toLowerCase();
      var m = {};
      for (var i = 0; i < s.length; i++) m[s.charAt(i)] = (m[s.charAt(i)] || 0) + 1;
      for (var k in m) m[k] = m[k] * g.count;
      return m;
    });
    var assign = new Array(word.length);
    var nodes = 0;
    for (var z = 0; z < word.length; z++) assign[z] = -1;
    function dfs(pos, prev) {
      if (pos === word.length) return true;
      if (++nodes > 30000) return false;
      var ch = word.charAt(pos);
      var order = [];
      if (prev >= 0) order.push(prev);
      for (var gi = 0; gi < groups.length; gi++) if (gi !== prev) order.push(gi);
      for (var oi = 0; oi < order.length; oi++) {
        var i = order[oi];
        if ((remain[i][ch] || 0) > 0) {
          remain[i][ch]--;
          assign[pos] = i;
          if (dfs(pos + 1, i)) return true;
          assign[pos] = -1;
          remain[i][ch]++;
        }
      }
      return false;
    }
    return dfs(0, -1) ? assign : null;
  }

  /* Explain why the symbols do not appear in word order (CoFeFe -> coffee). */
  function reorderNoteHTML(sol) {
    var symStr = sol.groups.map(function (g) {
      var s = g.el.fictional ? g.el.letter : g.el.sym.toLowerCase();
      var out = "";
      for (var i = 0; i < g.count; i++) out += s;
      return out;
    }).join("");
    return '<div class="reorder-note">🔀 元素符号不必按单词顺序书写：<b>' + esc(symStr) +
      "</b> 的字母重新排列后，正好是 <b>" + esc(sol.word.toLowerCase()) + "</b>。</div>";
  }

  function altsHTML(en, list, sol, index) {
    if (!list || list.length < 2) return "";
    var active = en.alt % list.length;
    var chips = list.slice(0, 6).map(function (s, i) {
      var label = s.groups.map(function (g) { return speller.termText(g); }).join(" + ");
      return '<button type="button" class="alt-chip' + (i === active ? " active" : "") +
        '" data-act="alt" data-i="' + index + '" data-alt="' + i + '">' + esc(label) +
        (s.ordered ? '<span class="alt-ord">顺序</span>' : "") + "</button>";
    }).join("");
    return '<div class="alts"><span class="alts-label">其他读法</span>' + chips + "</div>";
  }

  function elementPanelHTML(used) {
    var keys = Object.keys(used);
    if (!keys.length) return "";
    keys.sort(function (a, b) { return used[a].order - used[b].order; });
    var cards = keys.map(function (k) {
      var u = used[k], el = u.el;
      var cls = "el-card cat-" + el.cat + (el.fictional ? " fict" : "");
      var zTxt = el.fictional ? "★" : String(el.z);
      var symTxt = el.fictional ? esc(el.letter.toUpperCase()) + "*" : esc(el.sym);
      var nameTxt = el.fictional ? "假想元素" : (el.zh || el.en);
      return '<button type="button" class="' + cls + '" data-el="' + esc(el.sym) + '">' +
        '<span class="el-z">' + zTxt + "</span>" +
        '<span class="el-sym">' + symTxt + "</span>" +
        '<span class="el-name">' + esc(nameTxt) + "</span>" +
        '<span class="el-count">×' + u.count + "</span></button>";
    }).join("");
    return '<section class="card panel"><div class="panel-head"><h3>元素档案</h3>' +
      "<p>点击元素查看它在周期表中的位置</p></div>" +
      '<div class="el-grid">' + cards + "</div></section>";
  }

  function syncCopyBtn() {
    els.copyAll.hidden = !state.entries.length;
  }

  /* ------------------------------------------------------------------ */
  /* convert                                                             */
  /* ------------------------------------------------------------------ */
  function convert(raw, opts) {
    opts = opts || {};
    var trimmed = String(raw == null ? "" : raw).trim();
    state.lastInput = trimmed;
    els.clear.hidden = trimmed.length === 0;
    if (!trimmed) {
      state.entries = [];
      renderIdle();
      syncCopyBtn();
      return;
    }
    if (!/[A-Za-z]/.test(trimmed)) {
      state.entries = [];
      if (/[\u3400-\u9fff]/.test(trimmed)) {
        renderMessage("中文暂时无法参与反应", "元素符号只有拉丁字母。可以试试拼音，比如把「化学」写成 huaxue。");
      } else {
        renderMessage("没有可以反应的字母", "请输入英文单词或词组，例如 banana、hello。");
      }
      syncCopyBtn();
      return;
    }
    state.entries = analyze(trimmed);
    render();
    if (!opts.keepHash) updateHash(trimmed);
  }

  function updateHash(raw) {
    var h = "#" + encodeURIComponent(raw);
    if (location.hash !== h) {
      try { history.replaceState(null, "", h); } catch (e) { location.hash = h; }
    }
  }
  function readHash() {
    if (location.hash.length > 1) {
      try { return decodeURIComponent(location.hash.slice(1)); } catch (e) { return location.hash.slice(1); }
    }
    return "";
  }

  /* ------------------------------------------------------------------ */
  /* copy + toast                                                        */
  /* ------------------------------------------------------------------ */
  var toastTimer = null;
  function toast(msg) {
    els.toast.textContent = msg;
    els.toast.hidden = false;
    requestAnimationFrame(function () { els.toast.classList.add("show"); });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      els.toast.classList.remove("show");
      setTimeout(function () { els.toast.hidden = true; }, 240);
    }, 1600);
  }

  function copyText(text) {
    function done() { toast("已复制到剪贴板"); }
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); done(); } catch (e) { toast("复制失败，请手动选择文本"); }
      document.body.removeChild(ta);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, fallback);
    } else {
      fallback();
    }
  }

  function copyAll() {
    var txt = state.entries.map(equationText).join("\n");
    if (txt) copyText(txt);
  }

  /* ------------------------------------------------------------------ */
  /* periodic table                                                      */
  /* ------------------------------------------------------------------ */
  function posOf(z) {
    if (z === 1) return [1, 1];
    if (z === 2) return [18, 1];
    if (z <= 4) return [z - 2, 2];
    if (z <= 10) return [z + 8, 2];
    if (z <= 12) return [z - 10, 3];
    if (z <= 18) return [z, 3];
    if (z <= 36) return [z - 18, 4];
    if (z <= 54) return [z - 36, 5];
    if (z <= 56) return [z - 54, 6];
    if (z <= 71) return [z - 54, 9];
    if (z <= 86) return [z - 68, 6];
    if (z <= 88) return [z - 86, 7];
    if (z <= 103) return [z - 86, 10];
    return [z - 100, 7];
  }

  var tableBuilt = false;
  function buildTable() {
    var cells = chem.ELEMENTS.map(function (el) {
      var p = posOf(el.z);
      return '<button type="button" class="pcell cat-' + el.cat + '" data-z="' + el.z +
        '" style="grid-column:' + p[0] + ";grid-row:" + p[1] + '" title="' +
        esc(el.sym + " " + (el.zh || el.en)) + '">' +
        '<span class="pcell-z">' + el.z + "</span>" +
        '<span class="pcell-sym">' + esc(el.sym) + "</span>" +
        '<span class="pcell-name">' + esc(el.zh || el.en) + "</span></button>";
    }).join("");
    var labelStyle = "grid-column:1 / span 2;display:flex;align-items:center;justify-content:flex-end;" +
      "padding-right:8px;font-size:11px;color:#617986;letter-spacing:.08em;";
    cells += '<div style="' + labelStyle + 'grid-row:9">镧系</div>';
    cells += '<div style="' + labelStyle + 'grid-row:10">锕系</div>';
    els.tableGrid.innerHTML = cells;
    tableBuilt = true;
  }

  function usedSymbols() {
    var set = Object.create(null);
    state.entries.forEach(function (en) {
      var sol = solutionFor(en);
      if (!sol) return;
      sol.groups.forEach(function (g) { set[g.el.sym] = true; });
    });
    return set;
  }

  function markUsedInTable() {
    if (!tableBuilt) buildTable();
    var used = usedSymbols();
    $$(".pcell[data-z]", els.tableGrid).forEach(function (cell) {
      var el = chem.ELEMENTS[+cell.getAttribute("data-z") - 1];
      cell.classList.toggle("used", !!(el && used[el.sym]));
    });
  }

  function showElInfo(z) {
    var el = chem.ELEMENTS[z - 1];
    if (!el) return;
    $$(".pcell.sel", els.tableGrid).forEach(function (n) { n.classList.remove("sel"); });
    var cell = els.tableGrid.querySelector('[data-z="' + z + '"]');
    if (cell) cell.classList.add("sel");
    var cat = CATEGORIES[el.cat] || "";
    var color = "var(--cat-" + el.cat + ")";
    els.tableInfo.innerHTML = "<b>" + esc(el.sym) + "</b>（" + esc(el.zh || el.en) +
      "，原子序数 " + el.z + "）· 相对原子质量 " + el.mass +
      '<span class="tag" style="background:color-mix(in srgb, ' + color + ' 18%, transparent);color:' +
      color + '">' + esc(cat) + "</span>";
  }

  function openTable(focusSym) {
    markUsedInTable();
    if (typeof els.tableModal.showModal === "function") {
      if (!els.tableModal.open) els.tableModal.showModal();
    } else {
      els.tableModal.setAttribute("open", "");
    }
    if (focusSym) {
      var el = ELEMENT_BY_SYM[focusSym];
      if (el && el.z) showElInfo(el.z);
      else if (el) els.tableInfo.innerHTML = "<b>" + esc(el.sym) + "</b> 是本站的假想元素，用于补全真实元素拼不出的字母，不在真实周期表中。";
    }
  }

  /* ------------------------------------------------------------------ */
  /* events                                                              */
  /* ------------------------------------------------------------------ */
  function buildExamples() {
    els.examples.innerHTML = EXAMPLES.map(function (ex) {
      return '<button type="button" class="chip-ex" data-word="' + esc(ex.w) + '"><b>' +
        esc(ex.w) + "</b><i>" + esc(ex.zh) + "</i></button>";
    }).join("");
  }

  function setInput(word) {
    els.input.value = word;
    convert(word);
    els.input.focus();
  }

  var debounceTimer = null;
  function scheduleConvert() {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(function () { convert(els.input.value); }, 200);
  }

  function boot() {
    buildExamples();
    buildTable();

    els.form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      clearTimeout(debounceTimer);
      convert(els.input.value);
      els.input.blur();
    });
    els.input.addEventListener("input", scheduleConvert);
    els.clear.addEventListener("click", function () {
      els.input.value = "";
      convert("");
      els.input.focus();
    });
    els.examples.addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-word]");
      if (b) setInput(b.getAttribute("data-word"));
    });
    els.toggle.addEventListener("change", function () {
      state.allowFictional = els.toggle.checked;
      convert(state.lastInput, { keepHash: true });
    });
    els.random.addEventListener("click", function () {
      var pool = EXAMPLES.filter(function (ex) { return ex.w !== state.lastInput.toLowerCase(); });
      var pick = pool[Math.floor(Math.random() * pool.length)] || EXAMPLES[0];
      setInput(pick.w);
    });
    els.copyAll.addEventListener("click", copyAll);

    els.result.addEventListener("click", function (ev) {
      var btn = ev.target.closest("[data-act]");
      if (btn) {
        var act = btn.getAttribute("data-act");
        var en = state.entries[+btn.getAttribute("data-i")];
        if (!en) return;
        if (act === "copy") {
          copyText(equationText(en));
        } else if (act === "cycle") {
          var list = solutionsFor(en);
          if (list && list.length) { en.alt = (en.alt + 1) % list.length; render(); }
        } else if (act === "alt") {
          en.alt = +btn.getAttribute("data-alt");
          render();
        }
        return;
      }
      var elBtn = ev.target.closest("[data-el]");
      if (elBtn) openTable(elBtn.getAttribute("data-el"));
    });

    els.openTable.addEventListener("click", function () { openTable(); });
    els.footerTable.addEventListener("click", function () { openTable(); });
    els.closeTable.addEventListener("click", function () { els.tableModal.close(); });
    els.tableModal.addEventListener("click", function (ev) {
      if (ev.target === els.tableModal) els.tableModal.close();
    });
    els.tableGrid.addEventListener("click", function (ev) {
      var cell = ev.target.closest(".pcell[data-z]");
      if (cell) showElInfo(+cell.getAttribute("data-z"));
    });

    window.addEventListener("hashchange", function () {
      var raw = readHash();
      if (raw && raw !== state.lastInput) {
        els.input.value = raw;
        convert(raw, { keepHash: true });
      }
    });

    var params = Object.create(null);
    location.search.replace(/^\?/, "").split("&").forEach(function (p) {
      if (p) params[p.split("=")[0]] = true;
    });
    state.allowFictional = !params.strict;
    els.toggle.checked = state.allowFictional;

    var initial = readHash() || "banana";
    els.input.value = initial;
    convert(initial, { keepHash: true });
    if (params.table) {
      setTimeout(function () { openTable(); }, 60);
    }
    els.input.focus();
    try { els.input.setSelectionRange(initial.length, initial.length); } catch (e) {}
  }

  boot();
})();
