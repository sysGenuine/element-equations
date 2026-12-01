/* feedstocks.js - common industrial raw materials used by the chemistry mode.
   Formulas are written with ASCII digits; helpers below turn them into
   element-count objects and pretty HTML. */
(function (global) {
  "use strict";

  var COMPOUNDS = [
    ["H2O", "水"], ["H2O2", "过氧化氢"], ["NH3", "氨"], ["HNO3", "硝酸"], ["NO", "一氧化氮"],
    ["NO2", "二氧化氮"], ["N2O", "一氧化二氮"], ["N2H4", "肼"], ["CO", "一氧化碳"], ["CO2", "二氧化碳"],
    ["CH4", "甲烷"], ["C2H4", "乙烯"], ["C2H2", "乙炔"], ["C2H6", "乙烷"], ["CH3OH", "甲醇"],
    ["C2H5OH", "乙醇"], ["CH3COOH", "乙酸"], ["CO(NH2)2", "尿素"], ["C6H12O6", "葡萄糖"], ["C6H6", "苯"],
    ["FeO", "氧化亚铁"], ["MnO", "氧化锰"], ["SnO", "氧化亚锡"], ["Ag2O", "氧化银"], ["Co2O3", "氧化钴"],
    ["SO2", "二氧化硫"], ["SO3", "三氧化硫"], ["H2SO4", "硫酸"], ["H2S", "硫化氢"], ["CS2", "二硫化碳"],
    ["P2O5", "五氧化二磷"], ["H3PO4", "磷酸"], ["PCl3", "三氯化磷"], ["H3BO3", "硼酸"], ["B2O3", "硼酐"],
    ["CaO", "生石灰"], ["CaCO3", "石灰石"], ["Ca(OH)2", "熟石灰"], ["CaCl2", "氯化钙"], ["CaF2", "萤石"],
    ["CaSO4", "石膏"], ["Ca3(PO4)2", "磷酸钙"], ["CaC2", "电石"], ["NaCl", "氯化钠"], ["NaOH", "氢氧化钠"],
    ["Na2CO3", "碳酸钠"], ["NaHCO3", "碳酸氢钠"], ["Na2O", "氧化钠"], ["Na2O2", "过氧化钠"],
    ["Na2SO4", "硫酸钠"], ["Na2S", "硫化钠"], ["Na2SiO3", "硅酸钠"], ["KOH", "氢氧化钾"], ["KCl", "氯化钾"],
    ["K2CO3", "碳酸钾"], ["KNO3", "硝酸钾"], ["KClO3", "氯酸钾"], ["K2SO4", "硫酸钾"], ["KMnO4", "高锰酸钾"],
    ["K2Cr2O7", "重铬酸钾"], ["MgO", "氧化镁"], ["MgCO3", "碳酸镁"], ["MgCl2", "氯化镁"], ["MgSO4", "硫酸镁"],
    ["Al2O3", "氧化铝"], ["Al(OH)3", "氢氧化铝"], ["AlCl3", "氯化铝"], ["SiO2", "石英砂"], ["SiC", "碳化硅"],
    ["SiCl4", "四氯化硅"], ["Fe2O3", "赤铁矿"], ["Fe3O4", "磁铁矿"], ["FeS2", "黄铁矿"], ["FeCl3", "氯化铁"],
    ["FeSO4", "硫酸亚铁"], ["CuO", "氧化铜"], ["Cu2O", "氧化亚铜"], ["CuSO4", "硫酸铜"], ["CuCl2", "氯化铜"],
    ["ZnO", "氧化锌"], ["ZnS", "闪锌矿"], ["ZnSO4", "硫酸锌"], ["PbO", "氧化铅"], ["PbO2", "二氧化铅"],
    ["PbS", "方铅矿"], ["SnO2", "锡石"], ["SnCl2", "氯化亚锡"], ["NiO", "氧化镍"], ["NiSO4", "硫酸镍"],
    ["CoO", "氧化钴"], ["Co3O4", "四氧化三钴"], ["CoCl2", "氯化钴"], ["MnO2", "软锰矿"], ["MnSO4", "硫酸锰"],
    ["Cr2O3", "氧化铬"], ["CrO3", "三氧化铬"], ["TiO2", "钛白粉"], ["TiCl4", "四氯化钛"], ["V2O5", "五氧化二钒"],
    ["WO3", "三氧化钨"], ["MoO3", "三氧化钼"], ["ZrO2", "氧化锆"], ["HfO2", "氧化铪"], ["Ta2O5", "五氧化二钽"],
    ["Nb2O5", "五氧化二铌"], ["AgNO3", "硝酸银"], ["Ag2S", "硫化银"], ["HgS", "辰砂"], ["HgO", "氧化汞"],
    ["CdO", "氧化镉"], ["CdS", "硫化镉"], ["As2O3", "三氧化二砷"], ["Sb2O3", "三氧化二锑"],
    ["Bi2O3", "三氧化二铋"], ["SeO2", "二氧化硒"], ["TeO2", "二氧化碲"], ["Li2CO3", "碳酸锂"], ["BeO", "氧化铍"],
    ["RbCl", "氯化铷"], ["CsCl", "氯化铯"], ["SrCO3", "碳酸锶"], ["SrO", "氧化锶"], ["BaSO4", "重晶石"],
    ["BaCO3", "碳酸钡"], ["BaO", "氧化钡"], ["BaCl2", "氯化钡"], ["Y2O3", "氧化钇"], ["La2O3", "氧化镧"],
    ["CeO2", "二氧化铈"], ["Nd2O3", "氧化钕"], ["Sm2O3", "氧化钐"], ["Eu2O3", "氧化铕"], ["Gd2O3", "氧化钆"],
    ["Dy2O3", "氧化镝"], ["Er2O3", "氧化铒"], ["Yb2O3", "氧化镱"], ["Sc2O3", "氧化钪"], ["ThO2", "氧化钍"],
    ["UO2", "二氧化铀"], ["U3O8", "八氧化三铀"], ["PuO2", "二氧化钚"], ["NH4NO3", "硝酸铵"],
    ["(NH4)2SO4", "硫酸铵"], ["NaClO", "次氯酸钠"], ["Ca(ClO)2", "漂白粉"], ["CCl4", "四氯化碳"],
    ["CHCl3", "三氯甲烷"], ["HCN", "氢氰酸"], ["NaCN", "氰化钠"], ["KCN", "氰化钾"], ["PH3", "磷化氢"],
    ["AsH3", "砷化氢"], ["SiH4", "硅烷"], ["TiN", "氮化钛"], ["Si3N4", "氮化硅"]
  ].map(function (pair) { return { f: pair[0], n: pair[1] }; });

  /* Parse a chemical formula like "Ca(OH)2" or "CO(NH2)2" into element counts. */
  function parseFormula(formula) {
    var i = 0;
    function readNumber() {
      var start = i;
      while (i < formula.length && formula.charAt(i) >= "0" && formula.charAt(i) <= "9") i++;
      return start === i ? 1 : parseInt(formula.slice(start, i), 10);
    }
    function parseGroup() {
      var out = {};
      while (i < formula.length && formula.charAt(i) !== ")") {
        var ch = formula.charAt(i);
        if (ch === "(") {
          i++;
          var inner = parseGroup();
          if (formula.charAt(i) === ")") i++;
          var mult = readNumber();
          Object.keys(inner).forEach(function (k) { out[k] = (out[k] || 0) + inner[k] * mult; });
        } else if (ch >= "A" && ch <= "Z") {
          var sym = ch;
          i++;
          var lower = formula.charAt(i);
          if (lower >= "a" && lower <= "z") { sym += lower; i++; }
          var count = readNumber();
          out[sym] = (out[sym] || 0) + count;
        } else {
          i++;
        }
      }
      return out;
    }
    return parseGroup();
  }

  function formulaHTML(formula) {
    return String(formula).replace(/(\d+)/g, "<sub>$1</sub>");
  }

  var API = { COMPOUNDS: COMPOUNDS, parseFormula: parseFormula, formulaHTML: formulaHTML };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  else global.CHEM_FEED = API;
})(typeof window !== "undefined" ? window : globalThis);
