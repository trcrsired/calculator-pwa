// Calculator PWA — UI controller.
//
// Standard/Scientific arithmetic uses float64 through math.js; the
// Programmer mode calls the C++26 wasm engine for every bit operation and
// register conversion.  All UI state lives here; the engine never touches
// the DOM or browser storage.

import { Engine } from "./wasm.js?v=20261127170335";
import { MathEngine, StandardCalculator, MathError } from "./math.js?v=20261127170335";
import * as units from "./units.js?v=20261127170335";
import * as datecalc from "./datecalc.js?v=20261127170335";
import * as rational from "./rational.js?v=20261127170335";
import * as mulshift from "./mulshift.js?v=20261127170335";
import * as bmi from "./bmi.js?v=20261127170335";
import * as distilled from "./distilled.js?v=20261127170335";
import { detectLanguage, browserLanguages } from "./language.js?v=20261127170335";
import { BigIntCalculator, BigIntError } from "./bigint.js?v=20261127170335";
import * as dca from "./dca.js?v=20261127170335";

const $ = (id) => document.getElementById(id);
const els = {
  title: $("title"), menuBtn: $("menuBtn"), drawer: $("drawer"), scrim: $("drawerScrim"),
  historyBtn: $("historyBtn"), memoryBtn: $("memoryBtn"), copyBtn: $("copyBtn"), themeBtn: $("themeBtn"),
  calcView: $("calcView"), bigintView: $("bigintView"),
  biExpression: $("biExpression"), biResult: $("biResult"), biKeypad: $("biKeypad"),
  biGroupBtn: $("biGroupBtn"),
  dateView: $("dateView"), converterView: $("converterView"),
  historyView: $("historyView"), memoryView: $("memoryView"), settingsView: $("settingsView"),
  expression: $("expression"), result: $("result"), memBadge: $("memBadge"), groupBtn: $("groupBtn"),
  ttsBtn: $("ttsBtn"),
  memBar: $("memBar"), keypad: $("keypad"), progExtras: $("progExtras"), baseDisplay: $("baseDisplay"),
  opsToggle: $("opsToggle"), opsPanel: $("opsPanel"), opsButtons: $("opsButtons"),
  wordRow: $("wordRow"), signedBtn: $("signedBtn"), bitPanel: $("bitPanel"),
  dateMode: $("dateMode"), dateDiff: $("dateDiff"), dateAdd: $("dateAdd"),
  dateFrom: $("dateFrom"), dateTo: $("dateTo"), dateDiffResult: $("dateDiffResult"),
  dateAddBase: $("dateAddBase"), dateYears: $("dateYears"), dateMonths: $("dateMonths"),
  dateDays: $("dateDays"), dateSign: $("dateSign"), dateAddResult: $("dateAddResult"),
  convCategory: $("convCategory"), convFrom: $("convFrom"), convTo: $("convTo"),
  convSwap: $("convSwap"), convValue: $("convValue"), convResult: $("convResult"), convAll: $("convAll"),
  rationalView: $("rationalView"), ratMode: $("ratMode"), ratVector: $("ratVector"),
  ratTriangle: $("ratTriangle"), ratHeight: $("ratHeight"),
  rvX1: $("rvX1"), rvY1: $("rvY1"), rvX2: $("rvX2"), rvY2: $("rvY2"),
  rvResult: $("rvResult"), rvColors: $("rvColors"),
  rtQ1: $("rtQ1"), rtQ2: $("rtQ2"), rtQ3: $("rtQ3"), rtResult: $("rtResult"),
  rhDistance: $("rhDistance"), rhAngle: $("rhAngle"), rhResult: $("rhResult"),
  rhBase: $("rhBase"), rhSA: $("rhSA"), rhSB: $("rhSB"), rhTwoResult: $("rhTwoResult"),
  mulshiftView: $("mulshiftView"), msBits: $("msBits"), msDiv: $("msDiv"),
  msShift: $("msShift"), msCompute: $("msCompute"), msResult: $("msResult"),
  msTable: $("msTable"), msCode: $("msCode"),
  bmiView: $("bmiView"), bmiSystem: $("bmiSystem"), bmiMetric: $("bmiMetric"),
  bmiImperial: $("bmiImperial"), bmiWeight: $("bmiWeight"), bmiHeightCm: $("bmiHeightCm"),
  bmiWeightLb: $("bmiWeightLb"), bmiHeightFt: $("bmiHeightFt"), bmiInches: $("bmiInches"),
  bmiResult: $("bmiResult"), bmiMarker: $("bmiMarker"), bmiBands: $("bmiBands"),
  waterView: $("waterView"), waterHours: $("waterHours"), waterLiters: $("waterLiters"),
  waterPower: $("waterPower"), waterPrice: $("waterPrice"), waterBottleMl: $("waterBottleMl"),
  waterBottlePrice: $("waterBottlePrice"), waterDaily: $("waterDaily"),
  waterMachine: $("waterMachine"), waterCleanup: $("waterCleanup"),
  waterLifetime: $("waterLifetime"), waterDaysMonth: $("waterDaysMonth"),
  waterResult: $("waterResult"), waterRows: $("waterRows"),
  roMachinePrice: $("roMachinePrice"), roMachineMonths: $("roMachineMonths"),
  roMembranePrice: $("roMembranePrice"), roMembraneMonths: $("roMembraneMonths"),
  roWasteRatio: $("roWasteRatio"), roTapPrice: $("roTapPrice"),
  roElectricity: $("roElectricity"), roRows: $("roRows"), roResult: $("roResult"),
  dcaView: $("dcaView"), dcaTotal: $("dcaTotal"), dcaMonths: $("dcaMonths"),
  dcaFreq: $("dcaFreq"), dcaReturn: $("dcaReturn"), dcaTaxRate: $("dcaTaxRate"),
  dcaLumpRows: $("dcaLumpRows"), dcaDcaRows: $("dcaDcaRows"), dcaResult: $("dcaResult"),
  historyList: $("historyList"), clearHistory: $("clearHistory"),
  memoryList: $("memoryList"), clearMemory: $("clearMemory"),
  setTheme: $("setTheme"), setLang: $("setLang"), setPrecision: $("setPrecision"), setGrouping: $("setGrouping"),
  setTTS: $("setTTS"),
  setGroupSep: $("setGroupSep"), setDecimalSep: $("setDecimalSep"), setAngle: $("setAngle"),
  status: $("status"),
};

const engine = new Engine();
const math = new MathEngine(engine);
const standard = new StandardCalculator(math);
const bigcalc = new BigIntCalculator();

const MODE_NAMES = {
  standard: "Standard", scientific: "Scientific", programmer: "Programmer",
  date: "Date Calculation", converter: "Converter",
  rational: "Rational Trig", mulshift: "Mulshift",
  bmi: "BMI", water: "Distilled Water", bigint: "Big Integer", dca: "DCA vs Lump Sum",
  units: "Unit Converter",
  history: "History", memory: "Memory", settings: "Settings",
};

const I18N = {
  en: {
    navStandard: "Standard", navScientific: "Scientific", navProgrammer: "Programmer",
    navDate: "Date Calculation", navRational: "Rational Trig", navMulshift: "Mulshift",
    navBmi: "BMI", navWater: "Distilled Water", navBigint: "Big Integer",
    navDca: "DCA vs Lump Sum", navUnits: "Unit Converter",
    navHistory: "History", navMemory: "Memory", navSettings: "Settings",
    viewDate: "Date Calculation", viewRational: "Rational Trigonometry",
    viewMulshift: "Mulshift — divide without division",
    viewBmi: "Body Mass Index (BMI)", viewWater: "Distilled water vs bottled water",
    metric: "Metric", imperial: "Imperial",
    weightKg: "Weight (kg)", heightCm: "Height (cm)",
    weightLb: "Weight (lb)", heightFt: "Height (ft)", heightIn: "Extra inches",
    bmiValue: "BMI", bmiCategory: "Category", bmiHealthy: "Healthy weight range",
    bmiTarget: "Weight at BMI 22", bmiRange: "BMI ranges",
    catUnderweight: "Underweight", catNormal: "Normal", catOverweight: "Overweight", catObese: "Obese",
    ratBlueQ: "Blue Q (Euclidean)", ratBlueSpread: "Blue spread",
    ratRedQ: "Red Q (Minkowski)", ratRedSpread: "Red spread",
    ratGreenQ: "Green Q (multiplicative)", ratGreenSpread: "Green spread (vs ↗️)",
    ratSpreadGeneral: "Spread vs ↗️ (general)",
    ratSpreadS: "spread s", ratHeightQ: "Q(height)", ratHeight: "height", ratSlopeQ: "slope Q",
    ratTwoHeight: "two-station height", ratHeightQuadrance: "height quadrance",
    ratHeightHint: "Example: stand 100 m from a mountain, measure 30° to the summit. Spread s = sin²30° = 0.25, so Q(height) = 100² × 0.25/(1−0.25) = 3333.33 m² and the height is about 57.735 m — no tangent table needed.",
    waterHours: "Hours per cycle", waterLiters: "Litres per cycle", waterPower: "Power (W)",
    waterPrice: "Electricity ($/kWh)", waterBottleMl: "Bottle volume (mL)",
    waterBottlePrice: "Bottle price ($)", waterDaily: "Daily use (L)",
    waterMachine: "Machine price ($)", waterCleanup: "Citric acid ($)",
    waterLifetime: "Machine / acid lifetime (months)", waterDaysMonth: "Days per month",
    waterDefaults: "Defaults: 4 L in 4 h at 700 W, $0.20/kWh, $60 machine, $20 citric acid over 24 months, vs $2 per 500 mL.",
    waterAllInNote: "Machine ($60) and citric acid ($20, usable at least 2 years) are both spread over 24 months and charged once per month. All 700 W of input ends up as heat in the room.",
    waterRoNote: "Why not RO? Reverse-osmosis machines are expensive to buy and maintain, are often built with planned obsolescence, and their membranes and cores break easily — a $300 RO unit would have to filter an absurd amount of water before it paid for itself. A distilled-water machine instead gives you useful heat as a byproduct: in winter that heat can warm the room, so the real electricity cost is much lower when the machine is used properly.",
    waterPortabilityNote: "An RO unit often has to be plumbed into the building's own water system, which is frequently impossible when you rent or move — you cannot take it with you. A distilled-water machine is portable and can be easily sold second-hand when you no longer need it.",
    roTitle: "Supposed RO machine comparison",
    roNote: "RO: expensive machine, short-lived core, and several litres of tap water wasted per litre of product. Charged once per month like the distiller.",
    roMachinePrice: "RO machine price ($)", roMachineMonths: "RO machine lifetime (months)",
    roMembranePrice: "RO membrane / core ($)", roMembraneMonths: "Membrane lifetime (months)",
    roWasteRatio: "Waste : product ratio", roTapPrice: "Tap water ($/1000 L)",
    roElectricity: "RO electricity / month ($)",
    roMachineMonth: "RO machine / month", roMembraneMonth: "RO membrane / month",
    roTapMonth: "Tap water / month", roWasteMonth: "Waste water / month",
    roTotalMonth: "RO total / month", roPerLiter: "RO cost / L", roPerBottle: "RO cost / bottle",
    roVsDistilled: "RO minus distilled / L", roVsBottled: "RO minus bottled / L",
    roCheaper: "RO is cheaper than distilling", roNotCheaper: "Distilling is cheaper than RO",
    waterNote: "Bottled water is a scam: it is very, very expensive no matter which country you live in — especially in Western markets such as the United States. Plastic bottles leach microplastics and chemicals into the water you drink, damaging your health, and they create enormous plastic waste and pollution. Distilling your own water at home costs a fraction as much and avoids the plastic entirely.",
    waterTapNote: "The problem with tap water is the pipes: even if it leaves the treatment plant clean, old or corroded plumbing can pollute it again on the way to your tap. Utilities add chlorine to compensate, which tastes bad and still gives no guarantee of the water that actually arrives. Heavy metals such as lead can remain in it. Much of what is sold as 'bottled water' is simply tap water with a markup and a plastic bottle.",
    viewDca: "Dollar-cost averaging vs one-time investment",
    convCategoryLabel: "Category", convFromLabel: "From", convToLabel: "To", convValueLabel: "Value",
    dcaTotal: "Amount to invest ($)", dcaMonths: "Period (months)", dcaFreq: "DCA frequency",
    dcaMonthly: "Monthly", dcaWeekly: "Weekly", dcaQuarterly: "Quarterly",
    dcaReturn: "Expected annual return (%)", dcaTaxRate: "Capital gains tax (%)",
    dcaHint: "Returns are constant; tax is charged once at the end on gains only. Fees, dividend tax and inflation are excluded.",
    dcaLumpTitle: "One-time investment", dcaDcaTitle: "Dollar-cost averaging",
    dcaPrincipal: "Invested", dcaFinalPreTax: "Value before tax", dcaGain: "Gain",
    dcaTax: "Tax on gain", dcaFinalAfterTax: "Value after tax", dcaEffective: "Effective annual return",
    dcaContribution: "Per purchase", dcaCompare: "After-tax difference",
    dcaLumpAhead: "One-time investment wins", dcaDcaAhead: "DCA wins", dcaEqual: "Tie",
    waterEnergyCycle: "Energy per cycle", waterEnergyLiter: "Energy per litre",
    waterMinutesLiter: "Time per litre", waterCostCycle: "Electricity per cycle",
    waterCostLiter: "Distilled cost / L (all-in)", waterCostBottle: "Distilled cost / bottle (all-in)",
    waterElectricityMonth: "Electricity / month", waterMachineMonth: "Machine / month",
    waterCleanupMonth: "Citric acid / month", waterMonthlyTotal: "Total / month",
    waterLitersMonth: "Litres / month", waterHeatMonth: "Waste heat / month",
    waterBottledLiter: "Bottled cost / L", waterBottledBottle: "Bottled cost / bottle",
    waterSavingLiter: "Saving / L", waterSavingBottle: "Saving / bottle",
    waterDailySaving: "Saving / day", waterMonthlySaving: "Saving / month",
    waterYearlySaving: "Saving / year", waterRatio: "Bottled is x times dearer",
    waterBreakEven: "Payback (litres / days)", waterCheaper: "Distilling is cheaper",
    waterNotCheaper: "Bottled water is cheaper", waterUsage: "Daily run time / cycles",
    themeLabel: "Theme", themeSystem: "System", themeDark: "Dark", themeLight: "Light",
    languageLabel: "Language", precisionLabel: "Decimal places", precisionAuto: "Auto (shortest)",
    groupingLabel: "Digit grouping", groupSepLabel: "Group separator", decimalSepLabel: "Decimal separator",
    sepComma: "Comma (,)", sepSpace: "Space", sepApostrophe: "Apostrophe (')", sepPoint: "Point (.)",
    angleLabel: "Angles", angleDeg: "Degrees", angleRad: "Radians", angleGrad: "Gradians",
    settingsHint: "All calculations run locally.",
    ttsLabel: "Speak results", resultPrefix: "Result is",
    biDivZero: "Cannot divide by zero", biInvalid: "Only integers are allowed",
    biExp: "Exponent must be a non-negative integer", biTooLarge: "Exponent is too large",
    biPowModIncomplete: "Enter exponent, then mod, then modulus",
    moreFunctions: "More functions ▾", hideFunctions: "Hide extra operators ▴",
    historyTitle: "History", memoryTitle: "Memory", emptyHistory: "No calculations yet",
    emptyMemory: "Memory is empty", clear: "Clear", clearAll: "Clear all",
  },
  zh: {
    navStandard: "标准", navScientific: "科学", navProgrammer: "程序员",
    navDate: "日期计算", navRational: "有理三角", navMulshift: "乘移位",
    navBmi: "体重指数", navWater: "蒸馏水", navBigint: "大整数",
    navDca: "定投对比一次性", navUnits: "单位换算",
    navHistory: "历史记录", navMemory: "内存", navSettings: "设置",
    viewDate: "日期计算", viewRational: "有理三角学",
    viewMulshift: "乘移位 — 免除法",
    viewBmi: "体重指数 (BMI)", viewWater: "蒸馏水与瓶装水对比",
    metric: "公制", imperial: "英制",
    weightKg: "体重 (千克)", heightCm: "身高 (厘米)",
    weightLb: "体重 (磅)", heightFt: "身高 (英尺)", heightIn: "额外英寸",
    bmiValue: "BMI", bmiCategory: "分类", bmiHealthy: "健康体重范围",
    bmiTarget: "BMI 为 22 时的体重", bmiRange: "BMI 区间",
    catUnderweight: "偏瘦", catNormal: "正常", catOverweight: "超重", catObese: "肥胖",
    ratBlueQ: "蓝色方距（欧氏）", ratBlueSpread: "蓝色分散",
    ratRedQ: "红色方距（闵可夫斯基）", ratRedSpread: "红色分散",
    ratGreenQ: "绿色方距（乘法）", ratGreenSpread: "绿色分散（相对 ↗️）",
    ratSpreadGeneral: "分散 相对 ↗️（通用）",
    ratSpreadS: "分散 s", ratHeightQ: "高度方距 Q", ratHeight: "高度", ratSlopeQ: "斜率方距 Q",
    ratTwoHeight: "双站测高", ratHeightQuadrance: "高度方距",
    ratHeightHint: "示例：站在距山 100 米处，测得山顶仰角 30°。分散 s = sin²30° = 0.25，因此高度方距 Q = 100² × 0.25/(1−0.25) = 3333.33 平方米，高度约 57.735 米——无需查正切表。",
    waterHours: "每周期小时数", waterLiters: "每周期升数", waterPower: "功率 (瓦)",
    waterPrice: "电价 (美元/千瓦时)", waterBottleMl: "瓶装容量 (毫升)",
    waterBottlePrice: "瓶装价格 (美元)", waterDaily: "每日用水 (升)",
    waterMachine: "机器价格 (美元)", waterCleanup: "柠檬酸费用 (美元)",
    waterLifetime: "机器 / 柠檬酸使用期（月）", waterDaysMonth: "每月天数",
    waterDefaults: "默认值：700 瓦运行 4 小时产 4 升，电价 0.2 美元/千瓦时，机器 60 美元、柠檬酸 20 美元按 24 个月分摊，对比 500 毫升 2 美元的瓶装水。",
    waterAllInNote: "机器（60 美元）和柠檬酸（20 美元，至少可用两年）都按 24 个月分摊，每月计入一次。700 瓦的输入最终全部变成房间里的热量。",
    waterRoNote: "为什么不用 RO 反渗透？反渗透机器购机和维护都贵，还常常被设计成计划性报废，滤芯和核心部件很容易坏——一台 300 美元的 RO 机要过滤多到荒唐的水量才能回本。而蒸馏水机还会产生有用的副产品——热量：冬天这些热量可以给房间供暖，用得得当的话实际电费会低得多。",
    waterPortabilityNote: "RO 机器通常要接入住房本身的自来水系统，租房或经常搬家时往往根本装不了，也带不走。蒸馏水机则是便携的，不用时很容易二手卖掉。",
    roTitle: "假想 RO 机器对比",
    roNote: "RO：机器昂贵、滤芯寿命短，每产 1 升纯水要浪费数升自来水。与蒸馏机一样按月计一次成本。",
    roMachinePrice: "RO 机器价格 (美元)", roMachineMonths: "RO 机器寿命（月）",
    roMembranePrice: "RO 滤芯 / 核心 (美元)", roMembraneMonths: "滤芯寿命（月）",
    roWasteRatio: "废水 : 纯水 比例", roTapPrice: "自来水 (美元/1000 升)",
    roElectricity: "RO 每月电费 (美元)",
    roMachineMonth: "RO 机器 / 月", roMembraneMonth: "RO 滤芯 / 月",
    roTapMonth: "自来水 / 月", roWasteMonth: "废水 / 月",
    roTotalMonth: "RO 总计 / 月", roPerLiter: "RO 成本 / 升", roPerBottle: "RO 成本 / 瓶",
    roVsDistilled: "RO 减蒸馏 / 升", roVsBottled: "RO 减瓶装 / 升",
    roCheaper: "RO 比蒸馏更便宜", roNotCheaper: "蒸馏比 RO 更便宜",
    waterNote: "瓶装水是一场骗局：无论你住在哪个国家，它都非常非常昂贵——在以美国为代表的西方市场尤其离谱。塑料瓶会把微塑料和化学物质释放到饮用水里，损害健康，同时制造巨量塑料垃圾和污染。在家自己蒸馏水的成本只是零头，而且完全避开塑料。",
    waterTapNote: "自来水的问题往往出在管道上：即使水厂出厂时很干净，老旧或腐蚀的管道会在输送途中再次污染它。供水方只好加氯消毒，口感很差，而且仍然无法保证到户水质。铅等重金属也可能残留在水中。而市面上很多所谓“瓶装水”其实就是自来水，只是加了塑料瓶和溢价。",
    viewDca: "定投（DCA）与一次性投资对比",
    convCategoryLabel: "类别", convFromLabel: "从", convToLabel: "到", convValueLabel: "数值",
    dcaTotal: "投资总额（美元）", dcaMonths: "投资期限（月）", dcaFreq: "定投频率",
    dcaMonthly: "每月", dcaWeekly: "每周", dcaQuarterly: "每季度",
    dcaReturn: "预期年化收益率 (%)", dcaTaxRate: "资本利得税率 (%)",
    dcaHint: "假设收益率恒定，且只在期末对收益一次性征税；不计手续费、股息税和通胀。",
    dcaLumpTitle: "一次性投资", dcaDcaTitle: "定投（DCA）",
    dcaPrincipal: "投入本金", dcaFinalPreTax: "税前市值", dcaGain: "收益",
    dcaTax: "收益税额", dcaFinalAfterTax: "税后市值", dcaEffective: "实际年化收益",
    dcaContribution: "每次投入", dcaCompare: "税后差额",
    dcaLumpAhead: "一次性投资更划算", dcaDcaAhead: "定投更划算", dcaEqual: "两者持平",
    waterEnergyCycle: "每周期耗电", waterEnergyLiter: "每升耗电",
    waterMinutesLiter: "每升耗时", waterCostCycle: "每周期电费",
    waterCostLiter: "蒸馏水成本 / 升（全成本）", waterCostBottle: "蒸馏水成本 / 瓶（全成本）",
    waterElectricityMonth: "每月电费", waterMachineMonth: "每月机器分摊",
    waterCleanupMonth: "每月柠檬酸分摊", waterMonthlyTotal: "每月总成本",
    waterLitersMonth: "每月产水", waterHeatMonth: "每月废热",
    waterBottledLiter: "瓶装水成本 / 升", waterBottledBottle: "瓶装水成本 / 瓶",
    waterSavingLiter: "每升节省", waterSavingBottle: "每瓶节省",
    waterDailySaving: "每日节省", waterMonthlySaving: "每月节省",
    waterYearlySaving: "每年节省", waterRatio: "瓶装水贵出的倍数",
    waterBreakEven: "回本（升 / 天）", waterCheaper: "蒸馏更便宜",
    waterNotCheaper: "瓶装水更便宜", waterUsage: "每日运行时间 / 周期",
    themeLabel: "主题", themeSystem: "跟随系统", themeDark: "深色", themeLight: "浅色",
    languageLabel: "语言", precisionLabel: "小数位数", precisionAuto: "自动（最短）",
    groupingLabel: "数字分组", groupSepLabel: "千位分隔符", decimalSepLabel: "小数点",
    sepComma: "逗号 (,)", sepSpace: "空格", sepApostrophe: "撇号 (')", sepPoint: "句点 (.)",
    angleLabel: "角度单位", angleDeg: "度", angleRad: "弧度", angleGrad: "梯度",
    settingsHint: "所有计算均在本地完成。",
    ttsLabel: "朗读结果", resultPrefix: "结果是",
    biDivZero: "不能除以零", biInvalid: "只允许整数",
    biExp: "指数必须是非负整数", biTooLarge: "指数过大",
    biPowModIncomplete: "请先输入指数，再按 mod，最后输入模数",
    moreFunctions: "更多函数 ▾", hideFunctions: "收起运算符 ▴",
    historyTitle: "历史记录", memoryTitle: "内存", emptyHistory: "暂无计算记录",
    emptyMemory: "内存为空", clear: "清除", clearAll: "全部清除",
  },
};

const KEY_TRANSLATIONS = {
  zh: {
    "AND": "与", "OR": "或", "XOR": "异或", "NOT": "非", "NAND": "与非", "NOR": "或非",
    "MOD": "取余", "CLR": "清除", "Ans": "答案", "Rand": "随机", "mod": "取余",
    "floor": "向下取整", "ceil": "向上取整", "2nd": "第二功能", "hyp": "双曲",
  },
};

function tr(key) {
  return (I18N[state.language] || I18N.en)[key] ?? I18N.en[key] ?? key;
}

function trKey(label) {
  return (KEY_TRANSLATIONS[state.language] || {})[label] || label;
}

function speakResult(text) {
  if (!state.tts || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(`${tr("resultPrefix")} ${text}`);
    utterance.lang = state.language === "zh" ? "zh-CN" : "en-US";
    utterance.rate = 1;
    window.speechSynthesis.speak(utterance);
  } catch { /* speech synthesis is optional */ }
}

function syncTTS() {
  if (els.setTTS) els.setTTS.checked = state.tts;
  els.ttsBtn.setAttribute("aria-pressed", state.tts ? "true" : "false");
}

function applyLanguage() {
  document.documentElement.lang = state.language === "zh" ? "zh-CN" : "en";
  for (const element of document.querySelectorAll("[data-i18n]")) {
    element.textContent = tr(element.dataset.i18n);
  }
  const modeKey = { standard: "navStandard", scientific: "navScientific", programmer: "navProgrammer",
    date: "navDate", rational: "navRational", mulshift: "navMulshift", bmi: "navBmi",
    water: "navWater", bigint: "navBigint", dca: "navDca", units: "navUnits",
    history: "navHistory", memory: "navMemory", settings: "navSettings" }[state.mode];
  els.title.textContent = modeKey ? tr(modeKey) : (MODE_NAMES[state.mode] || state.mode);
  els.opsToggle.textContent = state.opsExpanded ? tr("hideFunctions") : tr("moreFunctions");
  if (els.setLang) els.setLang.value = state.language;
}

const state = {
  mode: "standard",
  theme: "system",
  language: "en",
  tts: false,
  history: [],
  scientific: { text: "", inverse: false, hyperbolic: false, angle: "deg" },
  programmer: {
    value: "0", radix: 10, bits: 64, signed: false, pending: null, accumulator: "0",
    expression: "", waiting: true, carry: 0, shiftMode: "logical",
  },
  date: { mode: "difference", sign: 1 },
  converter: { category: "volume" },
  rational: { view: "vector" },
  bmi: { system: "metric" },
  opsExpanded: false,
};

const pg = state.programmer;
const sci = state.scientific;

let keypadActions = [];
let bigKeypadActions = [];
let installPrompt = null;

// ---------------------------------------------------------------------------
// Settings and theme
// ---------------------------------------------------------------------------

function loadSettings() {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem("calculator.settings.v1") || "{}") || {};
  } catch { /* private mode or damaged settings */ }
  Object.assign(math.settings, {
    decimalPlaces: saved.decimalPlaces ?? -1,
    digitGrouping: saved.digitGrouping ?? false,
    groupSeparator: saved.groupSeparator ?? ",",
    decimalSeparator: saved.decimalSeparator ?? ".",
  });
  state.theme = saved.theme || "system";
  state.language = typeof saved.language === "string"
    ? (saved.language === "zh" ? "zh" : "en")
    : detectLanguage(browserLanguages());
  state.tts = saved.tts === true;
  sci.angle = saved.angle || "deg";
  math.angleMode = sci.angle;
  try {
    const history = JSON.parse(localStorage.getItem("calculator.history.v1") || "[]");
    if (Array.isArray(history)) state.history = history.slice(0, 20);
    const memory = JSON.parse(localStorage.getItem("calculator.memory.v1") || "[]");
    if (Array.isArray(memory)) standard.memory = memory.slice(0, 100);
  } catch { /* ignore damaged local data */ }
}

function saveSettings() {
  try {
    localStorage.setItem("calculator.settings.v1", JSON.stringify({
      theme: state.theme,
      language: state.language,
      tts: state.tts,
      decimalPlaces: math.settings.decimalPlaces,
      digitGrouping: math.settings.digitGrouping,
      groupSeparator: math.settings.groupSeparator,
      decimalSeparator: math.settings.decimalSeparator,
      angle: sci.angle,
    }));
    localStorage.setItem("calculator.history.v1", JSON.stringify(state.history));
    localStorage.setItem("calculator.memory.v1", JSON.stringify(standard.memory));
  } catch { /* private mode */ }
}

function resolvedTheme() {
  if (state.theme !== "system") return state.theme;
  return window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

function applyTheme() {
  const theme = resolvedTheme();
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", theme === "light" ? "#f3f3f5" : "#101010");
  els.setTheme.value = state.theme;
}

function syncGroupButton() {
  const text = math.settings.digitGrouping ? "1,234" : "1234";
  els.groupBtn.textContent = text;
  els.groupBtn.setAttribute("aria-pressed", math.settings.digitGrouping ? "true" : "false");
  els.biGroupBtn.textContent = text;
  els.biGroupBtn.setAttribute("aria-pressed", math.settings.digitGrouping ? "true" : "false");
}

function syncSettingsUI() {
  applyLanguage();
  syncGroupButton();
  syncTTS();
  els.setPrecision.value = String(math.settings.decimalPlaces);
  els.setGrouping.checked = math.settings.digitGrouping;
  els.setGroupSep.value = math.settings.groupSeparator;
  els.setDecimalSep.value = math.settings.decimalSeparator;
  els.setAngle.value = sci.angle;
  els.setTheme.value = state.theme;
}

// ---------------------------------------------------------------------------
// Display and history
// ---------------------------------------------------------------------------

function setDisplay(value, expression = "", isError = false) {
  els.result.textContent = value;
  els.result.classList.toggle("error", isError);
  els.expression.textContent = expression;
}

function displayStandard() {
  const isError = !!standard.error;
  const expression = standard.error ? "" : standard.expression;
  setDisplay(standard.display, expression, isError);
  els.memBadge.hidden = standard.memory.length === 0;
  for (const button of els.memBar.querySelectorAll("button[data-memory]")) {
    button.classList.toggle("has-memory", standard.memory.length !== 0);
  }
}

function setBigDisplay(value, expression = "", isError = false) {
  els.biResult.textContent = value;
  els.biResult.classList.toggle("error", isError);
  els.biExpression.textContent = expression;
}

function displayBigint() {
  setBigDisplay(math.groupEntry(bigcalc.entry), math.groupEntry(bigcalc.expression));
}

function addHistory(expression, result) {
  state.history.unshift({ expression, result, at: Date.now() });
  state.history = state.history.slice(0, 20);
  saveSettings();
  if (state.mode === "history") renderHistory();
}

function renderHistory() {
  if (!state.history.length) {
    els.historyList.innerHTML = `<div class="empty">${tr("emptyHistory")}</div>`;
    return;
  }
  els.historyList.replaceChildren(...state.history.map((entry, index) => {
    const button = document.createElement("button");
    button.className = "record";
    button.type = "button";
    button.title = "Restore this expression";
    const expression = document.createElement("span");
    expression.className = "record-expression";
    expression.textContent = entry.expression;
    const result = document.createElement("span");
    result.className = "record-result";
    result.textContent = entry.result;
    button.append(expression, result);
    button.addEventListener("click", () => restoreHistory(index));
    return button;
  }));
}

function restoreHistory(index) {
  const entry = state.history[index];
  if (!entry) return;
  setMode("scientific");
  sci.text = entry.expression.replace(/\s*=\s*$/, "");
  setDisplay(sci.text, "Press = to evaluate");
}

function renderMemory() {
  if (!standard.memory.length) {
    els.memoryList.innerHTML = `<div class="empty">${tr("emptyMemory")}</div>`;
    els.memBadge.hidden = true;
    return;
  }
  els.memBadge.hidden = false;
  els.memoryList.replaceChildren(...standard.memory.map((value, index) => {
    const row = document.createElement("div");
    row.className = "record";
    const result = document.createElement("span");
    result.className = "record-result";
    result.textContent = math.format(value);
    const actions = document.createElement("div");
    actions.className = "record-actions";
    for (const [label, handler] of [
      ["MR", () => { standard.show(value); setMode("standard"); displayStandard(); }],
      ["M+", () => { standard.memory[index] += standard.value(); saveSettings(); renderMemory(); }],
      ["M−", () => { standard.memory[index] -= standard.value(); saveSettings(); renderMemory(); }],
      ["MC", () => { standard.memory.splice(index, 1); saveSettings(); renderMemory(); }],
    ]) {
      const button = document.createElement("button");
      button.className = "mini-btn";
      button.textContent = label;
      button.addEventListener("click", handler);
      actions.append(button);
    }
    row.append(result, actions);
    return row;
  }));
}

// ---------------------------------------------------------------------------
// Mode switching and keypad construction
// ---------------------------------------------------------------------------

function setMode(mode) {
  state.mode = mode;
  document.body.dataset.mode = mode;
  els.title.textContent = MODE_NAMES[mode] || mode;
  applyLanguage();
  for (const button of els.drawer.querySelectorAll(".nav-item")) {
    button.classList.toggle("active", button.dataset.mode === mode);
  }
  const isCalc = ["standard", "scientific", "programmer"].includes(mode);
  els.calcView.hidden = !isCalc;
  els.bigintView.hidden = mode !== "bigint";
  els.dcaView.hidden = mode !== "dca";
  els.dateView.hidden = mode !== "date";
  els.converterView.hidden = mode !== "converter" && mode !== "units";
  els.rationalView.hidden = mode !== "rational";
  els.mulshiftView.hidden = mode !== "mulshift";
  els.bmiView.hidden = mode !== "bmi";
  els.waterView.hidden = mode !== "water";
  els.historyView.hidden = mode !== "history";
  els.memoryView.hidden = mode !== "memory";
  els.settingsView.hidden = mode !== "settings";
  els.progExtras.hidden = mode !== "programmer";
  els.memBar.hidden = !isCalc;
  state.opsExpanded = false;
  closeDrawer();
  if (isCalc) {
    els.keypad.className = "keypad four";
    renderKeypad(mode);
    renderOpsPanel(mode);
    if (mode === "standard") displayStandard();
    else if (mode === "scientific") setDisplay(sci.text || "0", "Press = to evaluate");
    else updateProgrammerDisplay();
  }
  if (mode === "bigint") {
    renderBigKeypad();
    displayBigint();
  }
  if (mode === "history") renderHistory();
  if (mode === "memory") renderMemory();
  if (mode === "settings") syncSettingsUI();
  if (mode === "date") updateDate();
  if (mode === "converter" || mode === "units") updateConverter();
  if (mode === "rational") updateRational();
  if (mode === "mulshift") updateMulshift();
  if (mode === "bmi") updateBmi();
  if (mode === "water") refreshWater();
  if (mode === "dca") updateDca();
}

function openDrawer() {
  els.drawer.classList.add("open");
  els.scrim.hidden = false;
}

function closeDrawer() {
  els.drawer.classList.remove("open");
  els.scrim.hidden = true;
}

function key(label, action, cls = "", span = 1) {
  return { label, rawLabel: label, action, cls, span };
}

function keypadFor(mode) {
  if (mode === "standard") {
    return [
      key("%", "std:percent", "fn"), key("CE", "std:ce", "fn"),
      key("C", "std:clear", "fn"), key("⌫", "std:back", "fn"),
      key("¹/x", "std:unary:reciprocal", "fn"), key("x²", "std:unary:square", "fn"),
      key("√", "std:unary:sqrt", "fn"), key("÷", "std:op:/", "op"),
      key("7", "digit:7"), key("8", "digit:8"), key("9", "digit:9"), key("×", "std:op:*", "op"),
      key("4", "digit:4"), key("5", "digit:5"), key("6", "digit:6"), key("−", "std:op:-", "op"),
      key("1", "digit:1"), key("2", "digit:2"), key("3", "digit:3"), key("+", "std:op:+", "op"),
      key("±", "std:negate", "fn"), key("0", "digit:0"), key(".", "std:decimal"),
      key("=", "std:equals", "equals"),
    ];
  }
  if (mode === "scientific") {
    // Digits stay in columns 1-3 on rows 3-5; operators occupy column 4.
    return [
      key("%", "sci:insert:%", "fn"), key("CE", "sci:ce", "fn"),
      key("C", "sci:clear", "fn"), key("⌫", "sci:back", "fn"),
      key("¹/x", "sci:func:invert", "fn"), key("x²", "sci:func:x2", "fn"),
      key("√x", "sci:func:sqrt", "fn"), key("÷", "sci:insert:/", "op"),
      key("7", "digit:7"), key("8", "digit:8"), key("9", "digit:9"), key("×", "sci:insert:*", "op"),
      key("4", "digit:4"), key("5", "digit:5"), key("6", "digit:6"), key("−", "sci:insert:-", "op"),
      key("1", "digit:1"), key("2", "digit:2"), key("3", "digit:3"), key("+", "sci:insert:+", "op"),
      key("±", "sci:negate", "fn"), key("0", "digit:0"), key(".", "sci:decimal"),
      key("=", "sci:equals", "equals"),
      key("(", "sci:insert:(", "fn"), key(")", "sci:insert:)", "fn"),
      key("Ans", "sci:insert:Ans", "fn"), key("π", "sci:insert:π", "fn"),
    ];
  }

  if (mode === "bigint") {
    // Integers only — no decimal key.  Digits stay in three aligned columns.
    return [
      key("mod", "bi:op:mod", "fn"), key("CE", "bi:ce", "fn"),
      key("C", "bi:clear", "fn"), key("⌫", "bi:back", "fn"),
      key("7", "digit:7"), key("8", "digit:8"), key("9", "digit:9"), key("÷", "bi:op:/", "op"),
      key("4", "digit:4"), key("5", "digit:5"), key("6", "digit:6"), key("×", "bi:op:*", "op"),
      key("1", "digit:1"), key("2", "digit:2"), key("3", "digit:3"), key("−", "bi:op:-", "op"),
      key("±", "bi:negate", "fn"), key("0", "digit:0"), key("=", "bi:equals", "equals"),
      key("+", "bi:op:+", "op"),
      key("xʸ", "bi:op:^", "fn", 2), key("xʸ mod n", "bi:powmod", "fn", 2),
    ];
  }

  // Programmer: same aligned digit block, bitwise basics in the top row.
  return [
    key("AND", "pg:binary:5", "fn"), key("OR", "pg:binary:6", "fn"),
    key("XOR", "pg:binary:7", "fn"), key("NOT", "pg:unary:0", "fn"),
    key("7", "pg:digit:7"), key("8", "pg:digit:8"), key("9", "pg:digit:9"), key("÷", "pg:binary:3", "op"),
    key("4", "pg:digit:4"), key("5", "pg:digit:5"), key("6", "pg:digit:6"), key("×", "pg:binary:2", "op"),
    key("1", "pg:digit:1"), key("2", "pg:digit:2"), key("3", "pg:digit:3"), key("−", "pg:binary:1", "op"),
    key("0", "pg:digit:0"), key("±", "pg:negate", "fn"), key("CE", "pg:ce", "fn"), key("+", "pg:binary:0", "op"),
    key("⌫", "pg:back", "fn"), key("(", "pg:noop", "fn"), key(")", "pg:noop", "fn"),
    key("=", "pg:equals", "equals"),
  ];
}

// Collapsible operator panels keep the main keypad uncluttered.
const EXTRA_OPS = {
  scientific: [
    key("2nd", "sci:inverse", "fn"), key("hyp", "sci:hyperbolic", "fn"), key("DEG", "sci:angle", "fn"),
    key("sin", "sci:func:sin", "fn"), key("cos", "sci:func:cos", "fn"), key("tan", "sci:func:tan", "fn"),
    key("sec", "sci:func:sec", "fn"), key("csc", "sci:func:csc", "fn"), key("cot", "sci:func:cot", "fn"),
    key("sinh", "sci:func:sin", "fn"), key("cosh", "sci:func:cos", "fn"), key("tanh", "sci:func:tan", "fn"),
    key("sech", "sci:func:sech", "fn"), key("sin⁻¹", "sci:func:invSec", "fn"),
    key("cos⁻¹", "sci:func:invCsc", "fn"), key("tan⁻¹", "sci:func:invCot", "fn"),
    key("log", "sci:func:log", "fn"), key("ln", "sci:func:ln", "fn"), key("log_y", "sci:func:logY", "fn"),
    key("10^x", "sci:func:ten", "fn"), key("e^x", "sci:func:ln", "fn"), key("2^x", "sci:func:twoPowerX", "fn"),
    key("x^y", "sci:insert:^", "fn"), key("ʸ√x", "sci:insert:root", "fn"),
    key("x³", "sci:func:cube", "fn"), key("³√x", "sci:func:cubeRoot", "fn"), key("n!", "sci:insert:!", "fn"),
    key("mod", "sci:insert:mod", "fn"), key("|x|", "sci:func:abs", "fn"),
    key("floor", "sci:func:floor", "fn"), key("ceil", "sci:func:ceil", "fn"),
    key("Rand", "sci:func:rand", "fn"), key("DMS", "sci:func:DMS", "fn"),
  ],
  programmer: [
    key("NAND", "pg:binary:8", "fn"), key("NOR", "pg:binary:9", "fn"), key("MOD", "pg:binary:4", "fn"),
    key("CLR", "pg:clear", "fn"),
    key("Lsh", "pg:shift:0", "fn"), key("Rsh", "pg:shift:1", "fn"), key("SAR", "pg:shift:2", "fn"),
    key("Rol", "pg:shift:3", "fn"), key("Ror", "pg:shift:4", "fn"),
    key("RolC", "pg:shiftc:0", "fn"), key("RorC", "pg:shiftc:1", "fn"),
    key("BSWAP", "pg:unary:2", "fn"), key("NEG", "pg:unary:1", "fn"),
    key("POP", "pg:unary:7", "fn"), key("CZ", "pg:unary:10", "fn"), key("CO", "pg:unary:11", "fn"),
    key("CLZ", "pg:unary:8", "fn"), key("CLO", "pg:unary:9", "fn"), key("BW", "pg:unary:5", "fn"),
    key("BCEIL", "pg:unary:3", "fn"), key("BFLOOR", "pg:unary:4", "fn"), key("SGL", "pg:unary:6", "fn"),
    key("A", "pg:digit:A", "fn"), key("B", "pg:digit:B", "fn"), key("C", "pg:digit:C", "fn"),
    key("D", "pg:digit:D", "fn"), key("E", "pg:digit:E", "fn"), key("F", "pg:digit:F", "fn"),
  ],
};

let opsActions = [];

function renderOpsPanel(mode) {
  opsActions = EXTRA_OPS[mode] || [];
  const hasExtras = opsActions.length !== 0;
  els.opsToggle.hidden = !hasExtras;
  els.opsPanel.hidden = !hasExtras || !state.opsExpanded;
  els.opsToggle.textContent = state.opsExpanded ? tr("hideFunctions") : tr("moreFunctions");
  els.opsButtons.replaceChildren(...opsActions.map((item, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "key fn";
    button.textContent = trKey(item.rawLabel || item.label);
    button.dataset.index = String(index);
    return button;
  }));
  updateOpsDigitAvailability();
}

function updateOpsDigitAvailability() {
  for (const button of els.opsButtons.querySelectorAll("button.key")) {
    const action = String(opsActions[Number(button.dataset.index)]?.action || "");
    if (action.startsWith("pg:digit:") && "ABCDEF".includes(action.slice(9))) {
      button.classList.toggle("dim", pg.radix !== 16);
    }
  }
}

els.opsToggle.addEventListener("click", () => {
  state.opsExpanded = !state.opsExpanded;
  els.opsPanel.hidden = !state.opsExpanded;
  els.opsToggle.textContent = state.opsExpanded ? tr("hideFunctions") : tr("moreFunctions");
});

els.opsButtons.addEventListener("click", (event) => {
  const button = event.target.closest("button.key");
  if (!button || button.classList.contains("dim")) return;
  const action = opsActions[Number(button.dataset.index)]?.action;
  if (action) runAction(action);
});

function renderKeypad(mode) {
  keypadActions = keypadFor(mode);
  els.keypad.replaceChildren(...keypadActions.map((item, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "key" + (item.cls ? " " + item.cls : "");
    if (item.span > 1) button.classList.add("wide");
    button.textContent = trKey(item.rawLabel || item.label);
    button.dataset.index = String(index);
    const action = String(item.action || "");
    if (action.startsWith("pg:digit:") && "ABCDEF".includes(action.slice(9))) {
      if (pg.radix !== 16) button.classList.add("dim");
    }
    return button;
  }));
}

els.keypad.addEventListener("click", (event) => {
  const button = event.target.closest("button.key");
  if (!button || button.classList.contains("dim")) return;
  const action = keypadActions[Number(button.dataset.index)]?.action;
  if (action) runAction(action);
});

function renderBigKeypad() {
  bigKeypadActions = keypadFor("bigint");
  els.biKeypad.replaceChildren(...bigKeypadActions.map((item, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "key" + (item.cls ? " " + item.cls : "");
    if (item.span > 1) button.classList.add("wide");
    button.textContent = trKey(item.rawLabel || item.label);
    button.dataset.index = String(index);
    return button;
  }));
}

els.biKeypad.addEventListener("click", (event) => {
  const button = event.target.closest("button.key");
  if (!button) return;
  const action = bigKeypadActions[Number(button.dataset.index)]?.action;
  if (action) runAction(action);
});

// ---------------------------------------------------------------------------
// Key actions
// ---------------------------------------------------------------------------

function runAction(action) {
  const [group, command, extra] = action.split(":");
  // Standard and Scientific work with a JS float64 fallback while wasm
  // loads; only the programmer bit engine strictly needs the module.
  if (!engine.ready && group === "pg") {
    setDisplay("Programmer engine loading…", "", true);
    return;
  }
  try {
    switch (group) {
      case "digit": {
        // Standard/Scientific actions are "digit:3"; programmer actions are
        // "pg:digit:3".  Accept the digit from either position.
        const value = extra ?? command;
        if (state.mode === "programmer") programmerDigit(value);
        else if (state.mode === "scientific") appendScientific(value);
        else if (state.mode === "bigint") {
          if (els.biResult.classList.contains("error")) bigcalc.clearAll();
          bigcalc.digit(value);
          displayBigint();
        } else { standard.digit(value); displayStandard(); }
        break;
      }
      case "std":
        standardAction(command, extra);
        break;
      case "sci":
        scientificAction(command, extra);
        break;
      case "pg":
        programmerAction(command, extra);
        break;
      case "bi":
        bigintAction(command, extra);
        break;
      case "memory":
        memoryAction(command);
        break;
      default:
        break;
    }
  } catch (error) {
    const message = error instanceof BigIntError ? tr(error.code)
      : error instanceof MathError ? error.message : error.message || "Error";
    if (state.mode === "standard") {
      standard.error = message;
      displayStandard();
    } else if (state.mode === "bigint") {
      setBigDisplay(message, "", true);
    } else if (state.mode === "programmer") {
      setDisplay(message, "", true);
    } else {
      setDisplay(message, sci.text, true);
    }
  }
}

function standardAction(command, extra) {
  switch (command) {
    case "percent": standard.percent(); break;
    case "ce": standard.clearEntry(); break;
    case "clear": standard.clearAll(); break;
    case "back": standard.backspace(); break;
    case "negate": standard.toggleSign(); break;
    case "decimal": standard.decimal(); break;
    case "op": standard.operator(extra); break;
    case "equals": {
      const result = standard.equals();
      if (result) {
        const text = math.format(result.result);
        addHistory(result.expression, text);
        speakResult(text);
      }
      break;
    }
    case "unary": standard.unary(extra); break;
    default: break;
  }
  displayStandard();
}

function bigintAction(command, extra) {
  switch (command) {
    case "op": bigcalc.operator(extra); break;
    case "powmod": bigcalc.startPowMod(); break;
    case "ce": bigcalc.clearEntry(); break;
    case "clear": bigcalc.clearAll(); break;
    case "back": bigcalc.backspace(); break;
    case "negate": bigcalc.toggleSign(); break;
    case "equals": {
      const { expression, result } = bigcalc.equals();
      const text = math.groupEntry(result.toString());
      setBigDisplay(text, math.groupEntry(expression));
      addHistory(math.groupEntry(expression), text);
      speakResult(text);
      return;
    }
    default: break;
  }
  displayBigint();
}

function memoryAction(command) {
  switch (command) {
    case "clear": standard.memoryClear(); break;
    case "recall": standard.memoryRecall(); break;
    case "add": standard.memoryAdd(); break;
    case "sub": standard.memorySubtract(); break;
    case "store": standard.memoryStore(); break;
    default: break;
  }
  saveSettings();
  if (state.mode === "standard") displayStandard();
  else if (state.mode === "memory") renderMemory();
  else updateProgrammerDisplay();
}

// ---- scientific expression entry -----------------------------------------

function appendScientific(text) {
  if (els.result.classList.contains("error")) sci.text = "";
  sci.text += text;
  setDisplay(sci.text || "0", "Press = to evaluate");
}

function scientificAction(command, extra) {
  switch (command) {
    case "insert":
      appendScientific(extra === "root" ? "^(1/)" : extra);
      break;
    case "func": {
      const mapped = math.functionForButton(extra, { inverse: sci.inverse, hyperbolic: sci.hyperbolic });
      if (mapped === "invert") appendScientific("1/(");
      else if (mapped === "x2") appendScientific("^2");
      else if (mapped === "cube") appendScientific("^3");
      else if (mapped === "cubeRoot") appendScientific("^(1/3)");
      else if (mapped === "ten") appendScientific("10^(");
      else if (mapped === "twoPowerX") appendScientific("2^(");
      else appendScientific(mapped + "(");
      break;
    }
    case "inverse":
      sci.inverse = !sci.inverse;
      setDisplay(sci.text || "0", `2nd ${sci.inverse ? "on" : "off"}`);
      break;
    case "hyperbolic":
      sci.hyperbolic = !sci.hyperbolic;
      setDisplay(sci.text || "0", `hyp ${sci.hyperbolic ? "on" : "off"}`);
      break;
    case "angle": {
      const order = ["deg", "rad", "grad"];
      sci.angle = order[(order.indexOf(sci.angle) + 1) % 3];
      math.angleMode = sci.angle;
      math.settings.angleMode = sci.angle;
      saveSettings();
      setDisplay(sci.text || "0", `Angles: ${sci.angle.toUpperCase()}`);
      break;
    }
    case "negate":
      appendScientific("(-)");
      break;
    case "decimal":
      appendScientific(".");
      break;
    case "back":
      sci.text = sci.text.slice(0, -1);
      setDisplay(sci.text || "0", "Press = to evaluate");
      break;
    case "ce":
      sci.text = "";
      setDisplay("0", "Press = to evaluate");
      break;
    case "clear":
      sci.text = "";
      math.answer = 0;
      setDisplay("0", "");
      break;
    case "equals": {
      const value = math.evaluate(sci.text, sci.angle);
      const formatted = math.format(value);
      const expression = `${sci.text} =`;
      setDisplay(formatted, expression);
      sci.text = formatted;
      addHistory(expression, formatted);
      speakResult(formatted);
      break;
    }
    default: break;
  }
}

// ---- programmer -----------------------------------------------------------

function pgDisplay(text) {
  if (pg.radix === 2) return text.replace(/(.{4})/g, "$1 ").trim();
  if (pg.radix === 16) return text.replace(/(.{4})/g, "$1 ").trim();
  if (math.settings.digitGrouping && pg.radix === 10) return math.groupEntry(text);
  return text;
}

function updateProgrammerDisplay(expression = pg.expression) {
  pg.expression = expression;
  const value = pgDisplay(pg.value);
  setDisplay(value, expression);
  for (const row of els.baseDisplay.querySelectorAll(".base-row")) {
    const radix = Number(row.dataset.radix);
    row.querySelector(".base-value").textContent = pgDisplay(engine.convert(pg.value, pg.radix, radix, pg.bits, pg.signed));
    row.classList.toggle("active", radix === pg.radix);
  }
  for (const chip of els.wordRow.querySelectorAll(".chip[data-bits]")) {
    chip.classList.toggle("active", Number(chip.dataset.bits) === pg.bits);
  }
  els.signedBtn.textContent = pg.signed ? "SIGNED" : "UNSIGNED";
  els.signedBtn.classList.toggle("active", pg.signed);
  renderBitPanel();
  renderKeypadIfNeeded();
  updateOpsDigitAvailability();
}

function renderKeypadIfNeeded() {
  if (state.mode !== "programmer") return;
  for (const button of els.keypad.querySelectorAll("button.key")) {
    const action = keypadActions[Number(button.dataset.index)]?.action || "";
    if (action.startsWith("pg:digit:") && "ABCDEF".includes(action.slice(9))) {
      button.classList.toggle("dim", pg.radix !== 16);
    }
  }
}

function renderBitPanel() {
  const { lo, hi } = engine.parts(pg.value, pg.radix, pg.bits);
  const buttons = [];
  for (let index = 0; index < pg.bits; ++index) {
    const bit = index < 32 ? (lo >>> index) & 1 : (hi >>> (index - 32)) & 1;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "bit" + (bit ? " on" : "");
    button.title = `Bit ${index} — tap to flip`;
    button.innerHTML = `${bit}<br><span class="bit-label">${index}</span>`;
    button.addEventListener("click", () => {
      pg.value = engine.bitFlip(pg.value, index, pg.radix, pg.bits, pg.signed);
      updateProgrammerDisplay();
    });
    buttons.push(button);
  }
  els.bitPanel.replaceChildren(...buttons);
}

function programmerDigit(digit) {
  const allowed = pg.radix === 16 ? 16 : pg.radix === 10 ? 10 : pg.radix === 8 ? 8 : 2;
  const value = parseInt(digit, 16);
  if (!Number.isFinite(value) || value >= allowed) return;
  if (pg.waiting || pg.value === "0") pg.value = digit;
  else pg.value += digit;
  pg.value = engine.convert(pg.value, pg.radix, pg.radix, pg.bits, pg.signed);
  pg.waiting = false;
  if (pg.pending) pg.expression = `${pg.accumulator} ${pg.pendingLabel || pg.pending}`;
  updateProgrammerDisplay();
}

function programmerAction(command, extra) {
  switch (command) {
    case "digit":
      programmerDigit(extra);
      break;
    case "binary": {
      const op = Number(extra);
      // A pending shift/rotate has its own operand entry; discard it when a
      // plain binary operator is chosen instead.
      if (typeof pg.pending === "object") pg.pending = null;
      if (pg.pending !== null && !pg.waiting) {
        pg.accumulator = engine.binary(pg.pending, pg.accumulator, pg.value, pg.radix, pg.bits, pg.signed);
        pg.value = pg.accumulator;
      } else {
        pg.accumulator = pg.value;
      }
      pg.pending = op;
      pg.pendingLabel = { 0: "+", 1: "−", 2: "×", 3: "÷", 4: "mod", 5: "AND", 6: "OR", 7: "XOR", 8: "NAND", 9: "NOR", 10: "MIN", 11: "MAX" }[op];
      pg.waiting = true;
      updateProgrammerDisplay(`${pg.accumulator} ${pg.pendingLabel}`);
      break;
    }
    case "unary": {
      pg.value = engine.unary(Number(extra), pg.value, pg.radix, pg.radix, pg.bits, pg.signed);
      pg.waiting = false;
      updateProgrammerDisplay();
      break;
    }
    case "shift": {
      const op = Number(extra);
      pg.pending = { type: "shift", op };
      pg.pendingLabel = ["Lsh", "Rsh", "SAR", "Rol", "Ror"][op];
      pg.accumulator = pg.value;
      pg.value = "0";
      pg.waiting = true;
      updateProgrammerDisplay(`${pg.accumulator} ${pg.pendingLabel}`);
      break;
    }
    case "shiftc": {
      const op = Number(extra);
      pg.pending = { type: "rotateCarry", op };
      pg.pendingLabel = op === 0 ? "RolC" : "RorC";
      pg.accumulator = pg.value;
      pg.value = "0";
      pg.waiting = true;
      updateProgrammerDisplay(`${pg.accumulator} ${pg.pendingLabel}`);
      break;
    }
    case "equals": {
      let result;
      let expression;
      if (pg.pending && typeof pg.pending === "object") {
        const count = engine.parseNumber(engine.convert(pg.value, pg.radix, 10, pg.bits, false));
        if (pg.pending.type === "shift") {
          result = engine.shift(pg.pending.op, pg.accumulator, count, pg.radix, pg.bits, pg.signed);
        } else {
          const rotated = engine.rotateCarry(pg.pending.op, pg.accumulator, count, pg.radix, pg.bits, pg.signed, pg.carry);
          result = rotated.text;
          pg.carry = rotated.carry;
        }
        expression = `${pg.accumulator} ${pg.pendingLabel} ${pg.value} =`;
      } else if (pg.pending !== null) {
        result = engine.binary(pg.pending, pg.accumulator, pg.value, pg.radix, pg.bits, pg.signed);
        expression = `${pg.accumulator} ${pg.pendingLabel} ${pg.value} =`;
      } else {
        result = pg.value;
        expression = `${pg.value} =`;
      }
      pg.value = result;
      pg.accumulator = result;
      pg.pending = null;
      pg.pendingLabel = "";
      pg.waiting = true;
      updateProgrammerDisplay(expression);
      addHistory(expression, result);
      speakResult(result);
      break;
    }
    case "negate":
      pg.value = engine.unary(1, pg.value, pg.radix, pg.radix, pg.bits, pg.signed);
      updateProgrammerDisplay();
      break;
    case "back":
      pg.value = pg.value.length > 1 ? pg.value.slice(0, -1) : "0";
      updateProgrammerDisplay();
      break;
    case "ce":
      pg.value = "0";
      pg.waiting = true;
      updateProgrammerDisplay("");
      break;
    case "clear":
      pg.value = "0";
      pg.accumulator = "0";
      pg.pending = null;
      pg.waiting = true;
      pg.carry = 0;
      updateProgrammerDisplay("");
      break;
    default: break;
  }
}

function setRadix(radix) {
  if (radix === pg.radix) return;
  pg.value = engine.convert(pg.value, pg.radix, radix, pg.bits, pg.signed);
  pg.accumulator = engine.convert(pg.accumulator, pg.radix, radix, pg.bits, pg.signed);
  pg.radix = radix;
  updateProgrammerDisplay();
}

function setWordSize(bits) {
  pg.value = engine.convert(pg.value, pg.radix, pg.radix, bits, pg.signed);
  pg.accumulator = engine.convert(pg.accumulator, pg.radix, pg.radix, bits, pg.signed);
  pg.bits = bits;
  updateProgrammerDisplay();
}

els.baseDisplay.addEventListener("click", (event) => {
  const row = event.target.closest(".base-row");
  if (row) setRadix(Number(row.dataset.radix));
});

els.wordRow.addEventListener("click", (event) => {
  const chip = event.target.closest(".chip[data-bits]");
  if (chip) setWordSize(Number(chip.dataset.bits));
});

els.signedBtn.addEventListener("click", () => {
  pg.signed = !pg.signed;
  updateProgrammerDisplay();
});

// ---------------------------------------------------------------------------
// Date Calculation
// ---------------------------------------------------------------------------

function updateDate() {
  if (!els.dateFrom.value) {
    const today = datecalc.today();
    const iso = (d) => `${d.year}-${String(d.month).padStart(2, "0")}-${String(d.day).padStart(2, "0")}`;
    els.dateFrom.value = iso(today);
    els.dateTo.value = iso(today);
    els.dateAddBase.value = iso(today);
  }
  try {
    if (state.date.mode === "difference") {
      const from = parseISODay(els.dateFrom.value);
      const to = parseISODay(els.dateTo.value);
      els.dateDiffResult.textContent = datecalc.formatDifference(datecalc.difference(from, to));
    } else {
      const base = parseISODay(els.dateAddBase.value);
      const result = datecalc.addToDate(base, {
        years: clampOffset(els.dateYears.value),
        months: clampOffset(els.dateMonths.value),
        days: clampOffset(els.dateDays.value),
        sign: state.date.sign,
      });
      els.dateAddResult.textContent = datecalc.formatDate(result);
    }
  } catch (error) {
    const target = state.date.mode === "difference" ? els.dateDiffResult : els.dateAddResult;
    target.textContent = "Date out of Bound";
  }
}

function parseISODay(value) {
  const [year, month, day] = value.split("-").map(Number);
  return { year, month, day };
}

function clampOffset(value) {
  const number = Number(value);
  return Math.max(0, Math.min(999, Number.isFinite(number) ? Math.trunc(number) : 0));
}

els.dateMode.addEventListener("click", (event) => {
  const button = event.target.closest(".seg");
  if (!button) return;
  state.date.mode = button.dataset.dateMode;
  for (const seg of els.dateMode.querySelectorAll(".seg")) seg.classList.toggle("active", seg === button);
  els.dateDiff.hidden = state.date.mode !== "difference";
  els.dateAdd.hidden = state.date.mode !== "add";
  updateDate();
});

els.dateSign.addEventListener("click", (event) => {
  const button = event.target.closest(".seg");
  if (!button) return;
  state.date.sign = Number(button.dataset.sign);
  for (const seg of els.dateSign.querySelectorAll(".seg")) seg.classList.toggle("active", seg === button);
  updateDate();
});

for (const input of [els.dateFrom, els.dateTo, els.dateAddBase, els.dateYears, els.dateMonths, els.dateDays]) {
  input.addEventListener("input", updateDate);
}

// ---------------------------------------------------------------------------
// Converter
// ---------------------------------------------------------------------------

function populateConverter() {
  // Currency rates go stale offline, so the visible unit converter omits it.
  const categories = units.allCategories().filter((category) => category.id !== "currency");
  els.convCategory.replaceChildren(...categories.map((category) => {
    const option = document.createElement("option");
    option.value = category.id;
    option.textContent = category.name;
    return option;
  }));
  els.convCategory.value = state.converter.category;
  populateUnits();
}

function populateUnits() {
  const category = units.categoryById(els.convCategory.value);
  state.converter.category = category.id;
  const makeOptions = () => category.units.map((unit, index) => {
    const option = document.createElement("option");
    option.value = String(index);
    option.textContent = `${unit.name} (${unit.abbr})`;
    return option;
  });
  els.convFrom.replaceChildren(...makeOptions());
  els.convTo.replaceChildren(...makeOptions());
  if (category.units.length > 1) els.convTo.selectedIndex = 1;
  updateConverter();
}

function parseConverterInput() {
  const text = String(els.convValue.value).replace(/,/g, "");
  if (engine.ready) {
    try { return engine.parseNumber(text); }
    catch { return Number(text); }
  }
  return Number(text);
}

function updateConverter() {
  const category = units.categoryById(els.convCategory.value);
  const from = category.units[Number(els.convFrom.value)];
  const to = category.units[Number(els.convTo.value)];
  const value = parseConverterInput();
  if (!Number.isFinite(value) || (!units.supportsNegative(category.id) && value < 0)) {
    els.convResult.textContent = "Invalid input";
    els.convAll.replaceChildren();
    return;
  }
  let result;
  try { result = units.convert(value, from, to); }
  catch { result = NaN; }
  if (!Number.isFinite(result)) {
    els.convResult.textContent = "Invalid input";
    els.convAll.replaceChildren();
    return;
  }
  els.convResult.textContent = `${math.format(result)} ${to.abbr}`;
  const rows = [];
  for (const unit of category.units) {
    if (unit === from) continue;
    const converted = units.convert(value, from, unit);
    if (!Number.isFinite(converted)) continue;
    const row = document.createElement("div");
    row.className = "conv-row";
    const label = document.createElement("span");
    label.textContent = unit.name + (unit.fun ? " (about)" : "");
    const amount = document.createElement("span");
    amount.textContent = `${math.format(converted)} ${unit.abbr}`;
    row.append(label, amount);
    rows.push(row);
  }
  els.convAll.replaceChildren(...rows);
}

els.convCategory.addEventListener("change", populateUnits);
els.convFrom.addEventListener("change", updateConverter);
els.convTo.addEventListener("change", updateConverter);
els.convValue.addEventListener("input", updateConverter);
els.convSwap.addEventListener("click", () => {
  const from = els.convFrom.selectedIndex;
  els.convFrom.selectedIndex = els.convTo.selectedIndex;
  els.convTo.selectedIndex = from;
  updateConverter();
});

// ---------------------------------------------------------------------------
// Rational trigonometry
// ---------------------------------------------------------------------------

function ratNumber(input) {
  const text = String(input.value).replace(/,/g, "");
  if (engine.ready) {
    try { return engine.parseNumber(text); }
    catch { /* fall through to JS parsing */ }
  }
  return Number(text);
}

function fmt(value) {
  return typeof value === "number" && Number.isFinite(value) ? math.format(value) : String(value);
}

function localizeRationalError(message) {
  if (state.language !== "zh") return message;
  return String(message).replace(/quadrance/gi, "方距").replace(/spread/gi, "分散");
}

function updateRational() {
  const view = state.rational.view;
  try {
    if (view === "vector") {
      const p1 = { x: ratNumber(els.rvX1), y: ratNumber(els.rvY1) };
      const p2 = { x: ratNumber(els.rvX2), y: ratNumber(els.rvY2) };
      const vector = { x: p2.x - p1.x, y: p2.y - p1.y };
      const Q = rational.quadrance(p1, p2);
      const spreadX = Q === 0 ? NaN : vector.y * vector.y / Q;
      const spreadY = Q === 0 ? NaN : vector.x * vector.x / Q;
      const angle = rational.angleFromSpread(spreadX);
      els.rvResult.textContent =
        `Q = ${fmt(Q)}   d = ${fmt(Math.sqrt(Q))}\n` +
        `spread to x-axis = ${fmt(spreadX)}  (${fmt(angle)}°)\n` +
        `spread to y-axis = ${fmt(spreadY)}`;
      const colors = rational.coloredSpreads(vector.x, vector.y);
      const rows = [
        [tr("ratBlueQ"), fmt(colors.q)],
        [tr("ratBlueSpread"), fmt(colors.blue)],
        [tr("ratRedQ"), fmt(colors.redQ)],
        [tr("ratRedSpread"), fmt(colors.red)],
        [tr("ratGreenQ"), fmt(colors.greenQ)],
        [tr("ratGreenSpread"), fmt(colors.green)],
        [tr("ratSpreadGeneral"), fmt(rational.spread(vector, { x: 1, y: 1 }))],
      ];
      els.rvColors.replaceChildren(...rows.map(([label, value]) => {
        const row = document.createElement("div");
        row.className = "conv-row";
        const name = document.createElement("span");
        name.textContent = label;
        const amount = document.createElement("span");
        amount.textContent = value;
        row.append(name, amount);
        return row;
      }));
    } else if (view === "triangle") {
      const Q1 = ratNumber(els.rtQ1);
      const Q2 = ratNumber(els.rtQ2);
      const Q3 = ratNumber(els.rtQ3);
      const triangle = rational.triangleFromQuadrances(Q1, Q2, Q3);
      els.rtResult.textContent =
        `s₁ = ${fmt(triangle.s1)} (${fmt(rational.angleFromSpread(triangle.s1))}°)\n` +
        `s₂ = ${fmt(triangle.s2)} (${fmt(rational.angleFromSpread(triangle.s2))}°)\n` +
        `s₃ = ${fmt(triangle.s3)} (${fmt(rational.angleFromSpread(triangle.s3))}°)\n` +
        `quadrea A = ${fmt(triangle.A)}`;
    } else {
      const distanceToBase = ratNumber(els.rhDistance);
      const angle = ratNumber(els.rhAngle);
      const spread = rational.spreadFromAngle(angle, "deg");
      const heightQ = rational.heightQuadrance(distanceToBase * distanceToBase, spread);
      els.rhResult.textContent =
        `${tr("ratSpreadS")} = ${fmt(spread)}\n` +
        `${tr("ratHeightQ")} = ${fmt(heightQ)} m²\n` +
        `${tr("ratHeight")} = ${fmt(Math.sqrt(heightQ))} m\n` +
        `${tr("ratSlopeQ")} = ${fmt(distanceToBase * distanceToBase + heightQ)} m²`;
      const base = ratNumber(els.rhBase);
      const sA = ratNumber(els.rhSA);
      const sB = ratNumber(els.rhSB);
      const height = rational.heightFromTwoStations(base, sA, sB);
      els.rhTwoResult.textContent =
        `${tr("ratTwoHeight")} = ${fmt(height)} m\n` +
        `${tr("ratHeightQuadrance")} = ${fmt(height * height)} m²`;
    }
  } catch (error) {
    const target = view === "vector" ? els.rvResult : view === "triangle" ? els.rtResult : els.rhResult;
    target.textContent = localizeRationalError(error.message || "Invalid input");
  }
}

els.ratMode.addEventListener("click", (event) => {
  const button = event.target.closest(".seg");
  if (!button) return;
  state.rational.view = button.dataset.rat;
  for (const seg of els.ratMode.querySelectorAll(".seg")) seg.classList.toggle("active", seg === button);
  els.ratVector.hidden = state.rational.view !== "vector";
  els.ratTriangle.hidden = state.rational.view !== "triangle";
  els.ratHeight.hidden = state.rational.view !== "height";
  updateRational();
});

for (const input of [els.rvX1, els.rvY1, els.rvX2, els.rvY2, els.rtQ1, els.rtQ2,
  els.rtQ3, els.rhDistance, els.rhAngle, els.rhBase, els.rhSA, els.rhSB]) {
  input.addEventListener("input", updateRational);
}

// ---------------------------------------------------------------------------
// Mulshift constant generator
// ---------------------------------------------------------------------------

function updateMulshift() {
  try {
    const bits = Number(els.msBits.value);
    const divisor = els.msDiv.value.trim();
    if (!/^\d+$/.test(divisor) || BigInt(divisor) <= 0n) throw new Error("divisor must be a positive integer");
    const extra = els.msShift.value.trim() === "" ? null : Number(els.msShift.value.trim());
    const result = mulshift.findMulshift({ bits, divisor, extraShift: extra });
    els.msResult.textContent =
      `M = ${result.multiplier} (0x${result.multiplier.toString(16).toUpperCase()})\n` +
      `k = ${result.k}   ${result.powerOfTwo ? "exact shift" : `extra shift s = ${result.s}`}\n` +
      `${result.formula}\n` +
      `verified ${result.verification.checked} samples, worst error ${result.verification.worst}`;
    const rows = mulshift.sampleTable(result.multiplier, result.k, divisor, bits).map((sample) => {
      const row = document.createElement("div");
      row.className = "conv-row";
      const label = document.createElement("span");
      label.textContent = `x = ${sample.x}`;
      const value = document.createElement("span");
      value.textContent = `${sample.actual} / ${sample.expected}`;
      row.append(label, value);
      return row;
    });
    els.msTable.replaceChildren(...rows);
    els.msCode.textContent = mulshift.cppSnippet(result, divisor);
  } catch (error) {
    els.msResult.textContent = error.message || "Invalid input";
    els.msTable.replaceChildren();
    els.msCode.textContent = "";
  }
}

els.msCompute.addEventListener("click", updateMulshift);
for (const input of [els.msBits, els.msDiv, els.msShift]) {
  input.addEventListener("input", updateMulshift);
}

// ---------------------------------------------------------------------------
// Body Mass Index
// ---------------------------------------------------------------------------

function parseFormNumber(input) {
  const text = String(input.value).replace(/,/g, "").trim();
  if (engine.ready) {
    try { return engine.parseNumber(text); }
    catch { /* fall through to JS parsing */ }
  }
  return Number(text);
}

const BMI_CATEGORY_KEYS = {
  underweight: "catUnderweight", normal: "catNormal",
  overweight: "catOverweight", obese: "catObese",
};

function updateBmi() {
  els.bmiMetric.hidden = state.bmi.system !== "metric";
  els.bmiImperial.hidden = state.bmi.system !== "imperial";
  for (const seg of els.bmiSystem.querySelectorAll(".seg")) {
    seg.classList.toggle("active", seg.dataset.bmi === state.bmi.system);
  }
  try {
    const result = state.bmi.system === "imperial"
      ? bmi.analyze({ system: "imperial", weight: parseFormNumber(els.bmiWeightLb),
        height: parseFormNumber(els.bmiHeightFt), inches: parseFormNumber(els.bmiInches) })
      : bmi.analyze({ system: "metric", weight: parseFormNumber(els.bmiWeight),
        height: parseFormNumber(els.bmiHeightCm) });
    const unit = state.bmi.system === "imperial" ? "lb" : "kg";
    els.bmiResult.textContent =
      `${tr("bmiValue")}: ${fmt(result.value)}\n` +
      `${tr("bmiCategory")}: ${tr(BMI_CATEGORY_KEYS[result.category.key])}\n` +
      `${tr("bmiHealthy")}: ${fmt(result.range.low)}–${fmt(result.range.high)} ${unit}\n` +
      `${tr("bmiTarget")}: ${fmt(result.target)} ${unit}`;
    els.bmiMarker.hidden = false;
    els.bmiMarker.style.left = `${result.percent}%`;
    els.bmiMarker.classList.remove("underweight", "normal", "overweight", "obese");
    els.bmiMarker.classList.add(result.category.key);
  } catch (error) {
    els.bmiResult.textContent = error.message || "Invalid input";
    els.bmiMarker.hidden = true;
  }
  const bands = bmi.CATEGORIES.map((category) => {
    const to = Number.isFinite(category.to) ? fmt(category.to) : "40+";
    return [tr(BMI_CATEGORY_KEYS[category.key]), `${category.from}–${to}`];
  });
  els.bmiBands.replaceChildren(...bands.map(([label, value]) => {
    const row = document.createElement("div");
    row.className = "conv-row";
    const name = document.createElement("span");
    name.textContent = label;
    const amount = document.createElement("span");
    amount.textContent = value;
    row.append(name, amount);
    return row;
  }));
}

els.bmiSystem.addEventListener("click", (event) => {
  const seg = event.target.closest(".seg");
  if (!seg) return;
  state.bmi.system = seg.dataset.bmi;
  updateBmi();
});
for (const input of [els.bmiWeight, els.bmiHeightCm, els.bmiWeightLb, els.bmiHeightFt, els.bmiInches]) {
  input.addEventListener("input", updateBmi);
}

// ---------------------------------------------------------------------------
// Distilled water machine vs bottled water
// ---------------------------------------------------------------------------

const money = (value) => {
  if (!Number.isFinite(value)) return String(value);
  return new Intl.NumberFormat("en-US", {
    style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 4,
  }).format(value);
};

function waterInputs() {
  return {
    hoursPerCycle: parseFormNumber(els.waterHours),
    litersPerCycle: parseFormNumber(els.waterLiters),
    powerW: parseFormNumber(els.waterPower),
    pricePerKwh: parseFormNumber(els.waterPrice),
    bottleMl: parseFormNumber(els.waterBottleMl),
    bottlePrice: parseFormNumber(els.waterBottlePrice),
    dailyLiters: parseFormNumber(els.waterDaily),
    machinePrice: parseFormNumber(els.waterMachine),
    cleanupPrice: parseFormNumber(els.waterCleanup),
    cleanupMonths: parseFormNumber(els.waterLifetime),
    daysPerMonth: parseFormNumber(els.waterDaysMonth),
  };
}

function updateWater() {
  try {
    const r = distilled.analyze(waterInputs());
    els.waterResult.textContent =
      `${tr("waterCostLiter")}: ${money(r.costPerLiter)}\n` +
      `${tr("waterCostBottle")}: ${money(r.costPerBottle)}\n` +
      `${tr("waterBottledBottle")}: ${money(r.bottledPerBottle)} · ` +
      `${tr(r.cheaper ? "waterCheaper" : "waterNotCheaper")}`;
    const rows = [
      [tr("waterEnergyCycle"), `${fmt(r.kwhPerCycle)} kWh`],
      [tr("waterEnergyLiter"), `${fmt(r.kwhPerLiter)} kWh`],
      [tr("waterMinutesLiter"), `${fmt(r.minutesPerLiter)} min`],
      [tr("waterCostCycle"), money(r.costPerCycle)],
      [tr("waterElectricityMonth"), money(r.electricityPerMonth)],
      [tr("waterMachineMonth"), money(r.machinePerMonth)],
      [tr("waterCleanupMonth"), money(r.cleanupPerMonth)],
      [tr("waterMonthlyTotal"), money(r.monthlyTotal)],
      [tr("waterLitersMonth"), `${fmt(r.litersPerMonth)} L`],
      [tr("waterCostLiter"), money(r.costPerLiter)],
      [tr("waterCostBottle"), `${money(r.costPerBottle)} / ${fmt(r.bottleMl)} mL`],
      [tr("waterBottledLiter"), money(r.bottledPerLiter)],
      [tr("waterBottledBottle"), `${money(r.bottledPerBottle)} / ${fmt(r.bottleMl)} mL`],
      [tr("waterSavingLiter"), money(r.savingPerLiter)],
      [tr("waterSavingBottle"), money(r.savingPerBottle)],
      [tr("waterDailySaving"), money(r.dailySaving)],
      [tr("waterMonthlySaving"), money(r.monthlySaving)],
      [tr("waterYearlySaving"), money(r.yearlySaving)],
      [tr("waterRatio"), `${fmt(r.ratio)}×`],
      [tr("waterHeatMonth"), `${fmt(r.heatPerMonth)} kWh`],
      [tr("waterBreakEven"), r.paybackLiters === null
        ? "—" : `${fmt(r.paybackLiters)} L / ${fmt(r.paybackMonths)} mo`],
      [tr("waterUsage"), `${fmt(r.dailyHours)} h / ${fmt(r.cyclesPerDay)}`],
    ];
    els.waterRows.replaceChildren(...rows.map(([label, value]) => {
      const row = document.createElement("div");
      row.className = "conv-row";
      const name = document.createElement("span");
      name.textContent = label;
      const amount = document.createElement("span");
      amount.textContent = value;
      row.append(name, amount);
      return row;
    }));
  } catch (error) {
    els.waterResult.textContent = error.message || "Invalid input";
    els.waterRows.replaceChildren();
  }
}

function updateRo() {
  try {
    const r = distilled.analyzeRO({
      ...waterInputs(),
      roMachinePrice: parseFormNumber(els.roMachinePrice),
      roMachineMonths: parseFormNumber(els.roMachineMonths),
      roMembranePrice: parseFormNumber(els.roMembranePrice),
      roMembraneMonths: parseFormNumber(els.roMembraneMonths),
      roWasteRatio: parseFormNumber(els.roWasteRatio),
      roTapPricePer1000L: parseFormNumber(els.roTapPrice),
      roElectricityPerMonth: parseFormNumber(els.roElectricity),
    });
    els.roResult.textContent =
      `${tr("roPerLiter")}: ${money(r.perLiter)}\n` +
      `${tr("roVsDistilled")}: ${money(r.vsDistilledPerLiter)}\n` +
      `${tr(r.cheaperThanDistilled ? "roCheaper" : "roNotCheaper")}`;
    const rows = [
      [tr("roMachineMonth"), money(r.machinePerMonth)],
      [tr("roMembraneMonth"), money(r.membranePerMonth)],
      [tr("roTapMonth"), money(r.tapPerMonth)],
      [tr("roWasteMonth"), `${fmt(r.wasteLitersPerMonth)} L`],
      [tr("roElectricity"), money(r.electricityPerMonth)],
      [tr("roTotalMonth"), money(r.totalPerMonth)],
      [tr("roPerLiter"), money(r.perLiter)],
      [tr("roPerBottle"), `${money(r.perBottle)} / ${fmt(r.bottleMl)} mL`],
      [tr("roVsDistilled"), money(r.vsDistilledPerLiter)],
      [tr("roVsBottled"), money(r.vsBottledPerLiter)],
    ];
    els.roRows.replaceChildren(...rows.map(([label, value]) => {
      const row = document.createElement("div");
      row.className = "conv-row";
      const name = document.createElement("span");
      name.textContent = label;
      const amount = document.createElement("span");
      amount.textContent = value;
      row.append(name, amount);
      return row;
    }));
  } catch (error) {
    els.roResult.textContent = error.message || "Invalid input";
    els.roRows.replaceChildren();
  }
}

function refreshWater() {
  updateWater();
  updateRo();
}

for (const input of [els.waterHours, els.waterLiters, els.waterPower, els.waterPrice,
  els.waterBottleMl, els.waterBottlePrice, els.waterDaily, els.waterMachine,
  els.waterCleanup, els.waterLifetime, els.waterDaysMonth]) {
  input.addEventListener("input", refreshWater);
}
for (const input of [els.roMachinePrice, els.roMachineMonths, els.roMembranePrice,
  els.roMembraneMonths, els.roWasteRatio, els.roTapPrice, els.roElectricity]) {
  input.addEventListener("input", updateRo);
}

// ---------------------------------------------------------------------------
// Dollar-cost averaging vs one-time investment
// ---------------------------------------------------------------------------

function dcaResultRows(section) {
  return [
    [tr("dcaPrincipal"), money(section.principal)],
    [tr("dcaFinalPreTax"), money(section.finalPreTax)],
    [tr("dcaGain"), money(section.gain)],
    [tr("dcaTax"), money(section.tax)],
    [tr("dcaFinalAfterTax"), money(section.afterTax)],
    [tr("dcaEffective"), `${fmt(section.effective * 100)} %`],
  ];
}

function renderDcaRows(target, rows) {
  target.replaceChildren(...rows.map(([label, value]) => {
    const row = document.createElement("div");
    row.className = "conv-row";
    const name = document.createElement("span");
    name.textContent = label;
    const amount = document.createElement("span");
    amount.textContent = value;
    row.append(name, amount);
    return row;
  }));
}

function updateDca() {
  try {
    const r = dca.analyze({
      total: parseFormNumber(els.dcaTotal),
      months: parseFormNumber(els.dcaMonths),
      periodsPerYear: Number(els.dcaFreq.value),
      annualReturnPct: parseFormNumber(els.dcaReturn),
      taxRatePct: parseFormNumber(els.dcaTaxRate),
    });
    const lumpRows = dcaResultRows(r.lump);
    const dcaRowsList = dcaResultRows(r.dca);
    dcaRowsList.splice(1, 0, [tr("dcaContribution"), money(r.contribution)]);
    renderDcaRows(els.dcaLumpRows, lumpRows);
    renderDcaRows(els.dcaDcaRows, dcaRowsList);
    const verdict = tr(r.winner === "lump" ? "dcaLumpAhead" : r.winner === "dca" ? "dcaDcaAhead" : "dcaEqual");
    els.dcaResult.textContent = `${tr("dcaCompare")}: ${money(r.difference)}\n${verdict}`;
  } catch (error) {
    els.dcaResult.textContent = error.message || "Invalid input";
    els.dcaLumpRows.replaceChildren();
    els.dcaDcaRows.replaceChildren();
  }
}

for (const input of [els.dcaTotal, els.dcaMonths, els.dcaReturn, els.dcaTaxRate]) {
  input.addEventListener("input", updateDca);
}
els.dcaFreq.addEventListener("change", updateDca);

// ---------------------------------------------------------------------------
// Settings events, chrome, keyboard, service worker
// ---------------------------------------------------------------------------

els.menuBtn.addEventListener("click", () => {
  if (els.drawer.classList.contains("open")) closeDrawer();
  else openDrawer();
});
els.scrim.addEventListener("click", closeDrawer);
for (const button of els.drawer.querySelectorAll(".nav-item")) {
  button.addEventListener("click", () => setMode(button.dataset.mode));
}
els.historyBtn.addEventListener("click", () => setMode("history"));
els.memoryBtn.addEventListener("click", () => setMode("memory"));
els.memBar.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-memory]");
  if (!button) return;
  if (button.dataset.memory === "list") setMode("memory");
  else memoryAction(button.dataset.memory);
});

function toggleTTS() {
  state.tts = !state.tts;
  syncTTS();
  saveSettings();
  if (state.tts) speakResult(els.result.textContent);
}

els.ttsBtn.addEventListener("click", toggleTTS);
els.setTTS.addEventListener("change", toggleTTS);

function toggleGrouping() {
  math.settings.digitGrouping = !math.settings.digitGrouping;
  syncGroupButton();
  els.setGrouping.checked = math.settings.digitGrouping;
  saveSettings();
  refreshDisplays();
}

els.groupBtn.addEventListener("click", toggleGrouping);
els.biGroupBtn.addEventListener("click", toggleGrouping);

els.themeBtn.addEventListener("click", () => {
  state.theme = resolvedTheme() === "dark" ? "light" : "dark";
  applyTheme();
  saveSettings();
});

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    els.status.textContent = "Copied result";
    return true;
  } catch {
    els.status.textContent = "Copy is unavailable in this context";
    return false;
  }
}

async function copyResultElement(element) {
  if (await copyText(element.textContent)) {
    element.classList.add("copied");
    setTimeout(() => element.classList.remove("copied"), 600);
  }
}

els.copyBtn.addEventListener("click", () => copyResultElement(els.result));
// Every computed result is tappable; keyboard users get Enter/Space as well.
for (const element of document.querySelectorAll(".result, .date-result")) {
  if (!element.hasAttribute("tabindex")) element.setAttribute("tabindex", "0");
  element.title = "Tap to copy result";
  element.addEventListener("click", () => copyResultElement(element));
  element.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      event.stopPropagation();
      copyResultElement(element);
    }
  });
}

els.clearHistory.addEventListener("click", () => {
  state.history = [];
  saveSettings();
  renderHistory();
});
els.clearMemory.addEventListener("click", () => {
  standard.memoryClear();
  saveSettings();
  renderMemory();
});

els.setTheme.addEventListener("change", () => {
  state.theme = els.setTheme.value;
  applyTheme();
  saveSettings();
});
els.setLang.addEventListener("change", () => {
  state.language = els.setLang.value === "zh" ? "zh" : "en";
  saveSettings();
  refreshDisplays();
});
els.setPrecision.addEventListener("change", () => {
  math.settings.decimalPlaces = Number(els.setPrecision.value);
  saveSettings();
  refreshDisplays();
});
els.setGrouping.addEventListener("change", () => {
  math.settings.digitGrouping = els.setGrouping.checked;
  saveSettings();
  refreshDisplays();
});
els.setGroupSep.addEventListener("change", () => {
  math.settings.groupSeparator = els.setGroupSep.value;
  saveSettings();
  refreshDisplays();
});
els.setDecimalSep.addEventListener("change", () => {
  math.settings.decimalSeparator = els.setDecimalSep.value;
  saveSettings();
  refreshDisplays();
});
els.setAngle.addEventListener("change", () => {
  sci.angle = els.setAngle.value;
  math.angleMode = sci.angle;
  saveSettings();
});

function refreshDisplays() {
  if (["standard", "scientific", "programmer"].includes(state.mode)) setMode(state.mode);
  if (state.mode === "converter" || state.mode === "units") updateConverter();
  if (state.mode === "bigint") displayBigint();
  if (state.mode === "bmi") updateBmi();
  if (state.mode === "water") refreshWater();
  if (state.mode === "dca") updateDca();
}

document.addEventListener("keydown", (event) => {
  if (event.target.matches("input, select, textarea")) return;
  if (event.ctrlKey || event.metaKey) {
    const key = event.key.toLowerCase();
    if (key === "h") { event.preventDefault(); setMode("history"); }
    else if (key === "m") { event.preventDefault(); setMode("memory"); }
    else if (key === "l") { event.preventDefault(); standard.memoryClear(); refreshDisplays(); }
    else if (key === "e") { event.preventDefault(); setMode("date"); }
    return;
  }
  if (event.altKey) {
    const modes = { "1": "standard", "2": "scientific", "4": "programmer", "5": "date", "6": "bigint", "7": "units" };
    if (modes[event.key]) {
      event.preventDefault();
      setMode(modes[event.key]);
    }
    return;
  }
  const key = event.key;
  if (/^[0-9]$/.test(key)) {
    runAction(state.mode === "programmer" ? `pg:digit:${key}` : `digit:${key}`);
    event.preventDefault();
    return;
  }
  if (state.mode === "bigint" && key === "^") {
    runAction("bi:op:^"); event.preventDefault(); return;
  }
  if (state.mode === "bigint" && key.toLowerCase() === "p") {
    runAction("bi:powmod"); event.preventDefault(); return;
  }
  if ("+-*/".includes(key)) {
    const op = { "+": "+", "-": "-", "*": "*", "/": "/" }[key];
    if (state.mode === "standard") standardAction("op", op);
    else if (state.mode === "scientific") appendScientific(op);
    else if (state.mode === "bigint") runAction(`bi:op:${op}`);
    else runAction(`pg:binary:${ { "+": 0, "-": 1, "*": 2, "/": 3 }[op] }`);
    event.preventDefault();
    return;
  }
  if (key === "=" || key === "Enter") {
    if (state.mode === "standard") runAction("std:equals");
    else if (state.mode === "scientific") runAction("sci:equals");
    else if (state.mode === "bigint") runAction("bi:equals");
    else if (state.mode === "programmer") runAction("pg:equals");
    event.preventDefault();
    return;
  }
  if (key === "Backspace") {
    runAction(state.mode === "programmer" ? "pg:back" : state.mode === "bigint" ? "bi:back" : "sci:back");
    event.preventDefault(); return;
  }
  if (key === "Delete") {
    runAction(state.mode === "programmer" ? "pg:ce" : state.mode === "bigint" ? "bi:ce" : "sci:ce");
    event.preventDefault(); return;
  }
  if (key === "Escape") { closeDrawer(); return; }
  if (key === "%") {
    if (state.mode === "standard") runAction("std:percent");
    else if (state.mode === "programmer") runAction("pg:binary:4");
    else if (state.mode === "bigint") runAction("bi:op:mod");
    else appendScientific("%");
    event.preventDefault();
    return;
  }
  if (/^[a-fA-F]$/.test(key) && state.mode === "programmer") {
    programmerDigit(key.toUpperCase());
    event.preventDefault();
    return;
  }
  if (key === "F9") {
    runAction(state.mode === "programmer" ? "pg:negate" : state.mode === "bigint" ? "bi:negate" : "std:negate");
    event.preventDefault(); return;
  }
  if (key === "F2") { setWordSize(64); event.preventDefault(); return; }
  if (key === "F3") { setWordSize(32); event.preventDefault(); return; }
  if (key === "F4") { setWordSize(16); event.preventDefault(); return; }
  if (key === "F12") { setWordSize(8); event.preventDefault(); return; }
  if (key === "F5") { setRadix(16); event.preventDefault(); return; }
  if (key === "F6") { setRadix(10); event.preventDefault(); return; }
  if (key === "F7") { setRadix(8); event.preventDefault(); return; }
  if (key === "F8") { setRadix(2); event.preventDefault(); return; }
  if (state.mode === "scientific") {
    const shortcuts = {
      s: "sin", o: "cos", t: "tan", l: "log", n: "ln", q: "x2", "@": "sqrt",
      r: "invert", p: "ten", y: "pow", "!": "fact", "|": "abs", "[": "floor",
      "]": "ceil", x: "exp",
    };
    const lower = key.length === 1 ? key.toLowerCase() : key;
    if (shortcuts[lower]) {
      runAction(`sci:func:${shortcuts[lower]}`);
      event.preventDefault();
    }
  }
});

window.matchMedia("(prefers-color-scheme: light)").addEventListener?.("change", applyTheme);

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event;
  els.status.textContent = "Installable — use your browser menu to add to home screen";
});

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch(() => { /* offline still works without SW */ });
}

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------

async function boot() {
  loadSettings();
  applyTheme();
  syncSettingsUI();
  populateConverter();
  setMode("standard");
  try {
    const version = await engine.init("calculator.wasm?v=20261127170335");
    els.status.textContent = `wasm v${version} · C++26 bit engine · fast_io floating point · offline ready`;
    if (installPrompt) els.status.textContent += " · installable";
    refreshDisplays();
  } catch (error) {
    els.status.textContent = `Engine unavailable: ${error.message}. Standard/Scientific use JS float fallback; Programmer needs wasm.`;
  }
}

boot();
