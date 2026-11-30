/* Node tests for the element speller (order-free + ordered detection). */
const path = require("path");
const chem = require(path.join(__dirname, "..", "assets", "elements.js"));
const Speller = require(path.join(__dirname, "..", "assets", "speller.js"));
const sp = Speller.create(chem);

let pass = 0, fail = 0;
function check(name, cond, extra) {
  if (cond) { pass++; console.log("  ok   " + name); }
  else { fail++; console.log("  FAIL " + name + (extra ? "  -> " + extra : "")); }
}
function eqOf(r) { return r.ok ? sp.eqText(r.best) : "(none)"; }
function names(r) { return r.best.groups.map(function (g) { return g.count + "*" + g.el.sym; }).join("+"); }
function multiset(word) {
  var m = {};
  for (var i = 0; i < word.length; i++) m[word[i]] = (m[word[i]] || 0) + 1;
  return JSON.stringify(Object.keys(m).sort().map(function (k) { return k + m[k]; }));
}

console.log("== ordered words ==");
let r = sp.solve("banana");
check("banana ok", r.ok);
check("banana all real", r.allReal);
check("banana equation", eqOf(r) === "Ba + 2Na \u2192 banana", eqOf(r));
check("banana ordered", r.best.ordered === true);
check("banana formula", sp.formula(r.best) === "BaNa\u2082", sp.formula(r.best));
check("banana mass", Math.abs(r.best.mass - 183.31) < 0.1, String(r.best.mass));

r = sp.solve("cat");
check("cat = C + At", eqOf(r) === "C + At \u2192 cat", eqOf(r));
check("cat ordered", r.best.ordered === true);

r = sp.solve("no");
check("no prefers single token No", eqOf(r) === "No \u2192 no", eqOf(r));
r = sp.solve("co");
check("co prefers Co", eqOf(r) === "Co \u2192 co", eqOf(r));

r = sp.solve("jazz");
check("jazz ordered", r.ok && r.best.ordered === true);
check("jazz needs fiction", r.fictionalCount === 4, String(r.fictionalCount));
check("jazz equation", eqOf(r) === "J* + A* + 2Z* \u2192 jazz", eqOf(r));

r = sp.solve("hello");
check("hello fictional 2", r.fictionalCount === 2, String(r.fictionalCount));
check("hello ordered", r.best.ordered === true);
check("hello equation", eqOf(r) === "He + 2L* + O \u2192 hello", eqOf(r));

console.log("== order-free words (letters rearranged) ==");
r = sp.solve("coffee");
check("coffee ok", r.ok);
check("coffee all real", r.allReal, "fic=" + r.fictionalCount);
check("coffee = Co + 2Fe", eqOf(r) === "Co + 2Fe \u2192 coffee", eqOf(r));
check("coffee is reordered", r.best.ordered === false);
check("coffee tokens 3", r.best.tok === 3, String(r.best.tok));
check("coffee formula", sp.formula(r.best) === "CoFe\u2082", sp.formula(r.best));
check("coffee mass", Math.abs(r.best.mass - 170.62) < 0.1, String(r.best.mass));

r = sp.solve("chemistry");
check("chemistry all real", r.allReal, "fic=" + r.fictionalCount);
check("chemistry 5 tokens", r.best.tok === 5, String(r.best.tok));
check("chemistry reordered", r.best.ordered === false);

r = sp.solve("the");
check("the all real now", r.allReal, eqOf(r));
check("the = Te + H", eqOf(r) === "Te + H \u2192 the", eqOf(r));

r = sp.solve("dog");
check("dog all real now", r.allReal, eqOf(r));
check("dog = Gd + O", eqOf(r) === "Gd + O \u2192 dog", eqOf(r));

r = sp.solve("moon");
check("moon = Mo + No", eqOf(r) === "Mo + No \u2192 moon", eqOf(r));

r = sp.solve("star");
check("star all real", r.allReal, eqOf(r));

r = sp.solve("xenon");
check("xenon ordered", r.ok && r.best.ordered === true);
check("xenon all real", r.allReal, eqOf(r));

console.log("== strict mode ==");
r = sp.solve("banana", { allowFictional: false });
check("strict banana ok", r.ok);
r = sp.solve("coffee", { allowFictional: false });
check("strict coffee ok (order-free)", r.ok && r.allReal, eqOf(r));
r = sp.solve("chemistry", { allowFictional: false });
check("strict chemistry ok", r.ok && r.allReal, eqOf(r));
r = sp.solve("hello", { allowFictional: false });
check("strict hello fails", !r.ok);
check("strict hello blames L x2", r.diagnostics.some(function (d) { return d.letter === "l" && d.count === 2; }),
  JSON.stringify(r.diagnostics));
r = sp.solve("jazz", { allowFictional: false });
check("strict jazz blames j", r.diagnostics.some(function (d) { return d.letter === "j"; }));

console.log("== invariants ==");
const words = ["banana", "coffee", "hello", "the", "dog", "xenon", "cat", "no", "co", "chemistry",
  "periodic", "table", "ozone", "moon", "star", "sushi", "pizza", "quantum", "jazz", "wizard",
  "molecule", "element", "hydrogen", "equation"];
let invOk = true, invMsg = "";
words.forEach(function (w) {
  const res = sp.solve(w);
  if (!res.ok) { invOk = false; invMsg = w + " unsolved"; return; }
  const target = multiset(w);
  res.solutions.forEach(function (s) {
    const letters = {};
    s.groups.forEach(function (g) {
      const sym = g.el.fictional ? g.el.letter : g.el.sym.toLowerCase();
      for (let c = 0; c < g.count; c++) {
        for (let k = 0; k < sym.length; k++) letters[sym[k]] = (letters[sym[k]] || 0) + 1;
      }
    });
    const got = JSON.stringify(Object.keys(letters).sort().map(function (k) { return k + letters[k]; }));
    if (got !== target) { invOk = false; invMsg = w + " -> " + got; }
    if (s.fic !== res.solutions[0].fic && s.fic < res.solutions[0].fic) { invOk = false; invMsg = w + " fic order"; }
  });
});
check("every solution matches the word letter multiset", invOk, invMsg);

let orderedConsistent = true;
words.forEach(function (w) {
  const res = sp.solve(w);
  if (!res.ok) return;
  const s = res.best;
  if (s.ordered !== sp.canTile(w, s.tokens)) { orderedConsistent = false; console.log("   mismatch", w); }
});
check("ordered flag matches canTile for best reading", orderedConsistent);

let allLetters = true;
for (let i = 0; i < 26; i++) {
  if (!sp.solve(String.fromCharCode(97 + i)).ok) allLetters = false;
}
check("all 26 single letters solvable (with fallback)", allLetters);

const realSingles = "hbcnofps kvyiwu".replace(/\s/g, "");
let singlesOk = true;
realSingles.split("").forEach(function (ch) {
  const res = sp.solve(ch);
  if (!res.ok || res.fictionalCount !== 0) singlesOk = false;
});
check("real single-letter symbols preferred", singlesOk);

let symbolOk = true;
chem.ELEMENTS.forEach(function (el) {
  if (!sp.solve(el.sym.toLowerCase()).ok) symbolOk = false;
});
check("every element symbol solves as a word", symbolOk);

const t0 = Date.now();
const longRes = sp.solve("supercalifragilisticexpialidocious");
const longMs = Date.now() - t0;
check("long word solves", longRes.ok);
check("long word fast enough (<2500ms)", longMs < 2500, longMs + "ms");

console.log("== element data ==");
check("118 elements", chem.ELEMENTS.length === 118);
check("unique symbols", new Set(chem.ELEMENTS.map(function (e) { return e.sym; })).size === 118);
check("atomic numbers 1..118", chem.ELEMENTS.every(function (e, i) { return e.z === i + 1; }));
check("all elements have mass", chem.ELEMENTS.every(function (e) { return typeof e.mass === "number" && e.mass > 0; }));
check("elements 1-103 have Chinese names", chem.ELEMENTS.slice(0, 103).every(function (e) { return e.zh.length >= 1; }));
check("12 fictional fallback letters", chem.FICTIONAL.length === 12);

console.log("\n" + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
