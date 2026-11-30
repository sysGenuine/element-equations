/* speller.js - decompose words into real element symbols (with an optional
   clearly-marked fictional fallback for letters no element symbol provides). */
(function (global) {
  "use strict";

  var MAX_TOKENS_SLACK = 3;
  var MAX_SOLUTIONS = 4000;
  var MAX_NODES = 30000;

  function create(chem) {
    var realByLen = { 1: Object.create(null), 2: Object.create(null) };
    chem.ELEMENTS.forEach(function (el) {
      realByLen[el.sym.length][el.sym.toLowerCase()] = el;
    });
    var fictByLetter = Object.create(null);
    chem.FICTIONAL.forEach(function (f) { fictByLetter[f.letter] = f; });

    var endable = Object.create(null);
    Object.keys(realByLen[1]).forEach(function (k) { endable[k] = true; });
    Object.keys(realByLen[2]).forEach(function (k) { endable[k.charAt(1)] = true; });

    function optionsAt(word, i, allowFictional) {
      var out = [];
      var two = word.substr(i, 2);
      if (two.length === 2 && realByLen[2][two]) out.push({ el: realByLen[2][two], len: 2 });
      var one = word.charAt(i);
      if (realByLen[1][one]) out.push({ el: realByLen[1][one], len: 1 });
      else if (allowFictional && fictByLetter[one]) out.push({ el: fictByLetter[one], len: 1 });
      return out;
    }

    /* dp[i] = [min fictional count, min token count] for the suffix word[i..] */
    function minSuffix(word, allowFictional) {
      var n = word.length;
      var dp = new Array(n + 1);
      dp[n] = [0, 0];
      for (var i = n - 1; i >= 0; i--) {
        var best = null;
        var opts = optionsAt(word, i, allowFictional);
        for (var o = 0; o < opts.length; o++) {
          var s = dp[i + opts[o].len];
          if (!s) continue;
          var c = [(opts[o].el.fictional ? 1 : 0) + s[0], 1 + s[1]];
          if (!best || c[0] < best[0] || (c[0] === best[0] && c[1] < best[1])) best = c;
        }
        dp[i] = best;
      }
      return dp;
    }

    function diagnose(word) {
      var w = word.toLowerCase();
      var fails = [];
      for (var i = 0; i < w.length; i++) {
        if (!optionsAt(w, i, false).length) fails.push({ index: i, letter: w.charAt(i) });
      }
      if (!fails.length) {
        return [{ letter: "", positions: [], reason: "这串字母无法被完整切分成真实元素符号" }];
      }
      var byLetter = Object.create(null);
      var order = [];
      for (var f = 0; f < fails.length; f++) {
        var ch = fails[f].letter;
        if (!byLetter[ch]) { byLetter[ch] = []; order.push(ch); }
        byLetter[ch].push(fails[f].index);
      }
      return order.map(function (letter) {
        var positions = byLetter[letter];
        var at = positions[0];
        var next = w.charAt(at + 1);
        var reason;
        if (letter === "j" || letter === "q") {
          reason = "字母 " + letter.toUpperCase() + " 从未出现在任何元素符号中，无法被拼出";
        } else if (letter === "x" && next !== "e") {
          reason = "字母 X 只出现在 Xe（氙）中，这里的 X 后面不是 E";
        } else if (!realByLen[1][letter]) {
          reason = "字母 " + letter.toUpperCase() + " 没有单字母元素符号";
          if (at < w.length - 1) reason += "，与后面的「" + next.toUpperCase() + "」也拼不出真实元素符号";
          else reason += "，也不能用来作结尾";
        } else {
          reason = "字母 " + letter.toUpperCase() + " 在这里接不上任何真实元素符号";
        }
        return { letter: letter, positions: positions, reason: reason };
      });
    }

    function buildSolution(tokens) {
      var groups = [];
      var totalZ = 0;
      for (var i = 0; i < tokens.length; i++) {
        var el = tokens[i];
        var last = groups[groups.length - 1];
        if (last && last.el === el) last.count++;
        else groups.push({ el: el, count: 1 });
        totalZ += el.z || 0;
      }
      var fic = 0, realCount = 0, mass = 0, firstFic = 999, seenReal = 0;
      for (var g = 0; g < groups.length; g++) {
        if (groups[g].el.fictional) {
          fic += groups[g].count;
          if (firstFic === 999) firstFic = seenReal;
        } else {
          realCount += groups[g].count;
          seenReal += groups[g].count;
        }
        if (typeof groups[g].el.mass === "number") mass += groups[g].el.mass * groups[g].count;
      }
      var signature = groups.map(function (g) { return g.count + "|" + g.el.sym; }).join(",");
      return {
        tokens: tokens.slice(), groups: groups, fic: fic, tok: tokens.length,
        firstFic: firstFic, realCount: realCount, totalZ: totalZ, mass: mass, signature: signature
      };
    }

    function termText(g) { return g.count > 1 ? g.count + g.el.sym : g.el.sym; }
    function eqText(sol) { return sol.groups.map(termText).join(" + ") + " \u2192 " + sol.word; }

    var SUB = ["\u2080", "\u2081", "\u2082", "\u2083", "\u2084", "\u2085", "\u2086", "\u2087", "\u2088", "\u2089"];
    function sub(n) { return String(n).split("").map(function (d) { return SUB[+d]; }).join(""); }
    function formula(sol) {
      return sol.groups.map(function (g) {
        return g.el.sym + (g.count > 1 ? sub(g.count) : "");
      }).join("");
    }

    function solve(word, opts) {
      opts = opts || {};
      var allowFictional = opts.allowFictional !== false;
      var original = String(word == null ? "" : word);
      var w = original.toLowerCase();
      if (!/^[a-z]+$/.test(w)) {
        return { ok: false, word: original, invalid: true, diagnostics: [] };
      }
      var dp = minSuffix(w, allowFictional);
      if (!dp[0]) {
        return { ok: false, word: original, invalid: false, diagnostics: diagnose(w) };
      }
      var bestFic = dp[0][0], bestTok = dp[0][1];
      var sols = [];
      var stack = [];
      var nodes = 0;
      (function dfs(i, fic, tok) {
        if (sols.length >= MAX_SOLUTIONS || nodes++ > MAX_NODES) return;
        if (i === w.length) { sols.push(buildSolution(stack.slice())); return; }
        var opts2 = optionsAt(w, i, allowFictional);
        for (var o = 0; o < opts2.length; o++) {
          var op = opts2[o];
          var suf = dp[i + op.len];
          if (!suf) continue;
          var nf = fic + (op.el.fictional ? 1 : 0);
          var nt = tok + 1;
          if (nf + suf[0] > bestFic) continue;
          if (nt + suf[1] > bestTok + MAX_TOKENS_SLACK) continue;
          stack.push(op.el);
          dfs(i + op.len, nf, nt);
          stack.pop();
        }
      })(0, 0, 0);

      var seen = Object.create(null);
      var unique = [];
      sols.sort(function (a, b) {
        return a.fic - b.fic || a.tok - b.tok || b.firstFic - a.firstFic || a.totalZ - b.totalZ;
      });
      for (var k = 0; k < sols.length; k++) {
        if (seen[sols[k].signature]) continue;
        seen[sols[k].signature] = true;
        unique.push(sols[k]);
      }
      for (var u = 0; u < unique.length; u++) unique[u].word = original;
      return {
        ok: true, word: original, solution: unique[0], solutions: unique,
        best: unique[0], allReal: unique[0].fic === 0,
        fictionalCount: unique[0].fic, invalid: false
      };
    }

    return {
      solve: solve, diagnose: diagnose,
      termText: termText, eqText: eqText, formula: formula, sub: sub
    };
  }

  var API = { create: create };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  else global.Speller = API;
})(typeof window !== "undefined" ? window : globalThis);
