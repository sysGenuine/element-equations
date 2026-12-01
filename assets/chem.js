/* chem.js - industrial route planner for the chemistry mode.
   Given the element counts of the "product word", try to find a set of common
   raw materials that supply those elements, compute leftover atoms as
   byproducts and report the atom utilization. */
(function (global) {
  "use strict";

  var DIATOMIC = { H: 2, N: 2, O: 2, F: 2, Cl: 2, Br: 2, I: 2 };

  function create(chem, feedData) {
    var elBySym = {};
    chem.ELEMENTS.forEach(function (el) { elBySym[el.sym] = el; });
    var parse = feedData.parseFormula;

    var FEEDS = [];
    feedData.COMPOUNDS.forEach(function (c) {
      var comp = parse(c.f);
      var atoms = 0, ok = true;
      Object.keys(comp).forEach(function (s) {
        if (!elBySym[s]) ok = false;
        atoms += comp[s];
      });
      if (!ok || !atoms) { if (typeof console !== "undefined") console.warn("feedstock skipped:", c.f); return; }
      FEEDS.push({ id: "c:" + c.f, f: c.f, n: c.n, comp: comp, atoms: atoms, kind: "compound" });
    });
    chem.ELEMENTS.forEach(function (el) {
      if (el.fictional) return;
      var di = DIATOMIC[el.sym];
      var comp = {};
      comp[el.sym] = di || 1;
      FEEDS.push({
        id: "e:" + el.sym,
        f: di ? el.sym + "2" : el.sym,
        n: (el.zh || el.en) + "（单质）",
        comp: comp, atoms: di || 1, kind: "element"
      });
    });

    var byElement = {};
    FEEDS.forEach(function (fd) {
      Object.keys(fd.comp).forEach(function (sym) {
        if (!byElement[sym]) byElement[sym] = [];
        byElement[sym].push(fd);
      });
    });

    function candidatesFor(sym) {
      return (byElement[sym] || []).slice();
    }

    function comparePlans(a, b) {
      return b.utilization - a.utilization ||
        a.elementFeeds - b.elementFeeds ||
        a.reactants.length - b.reactants.length ||
        a.totalAtoms - b.totalAtoms ||
        a.text.localeCompare(b.text);
    }

    function attempt(counts, elems, productAtoms, requireCompound, maxNodes) {
      var elemsIn = {};
      elems.forEach(function (s) { elemsIn[s] = true; });
      var ranks = {};
      var fail = false;
      elems.forEach(function (sym) {
        var list = candidatesFor(sym);
        if (!list.length) { fail = true; return; }
        var scored = list.map(function (f) {
          var hits = 0, atoms = 0, waste = 0;
          Object.keys(f.comp).forEach(function (s) {
            atoms += f.comp[s];
            if (elemsIn[s]) hits += f.comp[s];
            else waste += f.comp[s];
          });
          return { f: f, rank: waste * 12 + atoms * 2 - hits * 6 + (f.kind === "element" ? 5 : 0) };
        });
        scored.sort(function (a, b) { return a.rank - b.rank; });
        ranks[sym] = scored.slice(0, 5).map(function (r) { return r.f; });
      });
      if (fail) return [];

      var plans = [];
      var nodes = 0;
      var chosen = [];
      var totals = {};

      function record() {
        var by = {}, byAtoms = 0, total = 0;
        Object.keys(totals).forEach(function (s) {
          total += totals[s];
          var extra = totals[s] - (counts[s] || 0);
          if (extra > 0) { by[s] = (by[s] || 0) + extra; byAtoms += extra; }
        });
        if (total !== productAtoms + byAtoms) return;
        var merged = {}, mergedOrder = [];
        chosen.forEach(function (c) {
          if (!merged[c.feed.id]) { merged[c.feed.id] = { feed: c.feed, count: 0 }; mergedOrder.push(c.feed.id); }
          merged[c.feed.id].count += c.count;
        });
        var baseReactants = mergedOrder.map(function (id) { return merged[id]; });
        var elementFeeds = 0, compoundFeeds = 0;
        baseReactants.forEach(function (c) {
          if (c.feed.kind === "element") elementFeeds += 1;
          else compoundFeeds += 1;
        });
        if (requireCompound && compoundFeeds === 0) return;

        /* Byproducts must be full molecules: if a diatomic gas is left with an
           odd number of atoms, double the whole equation so it becomes O2/H2... */
        var mult = 1;
        Object.keys(by).forEach(function (s) {
          if (DIATOMIC[s] && by[s] % 2 === 1) mult = 2;
        });
        var reactants = baseReactants.map(function (c) {
          return { feed: c.feed, count: c.count * mult };
        });
        var scaledBy = {}, byAtomsScaled = 0, molecules = [];
        Object.keys(by).forEach(function (s) {
          var n = by[s] * mult;
          scaledBy[s] = n;
          byAtomsScaled += n;
          if (DIATOMIC[s]) {
            molecules.push({ formula: s + "2", count: n / 2, atoms: n, sym: s });
          } else {
            molecules.push({ formula: s, count: n, atoms: n, sym: s });
          }
        });
        var sig = reactants.map(function (c) { return c.feed.id + "*" + c.count; }).sort().join("|");
        if (!sig) return;
        plans.push({
          reactants: reactants,
          byproducts: scaledBy,
          byproductsMolecules: molecules,
          productCoefficient: mult,
          byproductAtoms: byAtomsScaled,
          productAtoms: productAtoms * mult,
          totalAtoms: total * mult,
          utilization: productAtoms / total,
          elementFeeds: elementFeeds,
          compoundFeeds: compoundFeeds,
          hasCompound: compoundFeeds > 0,
          signature: sig,
          text: reactants.map(function (c) {
            return c.feed.f + (c.count > 1 ? "×" + c.count : "");
          }).join(" + ")
        });
        plans.sort(comparePlans);
        if (plans.length > 80) plans.length = 80;
      }

      function dfs(deficits) {
        if (++nodes > maxNodes) return;
        var target = null, bestLen = 1e9;
        elems.forEach(function (s) {
          if (deficits[s] > 0 && ranks[s].length < bestLen) { bestLen = ranks[s].length; target = s; }
        });
        if (!target) { record(); return; }
        var list = ranks[target];
        for (var i = 0; i < list.length; i++) {
          var f = list[i];
          var k = Math.ceil(deficits[target] / f.comp[target]);
          if (!(k > 0) || k > 8) continue;
          var nd = {};
          elems.forEach(function (s) { nd[s] = deficits[s]; });
          Object.keys(f.comp).forEach(function (s) { if (s in nd) nd[s] -= k * f.comp[s]; });
          chosen.push({ feed: f, count: k });
          Object.keys(f.comp).forEach(function (s) { totals[s] = (totals[s] || 0) + k * f.comp[s]; });
          dfs(nd);
          Object.keys(f.comp).forEach(function (s) { totals[s] -= k * f.comp[s]; if (totals[s] <= 0) delete totals[s]; });
          chosen.pop();
        }
      }

      var start = {};
      elems.forEach(function (s) { start[s] = counts[s]; });
      dfs(start);
      plans.sort(comparePlans);
      var out = [], seen = {};
      plans.forEach(function (p) {
        if (seen[p.signature]) return;
        seen[p.signature] = true;
        out.push(p);
      });
      return out;
    }

    var cache = {};
    function plan(counts) {
      var sig = Object.keys(counts).sort().map(function (k) { return k + ":" + counts[k]; }).join(",");
      if (cache[sig]) return cache[sig];
      var elems = Object.keys(counts).filter(function (s) { return counts[s] > 0; }).sort();
      var result = { ok: false, plans: [], productAtoms: 0 };
      if (!elems.length) { cache[sig] = result; return result; }
      var productAtoms = 0;
      elems.forEach(function (s) { productAtoms += counts[s]; });
      var plans = attempt(counts, elems, productAtoms, true, 16000);
      if (!plans.length) plans = attempt(counts, elems, productAtoms, false, 16000);
      result = { ok: plans.length > 0, plans: plans.slice(0, 5), productAtoms: productAtoms };
      cache[sig] = result;
      return result;
    }

    /* Turn leftover atom counts into plausible byproduct molecules. */
    function byproducts(by) {
      var e = {};
      Object.keys(by).forEach(function (k) { e[k] = by[k]; });
      var out = [];
      function take(sym, n) {
        e[sym] -= n;
        if (e[sym] <= 0) delete e[sym];
      }
      function add(formula, comp) {
        var atoms = 0;
        Object.keys(comp).forEach(function (s) { atoms += comp[s]; });
        out.push({ formula: formula, comp: comp, atoms: atoms });
      }
      while ((e.C || 0) > 0 && (e.O || 0) >= 2) { add("CO2", { C: 1, O: 2 }); take("C", 1); take("O", 2); }
      while ((e.S || 0) > 0 && (e.O || 0) >= 2) { add("SO2", { S: 1, O: 2 }); take("S", 1); take("O", 2); }
      while ((e.H || 0) >= 2 && (e.O || 0) >= 1) { add("H2O", { H: 2, O: 1 }); take("H", 2); take("O", 1); }
      ["O", "H", "N", "F", "Cl", "Br", "I"].forEach(function (sym) {
        while ((e[sym] || 0) >= 2) {
          var c = {}; c[sym] = 2;
          add(sym + "2", c);
          take(sym, 2);
        }
      });
      Object.keys(e).forEach(function (sym) {
        if (e[sym] > 0) {
          var c = {}; c[sym] = e[sym];
          add(sym + (e[sym] > 1 ? String(e[sym]) : ""), c);
          delete e[sym];
        }
      });
      return out;
    }

    return { plan: plan, byproducts: byproducts, formulaHTML: feedData.formulaHTML, FEEDS: FEEDS };
  }

  var API = { create: create, DIATOMIC: DIATOMIC };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  else global.Chemistry = API;
})(typeof window !== "undefined" ? window : globalThis);
