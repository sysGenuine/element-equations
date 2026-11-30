/* elements.js - periodic table data for the Element Equation Lab.
   Symbols / English names / atomic numbers from PubChem periodic table data;
   Chinese names and category labels added for this project. */
(function (global) {
  "use strict";

  var ELEMENTS = [
  {z:1, sym:"H", en:"Hydrogen", zh:"氢", mass:1.008, cat:"nonmetal"},
  {z:2, sym:"He", en:"Helium", zh:"氦", mass:4.003, cat:"noble"},
  {z:3, sym:"Li", en:"Lithium", zh:"锂", mass:6.94, cat:"alkali"},
  {z:4, sym:"Be", en:"Beryllium", zh:"铍", mass:9.012, cat:"alkaline"},
  {z:5, sym:"B", en:"Boron", zh:"硼", mass:10.81, cat:"metalloid"},
  {z:6, sym:"C", en:"Carbon", zh:"碳", mass:12.011, cat:"nonmetal"},
  {z:7, sym:"N", en:"Nitrogen", zh:"氮", mass:14.007, cat:"nonmetal"},
  {z:8, sym:"O", en:"Oxygen", zh:"氧", mass:15.999, cat:"nonmetal"},
  {z:9, sym:"F", en:"Fluorine", zh:"氟", mass:18.998, cat:"halogen"},
  {z:10, sym:"Ne", en:"Neon", zh:"氖", mass:20.18, cat:"noble"},
  {z:11, sym:"Na", en:"Sodium", zh:"钠", mass:22.99, cat:"alkali"},
  {z:12, sym:"Mg", en:"Magnesium", zh:"镁", mass:24.305, cat:"alkaline"},
  {z:13, sym:"Al", en:"Aluminum", zh:"铝", mass:26.982, cat:"post"},
  {z:14, sym:"Si", en:"Silicon", zh:"硅", mass:28.085, cat:"metalloid"},
  {z:15, sym:"P", en:"Phosphorus", zh:"磷", mass:30.974, cat:"nonmetal"},
  {z:16, sym:"S", en:"Sulfur", zh:"硫", mass:32.07, cat:"nonmetal"},
  {z:17, sym:"Cl", en:"Chlorine", zh:"氯", mass:35.45, cat:"halogen"},
  {z:18, sym:"Ar", en:"Argon", zh:"氩", mass:39.9, cat:"noble"},
  {z:19, sym:"K", en:"Potassium", zh:"钾", mass:39.098, cat:"alkali"},
  {z:20, sym:"Ca", en:"Calcium", zh:"钙", mass:40.08, cat:"alkaline"},
  {z:21, sym:"Sc", en:"Scandium", zh:"钪", mass:44.956, cat:"transition"},
  {z:22, sym:"Ti", en:"Titanium", zh:"钛", mass:47.867, cat:"transition"},
  {z:23, sym:"V", en:"Vanadium", zh:"钒", mass:50.941, cat:"transition"},
  {z:24, sym:"Cr", en:"Chromium", zh:"铬", mass:51.996, cat:"transition"},
  {z:25, sym:"Mn", en:"Manganese", zh:"锰", mass:54.938, cat:"transition"},
  {z:26, sym:"Fe", en:"Iron", zh:"铁", mass:55.84, cat:"transition"},
  {z:27, sym:"Co", en:"Cobalt", zh:"钴", mass:58.933, cat:"transition"},
  {z:28, sym:"Ni", en:"Nickel", zh:"镍", mass:58.693, cat:"transition"},
  {z:29, sym:"Cu", en:"Copper", zh:"铜", mass:63.55, cat:"transition"},
  {z:30, sym:"Zn", en:"Zinc", zh:"锌", mass:65.4, cat:"transition"},
  {z:31, sym:"Ga", en:"Gallium", zh:"镓", mass:69.723, cat:"post"},
  {z:32, sym:"Ge", en:"Germanium", zh:"锗", mass:72.63, cat:"metalloid"},
  {z:33, sym:"As", en:"Arsenic", zh:"砷", mass:74.922, cat:"metalloid"},
  {z:34, sym:"Se", en:"Selenium", zh:"硒", mass:78.97, cat:"nonmetal"},
  {z:35, sym:"Br", en:"Bromine", zh:"溴", mass:79.9, cat:"halogen"},
  {z:36, sym:"Kr", en:"Krypton", zh:"氪", mass:83.8, cat:"noble"},
  {z:37, sym:"Rb", en:"Rubidium", zh:"铷", mass:85.468, cat:"alkali"},
  {z:38, sym:"Sr", en:"Strontium", zh:"锶", mass:87.62, cat:"alkaline"},
  {z:39, sym:"Y", en:"Yttrium", zh:"钇", mass:88.906, cat:"transition"},
  {z:40, sym:"Zr", en:"Zirconium", zh:"锆", mass:91.22, cat:"transition"},
  {z:41, sym:"Nb", en:"Niobium", zh:"铌", mass:92.906, cat:"transition"},
  {z:42, sym:"Mo", en:"Molybdenum", zh:"钼", mass:95.95, cat:"transition"},
  {z:43, sym:"Tc", en:"Technetium", zh:"锝", mass:96.906, cat:"transition"},
  {z:44, sym:"Ru", en:"Ruthenium", zh:"钌", mass:101.1, cat:"transition"},
  {z:45, sym:"Rh", en:"Rhodium", zh:"铑", mass:102.906, cat:"transition"},
  {z:46, sym:"Pd", en:"Palladium", zh:"钯", mass:106.42, cat:"transition"},
  {z:47, sym:"Ag", en:"Silver", zh:"银", mass:107.868, cat:"transition"},
  {z:48, sym:"Cd", en:"Cadmium", zh:"镉", mass:112.41, cat:"transition"},
  {z:49, sym:"In", en:"Indium", zh:"铟", mass:114.818, cat:"post"},
  {z:50, sym:"Sn", en:"Tin", zh:"锡", mass:118.71, cat:"post"},
  {z:51, sym:"Sb", en:"Antimony", zh:"锑", mass:121.76, cat:"metalloid"},
  {z:52, sym:"Te", en:"Tellurium", zh:"碲", mass:127.6, cat:"metalloid"},
  {z:53, sym:"I", en:"Iodine", zh:"碘", mass:126.904, cat:"halogen"},
  {z:54, sym:"Xe", en:"Xenon", zh:"氙", mass:131.29, cat:"noble"},
  {z:55, sym:"Cs", en:"Cesium", zh:"铯", mass:132.905, cat:"alkali"},
  {z:56, sym:"Ba", en:"Barium", zh:"钡", mass:137.33, cat:"alkaline"},
  {z:57, sym:"La", en:"Lanthanum", zh:"镧", mass:138.905, cat:"lanthanide"},
  {z:58, sym:"Ce", en:"Cerium", zh:"铈", mass:140.116, cat:"lanthanide"},
  {z:59, sym:"Pr", en:"Praseodymium", zh:"镨", mass:140.908, cat:"lanthanide"},
  {z:60, sym:"Nd", en:"Neodymium", zh:"钕", mass:144.24, cat:"lanthanide"},
  {z:61, sym:"Pm", en:"Promethium", zh:"钷", mass:144.913, cat:"lanthanide"},
  {z:62, sym:"Sm", en:"Samarium", zh:"钐", mass:150.4, cat:"lanthanide"},
  {z:63, sym:"Eu", en:"Europium", zh:"铕", mass:151.964, cat:"lanthanide"},
  {z:64, sym:"Gd", en:"Gadolinium", zh:"钆", mass:157.25, cat:"lanthanide"},
  {z:65, sym:"Tb", en:"Terbium", zh:"铽", mass:158.925, cat:"lanthanide"},
  {z:66, sym:"Dy", en:"Dysprosium", zh:"镝", mass:162.5, cat:"lanthanide"},
  {z:67, sym:"Ho", en:"Holmium", zh:"钬", mass:164.93, cat:"lanthanide"},
  {z:68, sym:"Er", en:"Erbium", zh:"铒", mass:167.26, cat:"lanthanide"},
  {z:69, sym:"Tm", en:"Thulium", zh:"铥", mass:168.934, cat:"lanthanide"},
  {z:70, sym:"Yb", en:"Ytterbium", zh:"镱", mass:173.05, cat:"lanthanide"},
  {z:71, sym:"Lu", en:"Lutetium", zh:"镥", mass:174.967, cat:"lanthanide"},
  {z:72, sym:"Hf", en:"Hafnium", zh:"铪", mass:178.49, cat:"transition"},
  {z:73, sym:"Ta", en:"Tantalum", zh:"钽", mass:180.948, cat:"transition"},
  {z:74, sym:"W", en:"Tungsten", zh:"钨", mass:183.84, cat:"transition"},
  {z:75, sym:"Re", en:"Rhenium", zh:"铼", mass:186.207, cat:"transition"},
  {z:76, sym:"Os", en:"Osmium", zh:"锇", mass:190.2, cat:"transition"},
  {z:77, sym:"Ir", en:"Iridium", zh:"铱", mass:192.22, cat:"transition"},
  {z:78, sym:"Pt", en:"Platinum", zh:"铂", mass:195.08, cat:"transition"},
  {z:79, sym:"Au", en:"Gold", zh:"金", mass:196.967, cat:"transition"},
  {z:80, sym:"Hg", en:"Mercury", zh:"汞", mass:200.59, cat:"transition"},
  {z:81, sym:"Tl", en:"Thallium", zh:"铊", mass:204.383, cat:"post"},
  {z:82, sym:"Pb", en:"Lead", zh:"铅", mass:207, cat:"post"},
  {z:83, sym:"Bi", en:"Bismuth", zh:"铋", mass:208.98, cat:"post"},
  {z:84, sym:"Po", en:"Polonium", zh:"钋", mass:208.982, cat:"metalloid"},
  {z:85, sym:"At", en:"Astatine", zh:"砹", mass:209.987, cat:"halogen"},
  {z:86, sym:"Rn", en:"Radon", zh:"氡", mass:222.018, cat:"noble"},
  {z:87, sym:"Fr", en:"Francium", zh:"钫", mass:223.02, cat:"alkali"},
  {z:88, sym:"Ra", en:"Radium", zh:"镭", mass:226.025, cat:"alkaline"},
  {z:89, sym:"Ac", en:"Actinium", zh:"锕", mass:227.028, cat:"actinide"},
  {z:90, sym:"Th", en:"Thorium", zh:"钍", mass:232.038, cat:"actinide"},
  {z:91, sym:"Pa", en:"Protactinium", zh:"镤", mass:231.036, cat:"actinide"},
  {z:92, sym:"U", en:"Uranium", zh:"铀", mass:238.029, cat:"actinide"},
  {z:93, sym:"Np", en:"Neptunium", zh:"镎", mass:237.048, cat:"actinide"},
  {z:94, sym:"Pu", en:"Plutonium", zh:"钚", mass:244.064, cat:"actinide"},
  {z:95, sym:"Am", en:"Americium", zh:"镅", mass:243.061, cat:"actinide"},
  {z:96, sym:"Cm", en:"Curium", zh:"锔", mass:247.07, cat:"actinide"},
  {z:97, sym:"Bk", en:"Berkelium", zh:"锫", mass:247.07, cat:"actinide"},
  {z:98, sym:"Cf", en:"Californium", zh:"锎", mass:251.08, cat:"actinide"},
  {z:99, sym:"Es", en:"Einsteinium", zh:"锿", mass:252.083, cat:"actinide"},
  {z:100, sym:"Fm", en:"Fermium", zh:"镄", mass:257.095, cat:"actinide"},
  {z:101, sym:"Md", en:"Mendelevium", zh:"钔", mass:258.098, cat:"actinide"},
  {z:102, sym:"No", en:"Nobelium", zh:"锘", mass:259.101, cat:"actinide"},
  {z:103, sym:"Lr", en:"Lawrencium", zh:"铹", mass:266.12, cat:"actinide"},
  {z:104, sym:"Rf", en:"Rutherfordium", zh:"", mass:267.122, cat:"transition"},
  {z:105, sym:"Db", en:"Dubnium", zh:"", mass:268.126, cat:"transition"},
  {z:106, sym:"Sg", en:"Seaborgium", zh:"", mass:269.128, cat:"transition"},
  {z:107, sym:"Bh", en:"Bohrium", zh:"", mass:270.133, cat:"transition"},
  {z:108, sym:"Hs", en:"Hassium", zh:"", mass:269.134, cat:"transition"},
  {z:109, sym:"Mt", en:"Meitnerium", zh:"", mass:277.154, cat:"transition"},
  {z:110, sym:"Ds", en:"Darmstadtium", zh:"", mass:282.166, cat:"transition"},
  {z:111, sym:"Rg", en:"Roentgenium", zh:"", mass:282.169, cat:"transition"},
  {z:112, sym:"Cn", en:"Copernicium", zh:"", mass:286.179, cat:"transition"},
  {z:113, sym:"Nh", en:"Nihonium", zh:"", mass:286.182, cat:"post"},
  {z:114, sym:"Fl", en:"Flerovium", zh:"", mass:290.192, cat:"post"},
  {z:115, sym:"Mc", en:"Moscovium", zh:"", mass:290.196, cat:"post"},
  {z:116, sym:"Lv", en:"Livermorium", zh:"", mass:293.205, cat:"post"},
  {z:117, sym:"Ts", en:"Tennessine", zh:"", mass:294.211, cat:"halogen"},
  {z:118, sym:"Og", en:"Oganesson", zh:"", mass:295.216, cat:"noble"},
  ];

  /* Hypothetical single-letter elements used ONLY to fill letters that no real
     element symbol can provide (a, d, e, g, j, l, m, q, r, t, x, z). They are
     clearly marked as fictional in the UI. */
  var FICTIONAL = [
  {letter:"a", name:"Aetherium"},
  {letter:"d", name:"Darkium"},
  {letter:"e", name:"Essentium"},
  {letter:"g", name:"Gaiaium"},
  {letter:"j", name:"Jovium"},
  {letter:"l", name:"Lumenium"},
  {letter:"m", name:"Materium"},
  {letter:"q", name:"Quantum"},
  {letter:"r", name:"Radixium"},
  {letter:"t", name:"Tachyum"},
  {letter:"x", name:"Xenium"},
  {letter:"z", name:"Zenithium"},
  ];

  var CATEGORIES = {
    alkali: "碱金属", alkaline: "碱土金属", transition: "过渡金属", post: "贫金属",
    metalloid: "类金属", nonmetal: "非金属", halogen: "卤素", noble: "稀有气体",
    lanthanide: "镧系", actinide: "锕系"
  };

  var BY_SYM = {};
  for (var i = 0; i < ELEMENTS.length; i++) {
    BY_SYM[ELEMENTS[i].sym.toLowerCase()] = ELEMENTS[i];
  }
  for (var j = 0; j < FICTIONAL.length; j++) {
    FICTIONAL[j].fictional = true;
    FICTIONAL[j].sym = FICTIONAL[j].letter.toUpperCase() + "*";
    FICTIONAL[j].cat = "fictional";
    BY_SYM[FICTIONAL[j].sym.toLowerCase()] = FICTIONAL[j];
  }
  CATEGORIES.fictional = "假想元素";

  var API = { ELEMENTS: ELEMENTS, FICTIONAL: FICTIONAL, CATEGORIES: CATEGORIES, BY_SYM: BY_SYM };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  else global.CHEM = API;
})(typeof window !== "undefined" ? window : globalThis);
