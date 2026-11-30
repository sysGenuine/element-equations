/* speller.js - turn words into element-symbol equations.
   Two readings are supported:
   - "ordered": element symbols concatenate exactly to the word (Ba + 2Na -> banana)
   - "unordered" (default): only the letter multiset has to match, so the symbols
     may be rearranged (Co + 2Fe -> coffee, since CoFeFe rearranged is coffee).
   The unordered solver is an exact DP over letter counts with token-count and
   fictional-element costs, plus a bounded enumeration of alternative readings. */
(function (global) {
  "use strict";

  var MAX_SOLUTIONS = 2500;
  var MAX_NODES = 100000;
  var TOKEN_SLACK = 3;
  var MAX_STATES = 120000;

  function create(chem) {
    var A = "a".charCodeAt(0);
    var IDX = {};
    for (var li = 0; li < 26; li++) IDX[String.fromCharCode(A + li)] = li;

    var singleEl = {};        // letter index -> real 1-letter element
    var fictEl = {};          // letter index -> fictional element
    var pairByLetter = {};    // letter index -> [{ j, els: [element...] }]

    chem.ELEMENTS.forEach(function (el) {
      var s = el.sym.toLowerCase();
      if (s.length === 1) {
        singleEl[IDX[s]] = el;
      } else {
        var i = IDX[s.charAt(0)];
        var j = IDX[s.charAt(1)];
        var lo = Math.min(i, j);
        var hi = Math.max(i, j);
        if (!pairByLetter[lo]) pairByLetter[lo] = [];
        var list = pairByLetter[lo];
        var rec = null;
        for (var k = 0; k < list.length; k++) if (list[k].j === hi) { rec = list[k]; break; }
        if (!rec) { rec = { j: hi, els: [] }; list.push(rec); }
        rec.els.push(el);
      }
    });
    Object.keys(pairByLetter).forEach(function (k) {
      var list = pairByLetter[k];
      list.forEach(function (rec) {
        rec.els.sort(function (a, b) { return (a.z || 0) - (b.z || 0); });
      });
      list.sort(function (a, b) { return a.j - b.j; });
    });
    chem.FICTIONAL.forEach(function (f) { fictEl[IDX[f.letter]] = f; });

    function countsOf(word) {
      var c = new Array(26);
      for (var i = 0; i < 26; i++) c[i] = 0;
      for (var p = 0; p < word.length; p++) c[IDX[word.charAt(p)]]++;
      return c;
    }

    function better(a, b) {
      if (!b) return true;
      return a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]);
    }

    /* Best [fictionalCount, tokenCount] for the remaining letter multiset. */
    function makeBest(allowFictional, maxStates) {
      var memo = new Map();
      var overflow = false;
      var stateCap = maxStates || MAX_STATES;
      function best(c) {
        var key = c.join(",");
        var hit = memo.get(key);
        if (hit !== undefined) return hit;
        if (memo.size > stateCap) { overflow = true; return null; }
        var i = -1;
        for (var k = 0; k < 26; k++) if (c[k]) { i = k; break; }
        if (i === -1) { memo.set(key, [0, 0]); return [0, 0]; }
        var result = null;
        var partners = pairByLetter[i] || [];
        for (var p = 0; p < partners.length; p++) {
          var rec = partners[p];
          if (!c[rec.j]) continue;
          c[i]--; c[rec.j]--;
          var rest = best(c);
          c[i]++; c[rec.j]++;
          if (!rest) continue;
          var cand = [rest[0], 1 + rest[1]];
          if (better(cand, result)) result = cand;
        }
        if (singleEl[i] || allowFictional) {
          c[i]--;
          var rest2 = best(c);
          c[i]++;
          if (rest2) {
            var cand2 = [(singleEl[i] ? 0 : 1) + rest2[0], 1 + rest2[1]];
            if (better(cand2, result)) result = cand2;
          }
        }
        memo.set(key, result);
        return result;
      }
      return { best: best, overflowed: function () { return overflow; } };
    }

    function buildGroups(tokens, w) {
      var bySym = new Map();
      tokens.forEach(function (el) {
        var rec = bySym.get(el.sym);
        if (!rec) { rec = { el: el, count: 0 }; bySym.set(el.sym, rec); }
        rec.count++;
      });
      var groups = [];
      bySym.forEach(function (rec) { groups.push(rec); });
      groups.forEach(function (g) {
        var s = g.el.fictional ? g.el.letter : g.el.sym.toLowerCase();
        g.letters = s.split("");
        g.first = w.length;
        for (var p = 0; p < g.letters.length; p++) {
          var pos = w.indexOf(g.letters[p]);
          if (pos >= 0 && pos < g.first) g.first = pos;
        }
      });
      groups.sort(function (a, b) {
        return a.first - b.first ||
          (a.el.z || 0) - (b.el.z || 0) ||
          String(a.el.sym).localeCompare(String(b.el.sym));
      });
      return groups;
    }

    function signatureOf(groups) {
      return groups.map(function (g) { return g.count + "|" + g.el.sym; }).sort().join(",");
    }

    /* Can the token multiset be laid out to spell the word in order? */
    function canTile(word, tokens) {
      var bySym = {};
      var order = [];
      tokens.forEach(function (el) {
        var s = el.fictional ? el.letter : el.sym.toLowerCase();
        if (!(s in bySym)) { bySym[s] = 0; order.push(s); }
        bySym[s]++;
      });
      order.sort(function (a, b) { return b.length - a.length || a.localeCompare(b); });
      var seen = new Set();
      var nodes = 0;
      function dfs(pos) {
        if (pos === word.length) return true;
        if (++nodes > 20000) return false;
        var key = pos + "|" + order.map(function (s) { return bySym[s]; }).join(",");
        if (seen.has(key)) return false;
        for (var k = 0; k < order.length; k++) {
          var s = order[k];
          if (!bySym[s]) continue;
          if (word.substr(pos, s.length) !== s) continue;
          bySym[s]--;
          if (dfs(pos + s.length)) { bySym[s]++; return true; }
          bySym[s]++;
        }
        seen.add(key);
        return false;
      }
      return dfs(0);
    }

    function arrangeTokens(word, tokens) {
      var bySym = {};
      var order = [];
      tokens.forEach(function (el) {
        var s = el.fictional ? el.letter : el.sym.toLowerCase();
        if (!(s in bySym)) { bySym[s] = { count: 0, el: el }; order.push(s); }
        bySym[s].count++;
      });
      order.sort(function (a, b) { return b.length - a.length || a.localeCompare(b); });
      var seq = [];
      var seen = new Set();
      var nodes = 0;
      function dfs(pos) {
        if (pos === word.length) return true;
        if (++nodes > 20000) return false;
        var key = pos + "|" + order.map(function (s) { return bySym[s].count; }).join(",");
        if (seen.has(key)) return false;
        for (var k = 0; k < order.length; k++) {
          var s = order[k];
          if (!bySym[s].count) continue;
          if (word.substr(pos, s.length) !== s) continue;
          bySym[s].count--;
          seq.push(bySym[s].el);
          if (dfs(pos + s.length)) return true;
          seq.pop();
          bySym[s].count++;
        }
        seen.add(key);
        return false;
      }
      return dfs(0) ? seq : null;
    }

    function groupsFromSequence(seq) {
      var groups = [];
      seq.forEach(function (el) {
        var last = groups[groups.length - 1];
        if (last && last.el.sym === el.sym) last.count++;
        else groups.push({ el: el, count: 1 });
      });
      return groups;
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

    function reasonFor(letter) {
      var up = letter.toUpperCase();
      if (letter === "j" || letter === "q") return "字母 " + up + " 从未出现在任何真实元素符号中";
      if (letter === "x") return "字母 X 只出现在 Xe（氙）里，这里无法与其他字母配成真实元素符号";
      return "字母 " + up + " 没有单字母元素符号，且在这个词里无法与其他字母配成真实元素符号";
    }

    function finalize(rawSols, w) {
      var seen = Object.create(null);
      var mapped = [];
      rawSols.forEach(function (s) {
        var groups = buildGroups(s.tokens, w);
        var sig = signatureOf(groups);
        if (seen[sig]) return;
        seen[sig] = true;
        var fic = 0, mass = 0, totalZ = 0;
        groups.forEach(function (g) {
          if (g.el.fictional) fic += g.count;
          else if (typeof g.el.mass === "number") mass += g.el.mass * g.count;
          totalZ += (g.el.z || 0) * g.count;
        });
        mapped.push({
          tokens: s.tokens, groups: groups, fic: fic, tok: s.tokens.length,
          mass: mass, totalZ: totalZ, signature: sig, ordered: false,
        });
      });
      mapped.sort(function (a, b) {
        return a.fic - b.fic || a.tok - b.tok || a.totalZ - b.totalZ;
      });
      var probe = Math.min(mapped.length, w.length > 20 ? 12 : 60);
      for (var t = 0; t < probe; t++) {
        var s = mapped[t];
        s.ordered = canTile(w, s.tokens);
        if (s.ordered) {
          var seq = arrangeTokens(w, s.tokens);
          if (seq) { s.tokens = seq; s.groups = groupsFromSequence(seq); }
        }
      }
      mapped.sort(function (a, b) {
        return a.fic - b.fic || a.tok - b.tok ||
          (a.ordered === b.ordered ? 0 : (a.ordered ? -1 : 1)) ||
          a.totalZ - b.totalZ;
      });
      return mapped;
    }

    function greedySolve(w, allowFictional) {
      var c = countsOf(w);
      var tokens = [];
      for (var i = 0; i < 26; i++) {
        while (c[i] > 0) {
          var partners = pairByLetter[i] || [];
          var paired = false;
          for (var p = 0; p < partners.length; p++) {
            var rec = partners[p];
            if (c[rec.j] > 0) {
              c[i]--; c[rec.j]--; tokens.push(rec.els[0]); paired = true; break;
            }
          }
          if (paired) continue;
          if (singleEl[i]) { c[i]--; tokens.push(singleEl[i]); continue; }
          if (!allowFictional) return null;
          c[i]--; tokens.push(fictEl[i]);
        }
      }
      return tokens;
    }

    function solve(word, opts) {
      opts = opts || {};
      var allowFictional = opts.allowFictional !== false;
      var original = String(word == null ? "" : word);
      var w = original.toLowerCase();
      if (!/^[a-z]+$/.test(w)) {
        return { ok: false, word: original, invalid: true, diagnostics: [] };
      }
      var longWord = w.length > 20;
      var counts = countsOf(w);
      var engine = makeBest(allowFictional, longWord ? 70000 : MAX_STATES);
      var root = engine.best(counts);
      if (!root) {
        if (!allowFictional) {
          var softSolve = solve(original, { allowFictional: true });
          var diag = [];
          if (softSolve.ok) {
            softSolve.best.groups.forEach(function (g) {
              if (!g.el.fictional) return;
              diag.push({ letter: g.el.letter, count: g.count, reason: reasonFor(g.el.letter) });
            });
          }
          if (!diag.length) {
            diag.push({ letter: "", count: 0, reason: "这串字母无法用真实元素符号配平" });
          }
          return { ok: false, word: original, invalid: false, diagnostics: diag, soft: softSolve };
        }
        return { ok: false, word: original, invalid: false, diagnostics: [] };
      }
      var bestFic = root[0];
      var bestTok = root[1];
      var rawSols = [];
      var nodes = 0;
      var stack = [];
      var solCap = longWord ? 220 : MAX_SOLUTIONS;
      var nodeCap = longWord ? 16000 : MAX_NODES;
      function dfs(c, fic, tok) {
        if (rawSols.length >= solCap || ++nodes > nodeCap) return;
        var rest = engine.best(c);
        if (!rest) return;
        if (fic + rest[0] > bestFic) return;
        if (tok + rest[1] > bestTok + TOKEN_SLACK) return;
        var i = -1;
        for (var k = 0; k < 26; k++) if (c[k]) { i = k; break; }
        if (i === -1) {
          rawSols.push({ tokens: stack.slice(), fic: fic, tok: tok });
          return;
        }
        var partners = pairByLetter[i] || [];
        for (var p = 0; p < partners.length; p++) {
          var rec = partners[p];
          if (!c[rec.j]) continue;
          for (var e = 0; e < rec.els.length; e++) {
            c[i]--; c[rec.j]--; stack.push(rec.els[e]);
            dfs(c, fic, tok + 1);
            stack.pop(); c[i]++; c[rec.j]++;
          }
        }
        if (singleEl[i] || allowFictional) {
          var el = singleEl[i] || fictEl[i];
          c[i]--; stack.push(el);
          dfs(c, fic + (singleEl[i] ? 0 : 1), tok + 1);
          stack.pop(); c[i]++;
        }
      }
      dfs(counts, 0, 0);

      var mapped = finalize(rawSols, w);
      if (!mapped.length) {
        var tokens = greedySolve(w, allowFictional);
        if (!tokens) return { ok: false, word: original, invalid: false, diagnostics: [] };
        mapped = finalize([{ tokens: tokens, fic: 999, tok: tokens.length }], w);
      }
      mapped.forEach(function (s) { s.word = original; });
      var best = mapped[0];
      return {
        ok: true, word: original, solution: best, best: best,
        solutions: mapped.slice(0, 8), allReal: best.fic === 0,
        fictionalCount: best.fic, approximate: engine.overflowed(), invalid: false,
      };
    }

    /* ordered-only readings: used for "顺序读法" hints when needed */
    function solveOrdered(word, opts) {
      var res = solve(word, opts);
      if (!res.ok) return res;
      res.solutions = res.solutions.filter(function (s) { return s.ordered; });
      if (!res.solutions.length) return { ok: false, word: res.word, invalid: false, diagnostics: [] };
      res.best = res.solution = res.solutions[0];
      return res;
    }

    return {
      solve: solve, solveOrdered: solveOrdered,
      termText: termText, eqText: eqText, formula: formula, sub: sub, canTile: canTile,
    };
  }

  var API = { create: create };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  else global.Speller = API;
})(typeof window !== "undefined" ? window : globalThis);
