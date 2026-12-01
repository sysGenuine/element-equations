/* Node tests for the industrial route planner. */
const path = require("path");
const chem = require(path.join(__dirname, "..", "assets", "elements.js"));
const feed = require(path.join(__dirname, "..", "assets", "feedstocks.js"));
const Chemistry = require(path.join(__dirname, "..", "assets", "chem.js"));
const Speller = require(path.join(__dirname, "..", "assets", "speller.js"));

const sp = Speller.create(chem);
const planner = Chemistry.create(chem, feed);
let pass = 0, fail = 0;
function check(name, cond, extra) {
  if (cond) { pass++; console.log("  ok   " + name); }
  else { fail++; console.log("  FAIL " + name + (extra ? "  -> " + extra : "")); }
}
function countsOfSolution(sol) {
  const counts = {};
  sol.groups.forEach((g) => { counts[g.el.sym] = (counts[g.el.sym] || 0) + g.count; });
  return counts;
}
function planFor(word) {
  const sol = sp.solve(word, { allowFictional: false });
  if (!sol.ok) return null;
  return planner.plan(countsOfSolution(sol.best));
}

check("feedstock data loaded", planner.FEEDS.length > 100, String(planner.FEEDS.length));
check("formula parser handles parentheses", (() => {
  const c = feed.parseFormula("Ca(OH)2");
  return c.Ca === 1 && c.O === 2 && c.H === 2;
})());
check("formula parser handles CO(NH2)2", (() => {
  const c = feed.parseFormula("CO(NH2)2");
  return c.C === 1 && c.O === 1 && c.N === 2 && c.H === 4;
})());
check("formulaHTML subscripts", feed.formulaHTML("Fe2O3").includes("<sub>2</sub>"));

const words = ["banana", "coffee", "chemistry", "the", "dog", "moon", "star", "table", "periodic", "xenon", "cocoa"];
let allOk = true, balanceOk = true, utilOk = true, monotoneOk = true, compoundPreferred = true;
words.forEach((w) => {
  const res = planFor(w);
  if (!res || !res.ok) { allOk = false; console.log("   no plan for", w); return; }
  res.plans.forEach((p, idx) => {
    if (idx > 0 && p.utilization > res.plans[0].utilization + 1e-9) monotoneOk = false;
    if (Math.abs(p.utilization - p.productAtoms / p.totalAtoms) > 1e-9) utilOk = false;
    if (p.utilization > 1 + 1e-9) utilOk = false;
    const fed = {};
    p.reactants.forEach((r) => Object.keys(r.feed.comp).forEach((s) => { fed[s] = (fed[s] || 0) + r.feed.comp[s] * r.count; }));
    let fedAtoms = 0;
    Object.keys(fed).forEach((s) => { fedAtoms += fed[s]; });
    if (fedAtoms !== p.totalAtoms) balanceOk = false;
    // byproducts must be molecules, never a bare diatomic atom
    const diatomic = { H: 1, N: 1, O: 1, F: 1, Cl: 1, Br: 1, I: 1 };
    p.byproductsMolecules.forEach((m) => {
      if (diatomic[m.formula] && m.formula.length === 1) balanceOk = false;
      if (diatomic[m.formula]) balanceOk = false;
    });
    // atom balance with coefficients: fed = productCoeff * product unit + byproducts
    if (fedAtoms !== p.productAtoms + p.byproductAtoms) balanceOk = false;
    // every product element must be supplied
    Object.keys(countsOfSolution(sp.solve(w, { allowFictional: false }).best)).forEach((s) => { if (!fed[s]) balanceOk = false; });
  });
  const best = res.plans[0];
  if (!best.hasCompound) compoundPreferred = false;
});
check("industrial plans exist for sample words", allOk);
check("atom balance holds in every plan", balanceOk);
check("atom utilization is consistent and <= 100%", utilOk);
check("plans are sorted by utilization", monotoneOk);
check("compound raw materials preferred when possible", compoundPreferred);

const coffee = planFor("coffee");
check("coffee plan uses at least one compound", coffee.ok && coffee.plans[0].hasCompound,
  coffee.ok ? coffee.plans[0].text : "no plan");
check("coffee atom utilization is decent (>= 60%)", coffee.ok && coffee.plans[0].utilization >= 0.6,
  coffee.ok ? (coffee.plans[0].utilization * 100).toFixed(1) + "%" : "no plan");
check("coffee plan has byproducts or 100% utilization",
  coffee.ok && (coffee.plans[0].byproductAtoms > 0 || coffee.plans[0].utilization === 1));
check("coffee byproducts are molecules (O2, not O)", coffee.ok && coffee.plans[0].byproductsMolecules.every((m) => m.formula !== "O"), 
  coffee.ok ? JSON.stringify(coffee.plans[0].byproductsMolecules) : "no plan");
check("coffee equation is integer-balanced", coffee.ok && (() => {
  const p = coffee.plans[0];
  const fed = {};
  p.reactants.forEach((r) => Object.keys(r.feed.comp).forEach((s) => { fed[s] = (fed[s] || 0) + r.feed.comp[s] * r.count; }));
  let fedAtoms = 0;
  Object.keys(fed).forEach((s) => { fedAtoms += fed[s]; });
  let bpAtoms = 0;
  p.byproductsMolecules.forEach((m) => { bpAtoms += m.atoms; });
  return fedAtoms === p.productAtoms + bpAtoms && bpAtoms === p.byproductAtoms;
})());

const xenon = planFor("xenon");
check("xenon needs elemental feed for Xe/No", xenon.ok && xenon.plans[0].reactants.some((r) => r.feed.kind === "element"),
  xenon.ok ? xenon.plans[0].text : "no plan");

console.log("\n" + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
