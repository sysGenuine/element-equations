/* Node smoke tests for the element speller. Run: node tests/speller.test.js */
const path = require("path");
const chem = require(path.join(__dirname, "..", "assets", "elements.js"));
const Speller = require(path.join(__dirname, "..", "assets", "speller.js"));
const sp = Speller.create(chem);

let pass = 0, fail = 0;
function check(name, cond, extra) {
  if (cond) { pass++; console.log("  ok   " + name); }
  else { fail++; console.log("  FAIL " + name + (extra ? "  -> " + extra : "")); }
}
function eqTextOf(r) { return r.ok ? sp.eqText(r.solution) : "(none)"; }

console.log("== basic real-element words ==");
let r = sp.solve("banana");
check("banana ok", r.ok);
check("banana all real", r.allReal);
check("banana equation", eqTextOf(r) === "Ba + 2Na \u2192 banana", eqTextOf(r));
check("banana formula", sp.formula(r.solution) === "BaNa\u2082", sp.formula(r.solution));
check("banana mass close", Math.abs(r.solution.mass - 137.33 - 2 * 22.99) < 0.2, String(r.solution.mass));

r = sp.solve("cat");
check("cat = C + At", eqTextOf(r) === "C + At \u2192 cat", eqTextOf(r));

r = sp.solve("no");
check("no prefers No", eqTextOf(r) === "No \u2192 no", eqTextOf(r));
check("no has alternative N + O", r.solutions.some(function (s) {
  return s.groups.map(function (g) { return g.el.sym; }).join("+") === "N+O";
}));

r = sp.solve("co");
check("co prefers Co", eqTextOf(r) === "Co \u2192 co", eqTextOf(r));

r = sp.solve("xenon");
check("xenon all real", r.ok && r.allReal, eqTextOf(r));

r = sp.solve("BaNa");
check("uppercase input handled", r.ok && sp.eqText(r.solution) === "Ba + Na \u2192 BaNa", eqTextOf(r));

console.log("== fictional fallback ==");
r = sp.solve("coffee");
check("coffee completes", r.ok);
check("coffee uses 1 fictional", r.fictionalCount === 1, String(r.fictionalCount));
check("coffee equation", eqTextOf(r) === "Co + F + Fe + E* \u2192 coffee", eqTextOf(r));

r = sp.solve("the");
check("the = Th + E*", eqTextOf(r) === "Th + E* \u2192 the", eqTextOf(r));

r = sp.solve("dog");
check("dog = D* + Og", eqTextOf(r) === "D* + Og \u2192 dog", eqTextOf(r));

r = sp.solve("hello");
check("hello completes", r.ok && r.fictionalCount === 2, eqTextOf(r));

r = sp.solve("jazz");
check("jazz completes with J*/A*/Z*", r.ok && r.fictionalCount >= 2, eqTextOf(r));

console.log("== strict mode ==");
r = sp.solve("banana", { allowFictional: false });
check("strict banana ok", r.ok && r.allReal);
r = sp.solve("coffee", { allowFictional: false });
check("strict coffee fails", !r.ok);
check("strict coffee diagnoses e", r.diagnostics.some(function (d) { return d.letter === "e"; }),
  JSON.stringify(r.diagnostics));
r = sp.solve("jazz", { allowFictional: false });
check("strict jazz fails on j", r.diagnostics.some(function (d) { return d.letter === "j"; }));

console.log("== invariants ==");
const words = ["banana", "coffee", "hello", "the", "dog", "xenon", "cat", "no", "co", "chemistry",
  "periodic", "table", "ozone", "moon", "star", "sushi", "pizza", "quantum", "jazz", "wizard"];
let invOk = true, invMsg = "";
words.forEach(function (w) {
  const res = sp.solve(w);
  if (!res.ok) { invOk = false; invMsg = w + " unsolved"; return; }
  res.solutions.forEach(function (s) {
    const joined = s.groups.map(function (g) {
      return g.el.fictional ? g.el.letter.repeat(g.count) : g.el.sym.toLowerCase().repeat(g.count);
    }).join("");
    if (joined !== w) { invOk = false; invMsg = w + " -> " + joined; }
    if (s.fic !== res.fictionalCount) { invOk = false; invMsg = w + " fic mismatch"; }
  });
});
check("every solution reconstructs its word", invOk, invMsg);

let allLetters = true;
for (let i = 0; i < 26; i++) {
  const ch = String.fromCharCode(97 + i);
  if (!sp.solve(ch).ok) { allLetters = false; console.log("   unsolved letter", ch); }
}
check("all 26 single letters solvable (with fallback)", allLetters);

const realSingles = "hbcnofps kvyiwu".replace(/\s/g, "");
let singlesOk = true;
realSingles.split("").forEach(function (ch) {
  const res = sp.solve(ch);
  if (!res.ok || res.fictionalCount !== 0) { singlesOk = false; console.log("  bad single", ch); }
});
check("real single-letter symbols are preferred", singlesOk);

let symbolOk = true;
chem.ELEMENTS.forEach(function (el) {
  const res = sp.solve(el.sym.toLowerCase());
  if (!res.ok) { symbolOk = false; console.log("  unsolved element symbol", el.sym); }
});
check("every element symbol solves as a word", symbolOk);

console.log("== element data ==");
check("118 elements", chem.ELEMENTS.length === 118);
check("unique symbols", new Set(chem.ELEMENTS.map(function (e) { return e.sym; })).size === 118);
check("atomic numbers 1..118", chem.ELEMENTS.every(function (e, i) { return e.z === i + 1; }));
check("all elements have mass", chem.ELEMENTS.every(function (e) { return typeof e.mass === "number" && e.mass > 0; }));
check("elements 1-103 have Chinese names", chem.ELEMENTS.slice(0, 103).every(function (e) { return e.zh.length >= 1; }));
check("12 fictional fallback letters", chem.FICTIONAL.length === 12);

console.log("\n" + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
