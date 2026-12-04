/* app.js - UI logic for 工业制万物 (Industrial Word Lab). */
(function () {
  "use strict";

  var chem = window.CHEM;
  var speller = window.Speller.create(chem);
  var feedData = window.CHEM_FEED;
  var planner = (window.Chemistry && feedData) ? window.Chemistry.create(chem, feedData) : null;
  var CATEGORIES = chem.CATEGORIES;
  var ELEMENT_BY_SYM = {};
  chem.ELEMENTS.forEach(function (el) { ELEMENT_BY_SYM[el.sym] = el; });
  chem.FICTIONAL.forEach(function (el) { ELEMENT_BY_SYM[el.sym] = el; });

  var EXAMPLES = [
    { w: "coffee", zh: "咖啡" },
    { w: "banana", zh: "香蕉" },
    { w: "chemistry", zh: "化学" },
    { w: "cocoa", zh: "可可" },
    { w: "hello", zh: "你好" },
    { w: "cat", zh: "猫" },
    { w: "dog", zh: "狗" },
    { w: "star", zh: "星" },
    { w: "table", zh: "表格" },
    { w: "xenon", zh: "氙" },
    { w: "hello world", zh: "你好世界" }
  ];

  var state = { allowFictional: false, mode: "element", entries: [], lastInput: "", phraseChemAlt: 0, conditions: [], phases: {}, bpPhases: {} };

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
    modeElement: $("#modeElement"),
    modeChemical: $("#modeChemical"),
    random: $("#randomBtn"),
    copyAll: $("#copyAllBtn"),
    conditionPresets: $("#conditionPresets"),
    conditionInput: $("#conditionInput"),
    conditionAdd: $("#conditionAdd"),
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
  /* colours + shared helpers                                            */
  /* ------------------------------------------------------------------ */
  var FICT_COLOR = "#ff8f8f";
  function elColor(el) {
    if (!el || el.fictional) return FICT_COLOR;
    var hue = ((el.z || 1) * 137.508 + 25) % 360;
    return "hsl(" + hue.toFixed(1) + " 74% 66%)";
  }
  function elStyle(el) { return ' style="--el:' + elColor(el) + '"'; }
  function elTitle(el) {
    if (el.fictional) return el.sym + " · 假想元素（仅用于拼写补位，并非真实元素）";
    return el.sym + " · " + (el.zh || el.en) + " · 原子序数 " + el.z + " · " +
      (CATEGORIES[el.cat] || "") + " · 相对原子质量 " + el.mass;
  }
  function formulaHTML(f) {
    return feedData && feedData.formulaHTML ? feedData.formulaHTML(f) : esc(f);
  }

  /* Formula with every element symbol in its own colour (matches the product). */
  function formulaColoredHTML(formula) {
    var out = "";
    var i = 0;
    while (i < formula.length) {
      var ch = formula.charAt(i);
      if (ch >= "A" && ch <= "Z") {
        var sym = ch;
        i++;
        if (i < formula.length && formula.charAt(i) >= "a" && formula.charAt(i) <= "z") { sym += formula.charAt(i); i++; }
        var el = ELEMENT_BY_SYM[sym];
        out += '<span class="fe"' + (el ? elStyle(el) : "") + ">" + esc(sym) + "</span>";
      } else if (ch >= "0" && ch <= "9") {
        var num = ch;
        i++;
        while (i < formula.length && formula.charAt(i) >= "0" && formula.charAt(i) <= "9") { num += formula.charAt(i); i++; }
        out += "<sub>" + esc(num) + "</sub>";
      } else {
        out += '<span class="fg">' + esc(ch) + "</span>";
        i++;
      }
    }
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* analysis                                                            */
  /* ------------------------------------------------------------------ */
  function analyze(raw) {
    var words = raw.match(/[A-Za-z]+/g) || [];
    return words.map(function (w) {
      var strict = speller.solve(w, { allowFictional: false });
      var soft = strict.ok ? null : speller.solve(w, { allowFictional: true });
      return { word: w, strict: strict, soft: soft, alt: 0, chemAlt: 0, chemCache: null };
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

  function elementCounts(sol) {
    var counts = {};
    sol.groups.forEach(function (g) {
      counts[g.el.sym] = (counts[g.el.sym] || 0) + g.count;
    });
    return counts;
  }

  /* ------------------------------------------------------------------ */
  /* product word: element case + per-element colour                     */
  /* ------------------------------------------------------------------ */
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
      var ch = word.charAt(pos).toLowerCase();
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

  function letterCase(el, ch) {
    if (el.fictional) return ch.toUpperCase();
    var lower = el.sym.toLowerCase();
    var idx = lower.indexOf(String(ch).toLowerCase());
    return idx <= 0 ? String(ch).toUpperCase() : String(ch).toLowerCase();
  }

  /* Render the product word using the element symbols' own capitalisation:
     Co + 2Fe -> "CoFFee". Also colour each letter with its source element. */
  function productLetters(sol) {
    var groups = sol.groups;
    var assign = assignProduct(sol.word, groups);
    var out = [];
    for (var p = 0; p < sol.word.length; p++) {
      var gi = assign ? assign[p] : -1;
      var ch = sol.word.charAt(p);
      if (gi >= 0 && groups[gi]) {
        var g = groups[gi];
        out.push({ ch: letterCase(g.el, ch), color: elColor(g.el), el: g.el });
      } else {
        out.push({ ch: ch, color: "#9db1bb", el: null });
      }
    }
    return out;
  }

  function productParts(sol) {
    var letters = productLetters(sol);
    var html = "";
    var text = "";
    letters.forEach(function (l) {
      text += l.ch;
      if (l.el) {
        html += '<span class="pl" data-el="' + esc(l.el.sym) + '"' + elStyle(l.el) +
          (l.el.fictional ? ' data-fict="1"' : "") +
          ' title="' + esc(elTitle(l.el)) + '">' + esc(l.ch) + "</span>";
      } else {
        html += '<span class="pl">' + esc(l.ch) + "</span>";
      }
    });
    return { html: html, text: text };
  }

  /* ------------------------------------------------------------------ */
  /* rendering                                                           */
  /* ------------------------------------------------------------------ */
  function renderIdle() {
    els.result.innerHTML =
      '<section class="card idle-card">' +
      '<div class="idle-flask"><img src="assets/brand-icon.png?v=2" alt="工业制万物" /></div>' +
      "<h3>输入英文单词或词组，看看工业上要怎么造</h3>" +
      "<p>元素模式把词拆成元素符号（Ba + 2Na → banana）；化工模式则用常见原料去供应元素：CoO + Fe₂O₃ → coffee + O₂。</p>" +
      '<p class="hint-eq">Co + 2Fe → CoFFee&nbsp;&nbsp;·&nbsp;&nbsp;BaO + Na₂O → banana + O₂</p>' +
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
    var phrase = buildPhrase(entries);
    if (phrase) { renderPhrase(phrase); return; }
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
    entries.forEach(function (en, i) {
      parts.push(state.mode === "chemical" ? chemCardHTML(en, i) : cardHTML(en, i));
    });
    parts.push(elementPanelHTML(used));
    els.result.innerHTML = parts.join("");
    fitEqSigns();
    syncCopyBtn();
  }

  function renderPhrase(phrase) {
    var used = Object.create(null), orderCt = 0;
    phrase.groups.forEach(function (g) {
      if (!used[g.el.sym]) used[g.el.sym] = { el: g.el, count: 0, order: orderCt++ };
      used[g.el.sym].count += g.count;
    });
    var parts = [phraseSummaryHTML(phrase)];
    parts.push(state.mode === "chemical" ? chemPhraseCardHTML(phrase) : phraseCardHTML(phrase));
    parts.push(elementPanelHTML(used));
    els.result.innerHTML = parts.join("");
    fitEqSigns();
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
    if (state.mode === "chemical") bits.push('<span class="sb-item">🏭 化工模式</span>');
    return '<div class="summary-bar">' + bits.join("") + "</div>";
  }

  function cardHTML(en, index) {
    if (!en.strict.ok && !state.allowFictional) return errorCardHTML(en, false);
    var sol = solutionFor(en);
    if (!sol) return errorCardHTML(en, false);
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
    html += '<button type="button" class="mini-btn" data-act="export" data-i="' + index + '">导出图片</button>';
    html += "</div></div>";
    html += equationHTML(termsHTML(sol), sol, "");
    html += metricsHTML(sol);
    if (fic) html += fictNoteHTML(sol);
    if (!sol.ordered) html += reorderNoteHTML(sol);
    html += altsHTML(en, list, sol, index);
    html += "</article>";
    return html;
  }

  function errorCardHTML(en, chemical, extra) {
    var diag = en.strict.diagnostics || [];
    var items = diag.map(function (d) {
      var head = d.letter ? "<b>" + esc(d.letter.toUpperCase()) + "</b>" : "";
      if (d.count > 1) head += '<span class="err-pos">×' + d.count + "</span>";
      return "<li>" + head + " · " + esc(d.reason) + "</li>";
    }).join("");
    var hints = "";
    if (chemical) {
      hints += '<p class="err-hint">化工模式只使用真实元素与工业原料——这个词需要假想元素，没法用原料合成。</p>';
    } else if (!state.allowFictional) {
      hints += '<p class="err-hint">打开上方的「允许假想元素补位」，这个词就能继续反应。</p>';
    }
    if (extra) hints += '<p class="err-hint">' + esc(extra) + "</p>";
    return '<article class="card result-card err"><div class="rc-head"><span class="pill err">' +
      (chemical ? "✗ 无法生产" : "✗ 无法拼写") + "</span></div>" +
      '<div class="err-word">' + esc(en.word) + "</div>" +
      '<p class="err-lead">这些字母无法由真实元素符号拼出：</p>' +
      '<ul class="err-list">' + items + "</ul>" + hints + "</article>";
  }

  function groupChip(g) {
    var cls = "term" + (g.el.fictional ? " fict" : "");
    var coef = g.count > 1 ? '<span class="coef">' + g.count + "</span>" : "";
    var sym = g.el.fictional
      ? esc(g.el.letter.toUpperCase()) + '<sup class="star">*</sup>'
      : esc(g.el.sym);
    return '<span class="' + cls + '"' + elStyle(g.el) + ' title="' + esc(elTitle(g.el)) + '">' + coef +
      '<span class="sym">' + sym + "</span></span>";
  }

  function termsHTML(sol) {
    return sol.groups.map(groupChip).join('<span class="op">+</span>');
  }

  /* reaction conditions + product phase marks */
  var CONDITION_PRESETS = ["加热", "高温", "催化剂", "通电", "点燃", "加压", "光照"];
  function phaseOf(i) { return state.phases[i] || ""; }
  function phaseArrowText(i) {
    var p = phaseOf(i);
    return p === "gas" ? "↑" : (p === "solid" ? "↓" : "");
  }
  function phaseArrowHTML(i) {
    var p = phaseOf(i);
    if (p === "gas") return '<span class="phase-arrow" title="气体">↑</span>';
    if (p === "solid") return '<span class="phase-arrow down" title="沉淀">↓</span>';
    return "";
  }
  function phaseSelectHTML(i) {
    var p = phaseOf(i);
    return '<select class="phase-select" data-phase="' + i + '" aria-label="产物状态">' +
      '<option value="">状态</option>' +
      '<option value="gas"' + (p === "gas" ? " selected" : "") + '>气体 ↑</option>' +
      '<option value="solid"' + (p === "solid" ? " selected" : "") + '>沉淀 ↓</option></select>';
  }
  function bpPhaseOf(i) { return state.bpPhases[i] || ""; }
  function bpPhaseArrowText(i) {
    var p = bpPhaseOf(i);
    return p === "gas" ? "↑" : (p === "solid" ? "↓" : "");
  }
  function bpPhaseArrowHTML(i) {
    var p = bpPhaseOf(i);
    if (p === "gas") return '<span class="phase-arrow" title="气体">↑</span>';
    if (p === "solid") return '<span class="phase-arrow down" title="沉淀">↓</span>';
    return "";
  }
  function bpPhaseSelectHTML(i) {
    var p = bpPhaseOf(i);
    return '<select class="phase-select bp-phase-select" data-bp-phase="' + i + '" aria-label="副产物状态">' +
      '<option value="">状态</option>' +
      '<option value="gas"' + (p === "gas" ? " selected" : "") + '>气体 ↑</option>' +
      '<option value="solid"' + (p === "solid" ? " selected" : "") + '>沉淀 ↓</option></select>';
  }
  function byproductHTML(m, i) {
    return '<span class="bp-mol">' +
      (m.count > 1 ? '<span class="coef">' + m.count + "</span>" : "") +
      '<span class="bp-formula">' + formulaColoredHTML(m.formula) + "</span>" +
      bpPhaseArrowHTML(i) + bpPhaseSelectHTML(i) + "</span>";
  }
  function phaseWordHTML(lettersHTML, index, coefHTML) {
    return '<span class="pw">' + (coefHTML || "") + lettersHTML +
      phaseArrowHTML(index) + phaseSelectHTML(index) + "</span>";
  }
  function conditionsHTML() {
    if (!state.conditions.length) return "";
    return '<div class="eq-conditions">' + state.conditions.map(function (c) {
      return '<span class="eq-cond">' + esc(c) + "</span>";
    }).join("") + "</div>";
  }
  function conditionPrefix() {
    return state.conditions.length ? "[" + state.conditions.join(" + ") + "] " : "";
  }
  function renderConditionRow() {
    if (!els.conditionPresets) return;
    var html = CONDITION_PRESETS.map(function (c) {
      return '<button type="button" class="cond-btn' + (state.conditions.indexOf(c) >= 0 ? " active" : "") +
        '" data-cond="' + esc(c) + '">' + esc(c) + "</button>";
    }).join("");
    state.conditions.forEach(function (c) {
      if (CONDITION_PRESETS.indexOf(c) < 0) {
        html += '<button type="button" class="cond-btn active" data-cond="' + esc(c) +
          '" title="点击移除">' + esc(c) + " ×</button>";
      }
    });
    els.conditionPresets.innerHTML = html;
  }
  function toggleCondition(c) {
    var i = state.conditions.indexOf(c);
    if (i >= 0) state.conditions.splice(i, 1);
    else state.conditions.push(c);
    renderConditionRow();
    if (state.entries.length) render();
    else renderIdle();
  }
  function addCustomCondition() {
    if (!els.conditionInput) return;
    var v = els.conditionInput.value.trim();
    if (!v) return;
    if (state.conditions.indexOf(v) < 0) state.conditions.push(v);
    els.conditionInput.value = "";
    renderConditionRow();
    if (state.entries.length) render();
    else renderIdle();
  }

  /* Left side = raw materials, right side = product word + byproducts. */
  function equationBuild(reactantsHTML, productHTML, byproductsHTML, label) {
    var rhs = '<div class="product" aria-label="' + esc(label) + '">' + productHTML +
      (byproductsHTML ? '<span class="op eq-op">+</span>' + byproductsHTML : "") + "</div>";
    return '<div class="equation has-phase' + (byproductsHTML ? " with-bp" : "") +
      (state.conditions.length ? " has-conditions" : "") + '">' +
      '<div class="reactants">' + reactantsHTML + "</div>" +
      '<div class="rhs">' +
      '<div class="eq-sign-wrap">' + conditionsHTML() +
      '<div class="eq-sign" aria-hidden="true"></div></div>' +
      rhs +
      "</div></div>";
  }

  function equationHTML(reactantsHTML, sol, byproductsHTML, productCoef) {
    var product = productParts(sol);
    var coef = productCoef && productCoef > 1
      ? '<span class="coef">' + productCoef + "</span>" : "";
    return equationBuild(reactantsHTML, phaseWordHTML(product.html, 0, coef), byproductsHTML, sol.word);
  }

  function metric(key, val) {
    return '<div class="metric"><span class="m-key">' + key + '</span><span class="m-val">' + val + "</span></div>";
  }

  function metricsHTML(sol) {
    var items = [];
    items.push(metric("分子式", sol.fic ? "—" : esc(speller.formula(sol))));
    items.push(metric("相对分子质量", sol.fic ? "—" : sol.mass.toFixed(2)));
    items.push(metric("原子总数", String(sol.tok)));
    items.push(metric("原子利用率", "100.0%"));
    items.push(metric("副产物", "无"));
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
      "这不属于工业原料，关闭补位开关即可回到真实元素模式。</div>";
  }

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

  /* ------------------------------------------------------------------ */
  /* phrases: several words share ONE equation                           */
  /* ------------------------------------------------------------------ */
  function mergedGroupsOf(sols) {
    var map = Object.create(null), order = [];
    sols.forEach(function (sol) {
      sol.groups.forEach(function (g) {
        if (!map[g.el.sym]) { map[g.el.sym] = { el: g.el, count: 0 }; order.push(g.el.sym); }
        map[g.el.sym].count += g.count;
      });
    });
    return order.map(function (k) { return map[k]; });
  }

  function buildPhrase(entries) {
    if (!entries || entries.length < 2) return null;
    var sols = [];
    for (var i = 0; i < entries.length; i++) {
      var sol = solutionFor(entries[i]);
      if (!sol) return null;
      sols.push(sol);
    }
    var groups = mergedGroupsOf(sols);
    var fic = 0, mass = 0, tok = 0;
    groups.forEach(function (g) { if (g.el.fictional) fic += g.count; });
    sols.forEach(function (s) { mass += s.mass || 0; tok += s.tok || 0; });
    return {
      phrase: true,
      words: sols.map(function (s) { return s.word; }),
      sols: sols,
      groups: groups,
      fic: fic,
      ficTerms: groups.filter(function (g) { return g.el.fictional; }).length,
      ordered: sols.every(function (s) { return s.ordered; }),
      mass: mass,
      tok: tok,
      formula: groups.map(function (g) { return g.el.sym + (g.count > 1 ? g.count : ""); }).join(""),
      signature: groups.map(function (g) { return g.el.sym + "*" + g.count; }).join("|"),
      chemCache: null
    };
  }

  function phraseProductHTML(phrase, coef) {
    var head = coef && coef > 1 ? '<span class="coef">' + coef + "</span>" : "";
    return phrase.sols.map(function (sol, i) {
      return phaseWordHTML(productParts(sol).html, i, head);
    }).join('<span class="op eq-op">+</span>');
  }

  function phraseSummaryHTML(phrase) {
    var bits = ['<span class="sb-item ok">词组模式 · <b>' + phrase.sols.length + "</b> 个词共用一条方程式</span>"];
    bits.push('<span class="sb-item">生成物用 <b>+</b> 连接</span>');
    if (phrase.ficTerms) bits.push('<span class="sb-item warn">假想补位 <b>' + phrase.ficTerms + "</b></span>");
    else bits.push('<span class="sb-item ok">真实元素</span>');
    if (state.mode === "chemical") bits.push('<span class="sb-item">🏭 化工模式</span>');
    return '<div class="summary-bar">' + bits.join("") + "</div>";
  }

  function phraseMetricsHTML(phrase) {
    var items = [];
    items.push(metric("分子式", phrase.fic ? "—" : esc(phrase.formula)));
    items.push(metric("相对分子质量", phrase.fic ? "—" : phrase.mass.toFixed(2)));
    items.push(metric("原子总数", String(phrase.tok)));
    items.push(metric("原子利用率", "100.0%"));
    items.push(metric("副产物", "无"));
    items.push(metric("字母顺序", phrase.ordered ? "✓ 一致" : "🔀 重排"));
    items.push('<div class="metric"><span class="m-key">配平</span><span class="m-val ok">✓ 左右相等</span></div>');
    return '<div class="metrics">' + items.join("") + "</div>";
  }

  function phraseFictNote(phrase) {
    var letters = [];
    phrase.groups.forEach(function (g) {
      if (g.el.fictional && letters.indexOf(g.el.letter.toUpperCase()) < 0) {
        letters.push(g.el.letter.toUpperCase());
      }
    });
    return '<div class="fict-note">⚠ 词组里存在真实元素没有的字母：<b>' + letters.join("、") +
      "</b> 已用<b>假想元素</b>补位。</div>";
  }

  function phraseReorderNote(phrase) {
    var symStr = phrase.groups.map(function (g) {
      var s = g.el.fictional ? g.el.letter : g.el.sym.toLowerCase();
      var out = "";
      for (var i = 0; i < g.count; i++) out += s;
      return out;
    }).join("");
    return '<div class="reorder-note">🔀 元素符号不必按单词顺序书写：<b>' + esc(symStr) +
      "</b> 的字母重新排列后，正好是这 " + phrase.sols.length + " 个词。</div>";
  }

  function phraseCardHTML(phrase) {
    var fic = phrase.ficTerms;
    var pills = '<span class="pill ' + (fic ? "warn" : "ok") + '">' +
      (fic ? "⚠ 含 " + fic + " 个假想元素" : "✓ 100% 真实元素") + "</span>";
    if (!phrase.ordered) pills += '<span class="pill neutral">🔀 字母重排</span>';
    var html = '<article class="card result-card phrase-card">';
    html += '<div class="rc-head"><div class="rc-status">' + pills + '</div><div class="rc-actions">';
    html += '<button type="button" class="mini-btn" data-act="copy" data-phrase="1">复制</button>';
    html += '<button type="button" class="mini-btn" data-act="export" data-phrase="1">导出图片</button>';
    html += "</div></div>";
    html += equationBuild(
      phrase.groups.map(groupChip).join('<span class="op">+</span>'),
      phraseProductHTML(phrase),
      "",
      phrase.words.join(" ")
    );
    html += phraseMetricsHTML(phrase);
    if (fic) html += phraseFictNote(phrase);
    if (!phrase.ordered) html += phraseReorderNote(phrase);
    html += "</article>";
    return html;
  }

  /* ------------------------------------------------------------------ */
  /* chemistry mode                                                      */
  /* ------------------------------------------------------------------ */
  function plansFor(en, sol) {
    if (!planner) return null;
    var sig = sol.signature || "";
    if (en.chemCache && en.chemCache.sig === sig) return en.chemCache.result;
    var result = planner.plan(elementCounts(sol));
    en.chemCache = { sig: sig, result: result };
    return result;
  }

  function mergedByproducts(plan) {
    return (plan && plan.byproductsMolecules) ? plan.byproductsMolecules : [];
  }

  function feedChip(r) {
    return '<span class="feed-chip' + (r.feed.kind === "element" ? " feed-elem" : "") +
      '" title="' + esc(r.feed.n + " · " + r.feed.f) + '">' +
      (r.count > 1 ? '<span class="coef">' + r.count + "</span>" : "") +
      '<span class="ff">' + formulaColoredHTML(r.feed.f) + "</span></span>";
  }
  var SUB_DIGITS = { "0": "₀", "1": "₁", "2": "₂", "3": "₃", "4": "₄", "5": "₅", "6": "₆", "7": "₇", "8": "₈", "9": "₉" };
  function subscriptFormula(f) {
    return String(f).replace(/[0-9]/g, function (d) { return SUB_DIGITS[d]; });
  }
  function byproductListHTML(plan) {
    var mols = mergedByproducts(plan);
    return mols.map(function (m, i) { return byproductHTML(m, i); })
      .join('<span class="op eq-op">+</span>');
  }
  function byproductTextList(plan) {
    var mols = mergedByproducts(plan);
    if (!mols.length) return "无";
    return mols.map(function (m, i) {
      return (m.count > 1 ? m.count : "") + subscriptFormula(m.formula) + bpPhaseArrowText(i);
    }).join(" + ");
  }

  function chemCardHTML(en, index) {
    if (!en.strict.ok) return errorCardHTML(en, true);
    var sol = solutionFor(en);
    if (!sol) return errorCardHTML(en, true);
    var res = plansFor(en, sol);
    if (!res || !res.ok || !res.plans.length) {
      return errorCardHTML(en, true, "没有找到能覆盖这些元素的工业原料组合。");
    }
    var plan = res.plans[en.chemAlt % res.plans.length];
    var utilPct = (plan.utilization * 100);
    var product = productParts(sol);
    var mols = mergedByproducts(plan);

    var pills = '<span class="pill ok">🏭 化工模式</span>';
    pills += '<span class="pill ' + (utilPct >= 99.999 ? "ok" : "neutral") + '">原子利用率 ' + utilPct.toFixed(1) + "%</span>";
    if (utilPct >= 99.999) pills += '<span class="pill ok">♻ 原子经济</span>';
    if (plan.reactants.some(function (r) { return r.feed.kind === "element"; })) {
      pills += '<span class="pill warn">含单质原料</span>';
    }

    var html = '<article class="card result-card chem-card">';
    html += '<div class="rc-head"><div class="rc-status">' + pills + '</div><div class="rc-actions">';
    if (res.plans.length > 1) {
      html += '<button type="button" class="mini-btn" data-act="chem-cycle" data-i="' + index + '">换一种配方 ↻</button>';
    }
    html += '<button type="button" class="mini-btn" data-act="copy" data-i="' + index + '">复制</button>';
    html += '<button type="button" class="mini-btn" data-act="export" data-i="' + index + '">导出图片</button>';
    html += "</div></div>";

    html += equationHTML(
      plan.reactants.map(feedChip).join('<span class="op">+</span>'),
      sol,
      mols.length ? byproductListHTML(plan) : "",
      plan.productCoefficient
    );

    var items = [];
    items.push(metric("原料", plan.reactants.length + " 种"));
    items.push(metric("产物原子", String(plan.productAtoms)));
    items.push(metric("原料原子", String(plan.totalAtoms)));
    items.push(metric("原子利用率", utilPct.toFixed(1) + "%"));
    items.push(metric("副产物", mols.length ? esc(byproductTextList(plan)) : "无"));
    items.push(metric("副产物原子", String(plan.byproductAtoms)));
    items.push('<div class="metric"><span class="m-key">配平</span><span class="m-val ok">✓ 已配平</span></div>');
    html += '<div class="metrics">' + items.join("") + "</div>";

    html += '<div class="chem-note">🏭 化工模式：用常见工业原料供应产物所需的元素，多余原子记为副产物；' +
      "原子利用率 = 产物原子 ÷ 投料原子。" +
      (plan.productCoefficient > 1
        ? " 为使副产物是完整分子（如 O₂），方程式已整体 ×" + plan.productCoefficient + "。"
        : "") +
      (mols.length ? " 副产物：" + esc(byproductTextList(plan)) + "（可在每个副产物下方标记气体/沉淀）。" : " 该反应无副产物。") +
      " 数值用于演示，不代表真实工艺。</div>";

    html += '<div class="chem-element-line">元素读法：' + sol.groups.map(function (g) {
      return speller.termText(g);
    }).join(" + ") + "</div>";

    if (res.plans.length > 1) {
      var recipeChips = res.plans.slice(0, 5).map(function (p, i) {
        var label = p.reactants.map(function (r) {
          return (r.count > 1 ? r.count : "") + formulaHTML(r.feed.f);
        }).join(" + ");
        return '<button type="button" class="recipe-chip' + (i === en.chemAlt % res.plans.length ? " active" : "") +
          '" data-act="chem-alt" data-i="' + index + '" data-alt="' + i + '">' +
          label + " · " + (p.utilization * 100).toFixed(0) + "%" + "</button>";
      }).join("");
      html += '<div class="alts"><span class="alts-label">其他配方</span>' + recipeChips + "</div>";
    }
    html += "</article>";
    return html;
  }

  function countsFromGroups(groups) {
    var c = {};
    groups.forEach(function (g) { c[g.el.sym] = (c[g.el.sym] || 0) + g.count; });
    return c;
  }

  function phrasePlans(phrase) {
    if (!planner) return null;
    if (phrase.chemCache && phrase.chemCache.sig === phrase.signature) return phrase.chemCache.result;
    var result = planner.plan(countsFromGroups(phrase.groups));
    phrase.chemCache = { sig: phrase.signature, result: result };
    return result;
  }

  function chemPhraseCardHTML(phrase) {
    var res = phrasePlans(phrase);
    if (!res || !res.ok || !res.plans.length) {
      return '<article class="card result-card err"><div class="rc-head"><span class="pill err">✗ 无法生产</span></div>' +
        '<div class="err-word">' + esc(phrase.words.join(" ")) + "</div>" +
        '<p class="err-lead">没有找到能覆盖这些元素的工业原料组合。</p></article>';
    }
    var plan = res.plans[state.phraseChemAlt % res.plans.length];
    var utilPct = plan.utilization * 100;
    var mols = mergedByproducts(plan);
    var pills = '<span class="pill ok">🏭 化工模式</span>';
    pills += '<span class="pill ' + (utilPct >= 99.999 ? "ok" : "neutral") + '">原子利用率 ' + utilPct.toFixed(1) + "%</span>";
    if (utilPct >= 99.999) pills += '<span class="pill ok">♻ 原子经济</span>';
    if (plan.reactants.some(function (r) { return r.feed.kind === "element"; })) {
      pills += '<span class="pill warn">含单质原料</span>';
    }
    var html = '<article class="card result-card chem-card phrase-card">';
    html += '<div class="rc-head"><div class="rc-status">' + pills + '</div><div class="rc-actions">';
    if (res.plans.length > 1) {
      html += '<button type="button" class="mini-btn" data-act="chem-phrase-cycle" data-phrase="1">换一种配方 ↻</button>';
    }
    html += '<button type="button" class="mini-btn" data-act="copy" data-phrase="1">复制</button>';
    html += '<button type="button" class="mini-btn" data-act="export" data-phrase="1">导出图片</button>';
    html += "</div></div>";
    html += equationBuild(
      plan.reactants.map(feedChip).join('<span class="op">+</span>'),
      phraseProductHTML(phrase, plan.productCoefficient),
      mols.length ? byproductListHTML(plan) : "",
      phrase.words.join(" ")
    );
    var items = [];
    items.push(metric("原料", plan.reactants.length + " 种"));
    items.push(metric("产物原子", String(plan.productAtoms)));
    items.push(metric("原料原子", String(plan.totalAtoms)));
    items.push(metric("原子利用率", utilPct.toFixed(1) + "%"));
    items.push(metric("副产物", mols.length ? esc(byproductTextList(plan)) : "无"));
    items.push(metric("副产物原子", String(plan.byproductAtoms)));
    items.push('<div class="metric"><span class="m-key">配平</span><span class="m-val ok">✓ 已配平</span></div>');
    html += '<div class="metrics">' + items.join("") + "</div>";
    html += '<div class="chem-note">🏭 化工模式：用常见工业原料供应这些词所需的元素，多余原子记为副产物；' +
      "原子利用率 = 产物原子 ÷ 投料原子。" +
      (plan.productCoefficient > 1 ? " 为使副产物是完整分子（如 O₂），方程式已整体 ×" + plan.productCoefficient + "。" : "") +
      (mols.length ? " 副产物：" + esc(byproductTextList(plan)) + "（可在每个副产物下方标记气体/沉淀）。" : " 该反应无副产物。") +
      " 数值用于演示，不代表真实工艺。</div>";
    html += '<div class="chem-element-line">元素读法：' + phrase.sols.map(function (sol) {
      return sol.groups.map(function (g) { return speller.termText(g); }).join(" + ");
    }).join(" ｜ ") + "</div>";
    if (res.plans.length > 1) {
      var recipeChips = res.plans.slice(0, 5).map(function (p, i) {
        var label = p.reactants.map(function (r) {
          return (r.count > 1 ? r.count : "") + formulaHTML(r.feed.f);
        }).join(" + ");
        return '<button type="button" class="recipe-chip' + (i === state.phraseChemAlt % res.plans.length ? " active" : "") +
          '" data-act="chem-phrase-alt" data-phrase="1" data-alt="' + i + '">' +
          label + " · " + (p.utilization * 100).toFixed(0) + "%" + "</button>";
      }).join("");
      html += '<div class="alts"><span class="alts-label">其他配方</span>' + recipeChips + "</div>";
    }
    html += "</article>";
    return html;
  }

  function elementPanelHTML(used) {
    var keys = Object.keys(used);
    if (!keys.length) return "";
    keys.sort(function (a, b) { return used[a].order - used[b].order; });
    var cards = keys.map(function (k) {
      var u = used[k], el = u.el;
      var cls = "el-card" + (el.fictional ? " fict" : "");
      var zTxt = el.fictional ? "★" : String(el.z);
      var symTxt = el.fictional ? esc(el.letter.toUpperCase()) + "*" : esc(el.sym);
      var nameTxt = el.fictional ? "假想元素" : (el.zh || el.en);
      return '<button type="button" class="' + cls + '"' + elStyle(el) + ' data-el="' + esc(el.sym) + '">' +
        '<span class="el-z">' + zTxt + "</span>" +
        '<span class="el-sym">' + symTxt + "</span>" +
        '<span class="el-name">' + esc(nameTxt) + "</span>" +
        '<span class="el-count">×' + u.count + "</span></button>";
    }).join("");
    return '<section class="card panel"><div class="panel-head"><h3>元素档案</h3>' +
      "<p>颜色 = 元素，点击查看周期表</p></div>" +
      '<div class="el-grid">' + cards + "</div></section>";
  }

  /* ------------------------------------------------------------------ */
  /* copy texts                                                          */
  /* ------------------------------------------------------------------ */
  function elementText(en) {
    var sol = solutionFor(en);
    if (!sol) return en.word + " → （无法拼写）";
    return conditionPrefix() + sol.groups.map(function (g) { return speller.termText(g); }).join(" + ") +
      " = " + productParts(sol).text + phaseArrowText(0);
  }
  function chemicalText(en) {
    var sol = solutionFor(en);
    if (!sol) return en.word + " → （无法生产）";
    var res = plansFor(en, sol);
    if (!res || !res.ok || !res.plans.length) return en.word + " → （无可用配方）";
    var plan = res.plans[en.chemAlt % res.plans.length];
    var lhs = plan.reactants.map(function (r) {
      return (r.count > 1 ? r.count : "") + r.feed.f;
    }).join(" + ");
    var rhs = (plan.productCoefficient > 1 ? plan.productCoefficient : "") + productParts(sol).text + phaseArrowText(0);
    var bps = mergedByproducts(plan).map(function (m, i) {
      return (m.count > 1 ? m.count : "") + subscriptFormula(m.formula) + bpPhaseArrowText(i);
    }).join(" + ");
    return conditionPrefix() + lhs + " = " + rhs + (bps ? " + " + bps : "");
  }
  function equationText(en) {
    return state.mode === "chemical" ? chemicalText(en) : elementText(en);
  }

  function phraseElementText(phrase) {
    var lhs = phrase.groups.map(function (g) { return speller.termText(g); }).join(" + ");
    var rhs = phrase.sols.map(function (sol, i) { return productParts(sol).text + phaseArrowText(i); }).join(" + ");
    return conditionPrefix() + lhs + " = " + rhs;
  }
  function phraseChemicalText(phrase) {
    var res = phrasePlans(phrase);
    if (!res || !res.ok || !res.plans.length) return phrase.words.join(" ") + " = （无可用配方）";
    var plan = res.plans[state.phraseChemAlt % res.plans.length];
    var lhs = plan.reactants.map(function (r) {
      return (r.count > 1 ? r.count : "") + r.feed.f;
    }).join(" + ");
    var pc = plan.productCoefficient > 1 ? String(plan.productCoefficient) : "";
    var rhs = phrase.sols.map(function (sol, i) { return pc + productParts(sol).text + phaseArrowText(i); }).join(" + ");
    var bps = mergedByproducts(plan).map(function (m, i) {
      return (m.count > 1 ? m.count : "") + subscriptFormula(m.formula) + bpPhaseArrowText(i);
    }).join(" + ");
    return conditionPrefix() + lhs + " = " + rhs + (bps ? " + " + bps : "");
  }
  function phraseEquationText(phrase) {
    return state.mode === "chemical" ? phraseChemicalText(phrase) : phraseElementText(phrase);
  }

  function fitEqSigns() {
    $$(".eq-sign-wrap").forEach(function (wrap) {
      var conds = wrap.querySelector(".eq-conditions");
      var fontSize = parseFloat(getComputedStyle(wrap).fontSize) || 32;
      var minW = Math.round(fontSize * 1.8);
      var condW = conds ? Math.ceil(conds.scrollWidth) : 0;
      wrap.style.minWidth = Math.max(minW, condW + 14) + "px";
    });
  }

  function syncCopyBtn() {
    els.copyAll.hidden = !state.entries.length;
  }
  function syncModeButtons() {
    if (!els.modeElement || !els.modeChemical) return;
    els.modeElement.classList.toggle("active", state.mode === "element");
    els.modeChemical.classList.toggle("active", state.mode === "chemical");
    var switchWrap = els.toggle ? els.toggle.closest(".switch") : null;
    if (switchWrap) switchWrap.classList.toggle("disabled", state.mode === "chemical");
    if (els.toggle) els.toggle.disabled = state.mode === "chemical";
  }

  /* ------------------------------------------------------------------ */
  /* convert                                                             */
  /* ------------------------------------------------------------------ */
  function convert(raw, opts) {
    opts = opts || {};
    var trimmed = String(raw == null ? "" : raw).trim();
    state.lastInput = trimmed;
    els.clear.hidden = trimmed.length === 0;
    state.phraseChemAlt = 0;
    if (!opts.keepPhases) { state.phases = {}; state.bpPhases = {}; }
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
        renderMessage("没有可以反应的字母", "请输入英文单词或词组，例如 coffee、banana。");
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
    var phrase = buildPhrase(state.entries);
    var txt = phrase ? phraseEquationText(phrase) : state.entries.map(equationText).join("\n");
    if (txt) copyText(txt);
  }

  /* ------------------------------------------------------------------ */
  /* periodic table (category colours preserved)                         */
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
    var color = elColor(el);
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
  /* export to PNG (canvas)                                              */
  /* ------------------------------------------------------------------ */
  function cvFont(size, weight) {
    return (weight || 600) + " " + size + 'px "Cambria","Georgia","Times New Roman",serif';
  }
  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function glow(ctx, x, y, r, color) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function tokenFont(kind, size) {
    return kind === "op" ? '400 ' + Math.round(size * 0.78) + 'px "Segoe UI","Microsoft YaHei",sans-serif'
      : cvFont(size);
  }
  function canvasFormulaSegs(formula) {
    var out = [];
    var i = 0;
    while (i < formula.length) {
      var ch = formula.charAt(i);
      if (ch >= "A" && ch <= "Z") {
        var sym = ch;
        i++;
        if (i < formula.length && formula.charAt(i) >= "a" && formula.charAt(i) <= "z") { sym += formula.charAt(i); i++; }
        var el = ELEMENT_BY_SYM[sym];
        out.push({ t: sym, color: el ? elColor(el) : "#eaf5f8" });
      } else if (ch >= "0" && ch <= "9") {
        var num = ch;
        i++;
        while (i < formula.length && formula.charAt(i) >= "0" && formula.charAt(i) <= "9") { num += formula.charAt(i); i++; }
        out.push({ t: num, color: "#8ba3b0", small: true });
      } else {
        out.push({ t: ch, color: "#8ba3b0" });
        i++;
      }
    }
    return out;
  }
  function canvasTokenWidth(ctx, tk, size) {
    if (tk.segs) {
      var w = 0;
      tk.segs.forEach(function (s) {
        ctx.font = s.small ? '600 ' + Math.round(size * 0.62) + 'px "Cambria","Georgia",serif' : cvFont(size);
        w += ctx.measureText(s.t).width;
      });
      return w;
    }
    ctx.font = tokenFont(tk.kind, size);
    return ctx.measureText(tk.t).width;
  }
  function canvasDrawToken(ctx, tk, x, y, size) {
    if (tk.segs) {
      tk.segs.forEach(function (s) {
        ctx.font = s.small ? '600 ' + Math.round(size * 0.62) + 'px "Cambria","Georgia",serif' : cvFont(size);
        ctx.fillStyle = s.color || "#eaf5f8";
        ctx.fillText(s.t, x, s.small ? y + size * 0.16 : y);
        x += ctx.measureText(s.t).width;
      });
      return;
    }
    ctx.font = tokenFont(tk.kind, size);
    ctx.fillStyle = tk.kind === "op" ? "#8ba3b0" : (tk.color || "#eaf5f8");
    ctx.fillText(tk.t, x, y);
  }
  function drawTokens(ctx, tokens, cx, yTop, maxW, size) {
    var gap = Math.round(size * 0.36);
    var measured = tokens.map(function (tk) {
      return { tk: tk, w: canvasTokenWidth(ctx, tk, size) + gap };
    });
    if (measured.length) measured[measured.length - 1].w -= gap;
    var lines = [], line = [], lineW = 0;
    measured.forEach(function (m) {
      if (line.length && lineW + m.w > maxW) { lines.push({ items: line, w: lineW - gap }); line = []; lineW = 0; }
      line.push(m);
      lineW += m.w;
    });
    if (line.length) lines.push({ items: line, w: lineW - gap });
    var lh = size * 1.5;
    var y = yTop;
    lines.forEach(function (ln) {
      var x = cx - ln.w / 2;
      ln.items.forEach(function (it) {
        ctx.textAlign = "left";
        ctx.textBaseline = "alphabetic";
        canvasDrawToken(ctx, it.tk, x, y, size);
        x += it.w;
      });
      y += lh;
    });
    return y;
  }
  function drawMetricPills(ctx, items, cx, y) {
    ctx.font = '400 12.5px "Microsoft YaHei","PingFang SC",sans-serif';
    var widths = items.map(function (t) { return ctx.measureText(t).width + 22; });
    var total = widths.reduce(function (a, b) { return a + b; }, 0) + Math.max(0, items.length - 1) * 8;
    var x = cx - total / 2;
    items.forEach(function (t, i) {
      roundRectPath(ctx, x, y, widths[i], 30, 9);
      ctx.fillStyle = "rgba(255,255,255,0.04)"; ctx.fill();
      ctx.strokeStyle = "rgba(150,195,215,0.16)"; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = "#cfe0e8"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(t, x + widths[i] / 2, y + 16);
      x += widths[i] + 8;
    });
  }
  function equationTokens(en, sol) {
    var tokens = [];
    var isChem = state.mode === "chemical";
    if (isChem) {
      var res = plansFor(en, sol);
      var plan = res && res.ok ? res.plans[en.chemAlt % res.plans.length] : null;
      if (plan) plan.reactants.forEach(function (r, i) {
        if (i) tokens.push({ t: "+", kind: "op" });
        if (r.count > 1) tokens.push({ t: String(r.count), color: "#ffd98f" });
        tokens.push({ segs: canvasFormulaSegs(r.feed.f) });
      });
      tokens.push({ t: "=", kind: "op" });
      if (plan && plan.productCoefficient > 1) tokens.push({ t: String(plan.productCoefficient), color: "#eaf5f8" });
      tokens.push({ segs: productLetters(sol).map(function (l) { return { t: l.ch, color: l.color }; }) });
      if (phaseArrowText(0)) tokens.push({ t: phaseArrowText(0), color: "#3de3a8" });
      if (plan) mergedByproducts(plan).forEach(function (m, i) {
        tokens.push({ t: "+", kind: "op" });
        if (m.count > 1) tokens.push({ t: String(m.count), color: "#8ba3b0" });
        tokens.push({ segs: canvasFormulaSegs(m.formula) });
        if (bpPhaseArrowText(i)) tokens.push({ t: bpPhaseArrowText(i), color: "#3de3a8" });
      });
    } else {
      sol.groups.forEach(function (g, i) {
        if (i) tokens.push({ t: "+", kind: "op" });
        tokens.push({
          t: (g.count > 1 ? String(g.count) : "") + (g.el.fictional ? g.el.letter.toUpperCase() + "*" : g.el.sym),
          color: elColor(g.el)
        });
      });
      tokens.push({ t: "=", kind: "op" });
      tokens.push({ segs: productLetters(sol).map(function (l) { return { t: l.ch, color: l.color }; }) });
      if (phaseArrowText(0)) tokens.push({ t: phaseArrowText(0), color: "#3de3a8" });
    }
    return tokens;
  }
  function exportMetrics(en, sol) {
    if (state.mode === "chemical") {
      var res = plansFor(en, sol);
      if (!res || !res.ok) return [];
      var plan = res.plans[en.chemAlt % res.plans.length];
      var bps = mergedByproducts(plan).map(function (m, i) {
        return (m.count > 1 ? m.count : "") + subscriptFormula(m.formula) + bpPhaseArrowText(i);
      }).join(" + ");
      return [
        "原料 " + plan.reactants.length + " 种",
        "原子利用率 " + (plan.utilization * 100).toFixed(1) + "%",
        bps ? "副产物 " + bps : "副产物 无"
      ];
    }
    return ["分子式 " + speller.formula(sol), "原子利用率 100.0%", "副产物 无"];
  }
  function renderCardCanvas(en) {
    var sol = solutionFor(en);
    if (!sol) return null;
    if (!window.CardExporter) return null;
    var isChem = state.mode === "chemical";
    var note = isChem
      ? "原子利用率 = 产物原子 ÷ 投料原子 · 副产物写在等号右边"
      : "每个字母都来自元素符号 · 原子利用率 100%";
    return window.CardExporter.render({
      letters: productLetters(sol),
      tokens: equationTokens(en, sol),
      metrics: exportMetrics(en, sol),
      isChem: isChem,
      note: note,
      conditions: state.conditions.slice()
    });
  }
  function exportCard(en) {
    var cv = renderCardCanvas(en);
    if (!cv) { toast("无法导出这张卡片"); return; }
    cv.toBlob(function (blob) {
      if (!blob) { toast("导出失败"); return; }
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = (en.word || "equation").replace(/[^0-9A-Za-z_-]+/g, "_") + "-工业制万物.png";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
      toast("图片已导出");
    }, "image/png");
  }

  function phraseEquationTokens(phrase) {
    var tokens = [];
    var isChem = state.mode === "chemical";
    if (isChem) {
      var res = phrasePlans(phrase);
      var plan = res && res.ok ? res.plans[state.phraseChemAlt % res.plans.length] : null;
      if (plan) plan.reactants.forEach(function (r, i) {
        if (i) tokens.push({ t: "+", kind: "op" });
        if (r.count > 1) tokens.push({ t: String(r.count), color: "#ffd98f" });
        tokens.push({ segs: canvasFormulaSegs(r.feed.f) });
      });
      tokens.push({ t: "=", kind: "op" });
      if (plan && plan.productCoefficient > 1) tokens.push({ t: String(plan.productCoefficient), color: "#eaf5f8" });
      phrase.sols.forEach(function (sol, i) {
        if (i) tokens.push({ t: "+", kind: "op" });
        if (plan && plan.productCoefficient > 1) tokens.push({ t: String(plan.productCoefficient), color: "#eaf5f8" });
        tokens.push({ segs: productLetters(sol).map(function (l) { return { t: l.ch, color: l.color }; }) });
        if (phaseArrowText(i)) tokens.push({ t: phaseArrowText(i), color: "#3de3a8" });
      });
      if (plan) mergedByproducts(plan).forEach(function (m, i) {
        tokens.push({ t: "+", kind: "op" });
        if (m.count > 1) tokens.push({ t: String(m.count), color: "#8ba3b0" });
        tokens.push({ segs: canvasFormulaSegs(m.formula) });
        if (bpPhaseArrowText(i)) tokens.push({ t: bpPhaseArrowText(i), color: "#3de3a8" });
      });
    } else {
      phrase.groups.forEach(function (g, i) {
        if (i) tokens.push({ t: "+", kind: "op" });
        tokens.push({
          t: (g.count > 1 ? String(g.count) : "") + (g.el.fictional ? g.el.letter.toUpperCase() + "*" : g.el.sym),
          color: elColor(g.el)
        });
      });
      tokens.push({ t: "=", kind: "op" });
      phrase.sols.forEach(function (sol, i) {
        if (i) tokens.push({ t: "+", kind: "op" });
        tokens.push({ segs: productLetters(sol).map(function (l) { return { t: l.ch, color: l.color }; }) });
        if (phaseArrowText(i)) tokens.push({ t: phaseArrowText(i), color: "#3de3a8" });
      });
    }
    return tokens;
  }

  function phraseExportMetrics(phrase) {
    if (state.mode === "chemical") {
      var res = phrasePlans(phrase);
      if (!res || !res.ok) return [];
      var plan = res.plans[state.phraseChemAlt % res.plans.length];
      var bps = mergedByproducts(plan).map(function (m, i) {
        return (m.count > 1 ? m.count : "") + subscriptFormula(m.formula) + bpPhaseArrowText(i);
      }).join(" + ");
      return [
        "原料 " + plan.reactants.length + " 种",
        "原子利用率 " + (plan.utilization * 100).toFixed(1) + "%",
        bps ? "副产物 " + bps : "副产物 无"
      ];
    }
    return ["词组 " + phrase.sols.length + " 个词", "原子利用率 100.0%", "副产物 无"];
  }

  function renderPhraseCanvas(phrase) {
    if (!window.CardExporter) return null;
    var metrics = phraseExportMetrics(phrase);
    if (!metrics.length) return null;
    var isChem = state.mode === "chemical";
    return window.CardExporter.render({
      letterGroups: phrase.sols.map(function (sol) { return productLetters(sol); }),
      tokens: phraseEquationTokens(phrase),
      metrics: metrics,
      isChem: isChem,
      conditions: state.conditions.slice(),
      note: isChem
        ? "词组模式：产物用 + 连接 · 原子利用率 = 产物原子 ÷ 投料原子"
        : "词组模式：多个词共用一条方程式 · 原子利用率 100%"
    });
  }

  function exportPhraseCard(phrase) {
    var cv = renderPhraseCanvas(phrase);
    if (!cv) { toast("无法导出这张卡片"); return; }
    cv.toBlob(function (blob) {
      if (!blob) { toast("导出失败"); return; }
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = phrase.words.join("-").replace(/[^0-9A-Za-z_-]+/g, "_") + "-工业制万物.png";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
      toast("图片已导出");
    }, "image/png");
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

  function setMode(mode) {
    state.mode = mode;
    syncModeButtons();
    var switchWrap = els.toggle ? els.toggle.closest(".switch") : null;
    if (switchWrap) switchWrap.classList.toggle("disabled", mode === "chemical");
    if (els.toggle) els.toggle.disabled = mode === "chemical";
    if (state.entries.length) render();
    else renderIdle();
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
    if (els.modeElement) els.modeElement.addEventListener("click", function () { setMode("element"); });
    if (els.modeChemical) els.modeChemical.addEventListener("click", function () { setMode("chemical"); });
    els.random.addEventListener("click", function () {
      var pool = EXAMPLES.filter(function (ex) { return ex.w !== state.lastInput.toLowerCase(); });
      var pick = pool[Math.floor(Math.random() * pool.length)] || EXAMPLES[0];
      setInput(pick.w);
    });
    els.copyAll.addEventListener("click", copyAll);

    if (els.conditionPresets) {
      els.conditionPresets.addEventListener("click", function (ev) {
        var b = ev.target.closest("[data-cond]");
        if (b) toggleCondition(b.getAttribute("data-cond"));
      });
    }
    if (els.conditionInput) {
      els.conditionInput.addEventListener("keydown", function (ev) {
        if (ev.key !== "Enter") return;
        ev.preventDefault();
        addCustomCondition();
      });
    }
    if (els.conditionAdd) {
      els.conditionAdd.addEventListener("click", addCustomCondition);
    }

    els.result.addEventListener("click", function (ev) {
      var btn = ev.target.closest("[data-act]");
      if (btn) {
        var act = btn.getAttribute("data-act");
        if (btn.getAttribute("data-phrase")) {
          var phrase = buildPhrase(state.entries);
          if (!phrase) return;
          if (act === "copy") {
            copyText(phraseEquationText(phrase));
          } else if (act === "export") {
            exportPhraseCard(phrase);
          } else if (act === "chem-phrase-cycle") {
            var pres = phrasePlans(phrase);
            if (pres && pres.plans.length) {
              state.phraseChemAlt = (state.phraseChemAlt + 1) % pres.plans.length;
              render();
            }
          } else if (act === "chem-phrase-alt") {
            state.phraseChemAlt = +btn.getAttribute("data-alt");
            render();
          }
          return;
        }
        var en = state.entries[+btn.getAttribute("data-i")];
        if (!en) return;
        if (act === "copy") {
          copyText(equationText(en));
        } else if (act === "cycle") {
          var list = solutionsFor(en);
          if (list && list.length) { en.alt = (en.alt + 1) % list.length; en.chemAlt = 0; render(); }
        } else if (act === "alt") {
          en.alt = +btn.getAttribute("data-alt");
          en.chemAlt = 0;
          render();
        } else if (act === "chem-cycle") {
          var res = plansFor(en, solutionFor(en));
          if (res && res.plans.length) { en.chemAlt = (en.chemAlt + 1) % res.plans.length; render(); }
        } else if (act === "chem-alt") {
          en.chemAlt = +btn.getAttribute("data-alt");
          render();
        } else if (act === "export") {
          exportCard(en);
        }
        return;
      }
      var elBtn = ev.target.closest("[data-el]");
      if (elBtn) openTable(elBtn.getAttribute("data-el"));
    });

    els.result.addEventListener("change", function (ev) {
      var bsel = ev.target.closest(".bp-phase-select");
      if (bsel) {
        var bidx = +bsel.getAttribute("data-bp-phase");
        var bval = bsel.value;
        if (bval) state.bpPhases[bidx] = bval;
        else delete state.bpPhases[bidx];
        render();
        return;
      }
      var sel = ev.target.closest(".phase-select");
      if (!sel) return;
      var idx = +sel.getAttribute("data-phase");
      var val = sel.value;
      if (val) state.phases[idx] = val;
      else delete state.phases[idx];
      render();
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

    window.addEventListener("resize", fitEqSigns);

    window.addEventListener("hashchange", function () {
      var raw = readHash();
      if (raw && raw !== state.lastInput) {
        els.input.value = raw;
        convert(raw, { keepHash: true });
      }
    });

    var params = Object.create(null);
    location.search.replace(/^\?/, "").split("&").forEach(function (p) {
      if (!p) return;
      var kv = p.split("=");
      params[kv[0]] = kv.length > 1 ? decodeURIComponent(kv[1].replace(/\+/g, " ")) : true;
    });
    state.allowFictional = params.fictional === true;
    els.toggle.checked = state.allowFictional;
    state.mode = params.chem ? "chemical" : "element";
    if (params.cond) {
      state.conditions = String(params.cond).split(/[,，+]/).map(function (s) { return s.trim(); })
        .filter(Boolean).slice(0, 8);
    }
    var initialPhases = {};
    if (params.phase) {
      String(params.phase).split(",").forEach(function (v, i) {
        if (v === "gas" || v === "solid") initialPhases[i] = v;
      });
    }
    var initialBpPhases = {};
    if (params.bphase) {
      String(params.bphase).split(",").forEach(function (v, i) {
        if (v === "gas" || v === "solid") initialBpPhases[i] = v;
      });
    }
    syncModeButtons();
    renderConditionRow();

    var initial = readHash() || "coffee";
    els.input.value = initial;
    convert(initial, { keepHash: true, keepPhases: true });
    if (Object.keys(initialPhases).length) state.phases = initialPhases;
    if (Object.keys(initialBpPhases).length) state.bpPhases = initialBpPhases;
    if (Object.keys(initialPhases).length || Object.keys(initialBpPhases).length) render();
    if (params.table) {
      setTimeout(function () { openTable(); }, 60);
    }
    if (params.canvas && state.entries.length) {
      setTimeout(function () {
        var phrase = buildPhrase(state.entries);
        var cv = phrase ? renderPhraseCanvas(phrase) : renderCardCanvas(state.entries[0]);
        if (!cv) return;
        cv.style.width = cv.width + "px";
        cv.style.maxWidth = "none";
        cv.style.position = "fixed";
        cv.style.left = "0";
        cv.style.top = "0";
        cv.style.outline = "2px solid #ff00ff";
        document.body.innerHTML = "";
        document.body.appendChild(cv);
      }, 50);
    }
    els.input.focus();
    try { els.input.setSelectionRange(initial.length, initial.length); } catch (e) {}
  }

  boot();
})();
