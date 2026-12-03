// ==================== Configuration ====================
const API_BASE = '/api/v1';

// Substance data (loaded from API)
let SUBSTANCES_DATA = [];

// Fallback substance list
const SUBSTANCES_FALLBACK = [
    { id: 'water', name_ja: '水', name_en: 'Water', formula: 'H2O' },
    { id: 'ethanol', name_ja: 'エタノール', name_en: 'Ethanol', formula: 'C2H5OH' },
    { id: 'methanol', name_ja: 'メタノール', name_en: 'Methanol', formula: 'CH3OH' },
    { id: 'acetone', name_ja: 'アセトン', name_en: 'Acetone', formula: 'C3H6O' },
    { id: 'benzene', name_ja: 'ベンゼン', name_en: 'Benzene', formula: 'C6H6' },
    { id: 'toluene', name_ja: 'トルエン', name_en: 'Toluene', formula: 'C7H8' },
    { id: 'ammonia', name_ja: 'アンモニア', name_en: 'Ammonia', formula: 'NH3' },
    { id: 'nitrogen', name_ja: '窒素', name_en: 'Nitrogen', formula: 'N2' },
    { id: 'oxygen', name_ja: '酸素', name_en: 'Oxygen', formula: 'O2' },
    { id: 'hydrogen', name_ja: '水素', name_en: 'Hydrogen', formula: 'H2' },
    { id: 'nmp', name_ja: 'N-メチル-2-ピロリドン', name_en: 'NMP', formula: 'C5H9NO' },
    { id: 'dmac', name_ja: 'ジメチルアセトアミド', name_en: 'DMAC', formula: 'C4H9NO' },
    { id: 'cyclohexane', name_ja: 'シクロヘキサン', name_en: 'Cyclohexane', formula: 'C6H12' },
    { id: 'sulfuric_acid', name_ja: '硫酸', name_en: 'Sulfuric acid', formula: 'H2SO4' },
    { id: 'hydrochloric_acid', name_ja: '塩酸', name_en: 'Hydrochloric acid', formula: 'HCl' },
    { id: 'sodium_hydroxide', name_ja: '水酸化ナトリウム', name_en: 'Sodium hydroxide', formula: 'NaOH' },
    { id: 'acetic_acid', name_ja: '酢酸', name_en: 'Acetic acid', formula: 'CH3COOH' },
    { id: 'hexane', name_ja: 'ヘキサン', name_en: 'Hexane', formula: 'C6H14' },
    { id: 'propanol', name_ja: 'プロパノール', name_en: 'Propanol', formula: 'C3H7OH' },
    { id: 'isopropanol', name_ja: 'イソプロパノール', name_en: 'Isopropanol', formula: 'C3H8O' },
];

const PROPERTIES = {
    'vapor_pressure': { name: 'Vapor Pressure', unit: 'kPa', factor: 0.001 },
    'liquid_density': { name: 'Liquid Density', unit: 'kg/m³', factor: 1 },
    'liquid_viscosity': { name: 'Liquid Viscosity', unit: 'mPa·s', factor: 1000 },
    'heat_of_vaporization': { name: 'Heat of Vaporization', unit: 'kJ/mol', factor: 0.001 },
    'surface_tension': { name: 'Surface Tension', unit: 'mN/m', factor: 1000 },
    'boiling_point': { name: 'Boiling Point', unit: 'K', factor: 1 }
};

const UNITS = {
    temperature: {
        K: { toBase: v => v, fromBase: v => v },
        C: { toBase: v => v + 273.15, fromBase: v => v - 273.15 },
        F: { toBase: v => (v - 32) * 5/9 + 273.15, fromBase: v => (v - 273.15) * 9/5 + 32 }
    },
    pressure: {
        Pa: { toBase: v => v, fromBase: v => v },
        kPa: { toBase: v => v * 1000, fromBase: v => v / 1000 },
        atm: { toBase: v => v * 101325, fromBase: v => v / 101325 },
        bar: { toBase: v => v * 100000, fromBase: v => v / 100000 }
    }
};

const activeUnits = { 'prop-temp': 'K', 'prop-press': 'Pa' };

// Shared state variables
let lastResult = null;
let propChart = null;
let lastCalculationData = {};
let pendingImportData = null;

// ==================== Lightweight i18n ====================
let currentLang = localStorage.getItem('chemeng_lang') || 'ja';

const I18N = {
    // Header
    'app.subtitle': { ja: '化学工学計算ツール', en: 'Chemical engineering calculations' },
    'connecting': { ja: '接続中...', en: 'Connecting...' },
    'online': { ja: 'オンライン', en: 'Online' },
    'offline': { ja: 'オフライン', en: 'Offline' },
    // Tabs
    'tab.property': { ja: '物性推算', en: 'Property' },
    'tab.distillation': { ja: '蒸留塔設計', en: 'Distillation' },
    'tab.mass_balance': { ja: '物質収支', en: 'Mass Balance' },
    'tab.heat_balance': { ja: '熱収支', en: 'Heat Balance' },
    'tab.extraction': { ja: '液液抽出', en: 'Extraction' },
    'tab.absorption': { ja: 'ガス吸収', en: 'Absorption' },
    'tab.lcoh': { ja: '水素原価', en: 'LCOH' },
    'tab.dashboard': { ja: 'ダッシュボード', en: 'Dashboard' },
    'tab.flowsheet': { ja: 'プロセスビルダー', en: 'Process builder' },
    // Buttons
    'btn.calculate': { ja: '計算実行', en: 'Calculate' },
    'btn.export_csv': { ja: 'CSV出力', en: 'Export CSV' },
    'btn.export_json': { ja: 'JSON出力', en: 'Export JSON' },
    'btn.save_dashboard': { ja: 'ダッシュボード保存', en: 'Save to Dashboard' },
    'btn.generate_report': { ja: 'レポート生成', en: 'Generate Report' },
    'btn.compare': { ja: 'ケース比較', en: 'Compare Cases' },
    'btn.clear_all': { ja: '全削除', en: 'Clear All' },
    'btn.select_more': { ja: 'あと{n}件選択してください', en: 'Select {n} more case(s)' },
    'btn.compare_n': { ja: '{n}件を比較', en: 'Compare {n} Cases' },
    // Messages
    'msg.calculating': { ja: '計算中...', en: 'Calculating...' },
    'msg.complete': { ja: '計算完了', en: 'Calculation complete' },
    'msg.error': { ja: 'エラー', en: 'Error' },
    'msg.no_result': { ja: '先に計算を実行してください', en: 'Run calculation first' },
    'msg.loaded_history': { ja: '履歴から読込みました', en: 'Loaded from history' },
    'msg.saved_dashboard': { ja: 'ダッシュボードに保存しました', en: 'Saved to dashboard' },
    'msg.chart_generated': { ja: 'チャート生成完了', en: 'Chart generated' },
    'msg.case_deleted': { ja: 'ケースを削除しました', en: 'Case deleted' },
    'msg.all_cleared': { ja: '全ケースを削除しました', en: 'All cases cleared' },
    'msg.select_2_cases': { ja: '比較するには2件以上選択してください', en: 'Select at least 2 cases to compare' },
    'msg.no_suggestions': { ja: '提案はありません', en: 'No suggestions available' },
    'msg.suggestions_applied': { ja: 'すべて適用しました', en: 'All suggestions applied' },
    // Labels
    'label.parameters': { ja: '計算条件', en: 'Inputs' },
    'label.results': { ja: '計算結果', en: 'Results' },
    'label.history': { ja: '計算履歴', en: 'History' },
    'label.stages': { ja: '段', en: 'stages' },
    'label.no_saved_cases': { ja: '保存済みケースなし', en: 'No saved cases' },
    'label.no_saved_cases_hint': { ja: '計算を実行し「ダッシュボード保存」で結果を保存してください', en: 'Run calculations and click "Save to Dashboard" to compare results' },
    'label.comparing_n': { ja: '{n}件のケースを比較中', en: 'Comparing {n} cases' },
    'label.best_case': { ja: 'ベストケース', en: 'Best Case' },
    'label.average': { ja: '平均値', en: 'Average' },
    'label.range': { ja: '範囲', en: 'Range' },
    'label.case_count': { ja: 'ケース数', en: 'Cases' },
    'label.mixed_type_note': { ja: '異なる計算タイプが混在しています。同一タイプのケースをフィルタすると正確な比較が可能です。', en: 'Mixed calculation types selected. Filter by type for meaningful comparison.' },
    // Static page copy (index.html data-i18n keys)
    'f.substance': { ja: "物質名", en: "Substance" },
    'f.property': { ja: "物性", en: "Property" },
    'p.vapor_pressure': { ja: "蒸気圧", en: "Vapor pressure" },
    'p.liquid_density': { ja: "液密度", en: "Liquid density" },
    'p.liquid_viscosity': { ja: "液粘度", en: "Liquid viscosity" },
    'p.heat_of_vaporization': { ja: "蒸発潜熱", en: "Heat of vaporization" },
    'p.surface_tension': { ja: "表面張力", en: "Surface tension" },
    'p.boiling_point': { ja: "沸点", en: "Boiling point" },
    'f.temperature': { ja: "温度", en: "Temperature" },
    'f.pressure': { ja: "圧力", en: "Pressure" },
    'btn.calc_property': { ja: "物性値を計算", en: "Calculate property" },
    'f.light_component': { ja: "低沸点成分", en: "Light component" },
    'f.heavy_component': { ja: "高沸点成分", en: "Heavy component" },
    'f.feed_flow_kmolh': { ja: "原料流量 (kmol/h)", en: "Feed flow rate (kmol/h)" },
    'f.feed_comp_molfrac': { ja: "原料組成 (低沸点成分のモル分率)", en: "Feed composition (light-key mole fraction)" },
    'f.distillate_purity': { ja: "留出液純度 (モル分率)", en: "Distillate purity (mole fraction)" },
    'f.bottoms_purity': { ja: "缶出液純度 (モル分率)", en: "Bottoms purity (mole fraction)" },
    'f.reflux_factor': { ja: "還流比 / 最小還流比 (R/Rmin)", en: "Reflux ratio factor (R/Rmin)" },
    'btn.calc_distillation': { ja: "蒸留塔を設計", en: "Design column" },
    'btn.show_txy': { ja: "T-x-y線図を表示", en: "Show T-x-y diagram" },
    'h.txy': { ja: "T-x-y線図", en: "T-x-y diagram" },
    'h.import': { ja: "パラメータ読込", en: "Import parameters" },
    'imp.drop': { ja: "JSONファイルをここにドロップ", en: "Drop a JSON file here" },
    'imp.browse': { ja: "またはクリックしてファイルを選択", en: "or click to choose a file" },
    'imp.preview': { ja: "読込内容", en: "Contents" },
    'btn.cancel': { ja: "キャンセル", en: "Cancel" },
    'btn.import_fill': { ja: "読み込んで入力欄に反映", en: "Import and fill form" },
    'f.components': { ja: "成分 (カンマ区切り)", en: "Components (comma-separated)" },
    'f.feed_flow_mols': { ja: "原料流量 (mol/s)", en: "Feed flow rate (mol/s)" },
    'f.feed_comp': { ja: "原料組成 (第1成分のモル分率)", en: "Feed composition (first-component mole fraction)" },
    'f.distillate_comp': { ja: "留出液組成 (第1成分のモル分率)", en: "Distillate composition (first-component mole fraction)" },
    'f.bottoms_comp': { ja: "缶出液組成 (第1成分のモル分率)", en: "Bottoms composition (first-component mole fraction)" },
    'btn.calc_mass_balance': { ja: "物質収支を計算", en: "Calculate balance" },
    'f.flow_mols': { ja: "流量 (mol/s)", en: "Flow rate (mol/s)" },
    'f.t_in': { ja: "入口温度 (K)", en: "Inlet temperature (K)" },
    'f.t_out': { ja: "出口温度 (K)", en: "Outlet temperature (K)" },
    'f.pressure_pa': { ja: "圧力 (Pa)", en: "Pressure (Pa)" },
    'f.efficiency': { ja: "熱効率 (0–1)", en: "Thermal efficiency (0–1)" },
    'btn.calc_heat_balance': { ja: "熱負荷を計算", en: "Calculate heat duty" },
    'f.solute': { ja: "溶質", en: "Solute" },
    'f.carrier': { ja: "原溶媒", en: "Carrier (feed solvent)" },
    'f.ext_solvent': { ja: "抽剤", en: "Extraction solvent" },
    'f.feed_comp_solute': { ja: "原料組成 (溶質のモル分率)", en: "Feed composition (solute mole fraction)" },
    'f.solvent_flow': { ja: "抽剤流量 (kmol/h)", en: "Solvent flow rate (kmol/h)" },
    'f.temperature_k': { ja: "温度 (K)", en: "Temperature (K)" },
    'f.stages_opt': { ja: "段数 (任意)", en: "Number of stages (optional)" },
    'f.recovery': { ja: "目標抽出率 (0–1)", en: "Target recovery (0–1)" },
    'btn.calc_extraction': { ja: "抽出を計算", en: "Calculate extraction" },
    'f.gas_component': { ja: "吸収成分", en: "Absorbed component" },
    'f.carrier_gas': { ja: "同伴ガス", en: "Carrier gas" },
    'f.abs_solvent': { ja: "吸収液", en: "Solvent" },
    'f.gas_flow': { ja: "ガス流量 (kmol/h)", en: "Gas flow rate (kmol/h)" },
    'f.y_in': { ja: "入口ガス組成 (吸収成分のモル分率)", en: "Inlet gas composition (mole fraction)" },
    'f.liquid_flow_opt': { ja: "吸収液流量 (kmol/h, 任意)", en: "Liquid flow rate (kmol/h, optional)" },
    'f.removal': { ja: "目標除去率 (0–1)", en: "Target removal (0–1)" },
    'btn.calc_absorption': { ja: "吸収を計算", en: "Calculate absorption" },
    'f.method': { ja: "製造方法", en: "Production method" },
    'm.pem_electrolysis': { ja: "PEM形水電解", en: "PEM electrolysis" },
    'm.alkaline_electrolysis': { ja: "アルカリ水電解", en: "Alkaline electrolysis" },
    'm.soec_electrolysis': { ja: "固体酸化物形電解 (SOEC)", en: "Solid oxide electrolysis (SOEC)" },
    'm.smr': { ja: "水蒸気改質 SMR (グレー水素)", en: "Steam methane reforming (grey)" },
    'm.smr_ccs': { ja: "SMR + CCS (ブルー水素)", en: "SMR + CCS (blue)" },
    'm.atr_ccs': { ja: "自己熱改質 ATR + CCS (ブルー水素)", en: "Autothermal reforming + CCS (blue)" },
    'f.capacity': { ja: "設備容量 (MW)", en: "Capacity (MW)" },
    'f.capex_per_kw': { ja: "設備単価 (EUR/kW)", en: "CAPEX (EUR/kW)" },
    'f.capex_subsidy_pct': { ja: "設備補助率 (%)", en: "CAPEX subsidy (%)" },
    'f.capex_subsidy_amt': { ja: "設備補助額 (EUR)", en: "CAPEX subsidy amount (EUR)" },
    'f.elec_price': { ja: "電力単価 (EUR/MWh)", en: "Electricity price (EUR/MWh)" },
    'f.gas_price': { ja: "天然ガス単価 (EUR/MWh)", en: "Natural gas price (EUR/MWh)" },
    'f.hours': { ja: "年間稼働時間 (h/年)", en: "Operating hours (h/year)" },
    'f.downtime': { ja: "計画停止日数 (日/年)", en: "Maintenance downtime (days/year)" },
    'f.opex_pct': { ja: "固定運転費 (設備費に対する%)", en: "Fixed OPEX (% of CAPEX)" },
    'f.labor': { ja: "人件費 (EUR/年)", en: "Labor cost (EUR/year)" },
    'f.maint_cost': { ja: "保守費 (EUR/年)", en: "Maintenance cost (EUR/year)" },
    'f.discount': { ja: "割引率 (%)", en: "Discount rate (%)" },
    'f.lifetime': { ja: "事業期間 (年)", en: "Project lifetime (years)" },
    'f.carbon_price': { ja: "炭素価格 (EUR/t-CO₂)", en: "Carbon price (EUR/t CO₂)" },
    'f.subsidy': { ja: "生産補助 (EUR/kg-H₂)", en: "Production subsidy (EUR/kg H₂)" },
    'btn.calc_lcoh': { ja: "LCOHを計算", en: "Calculate LCOH" },
    'h.saved_cases': { ja: "保存済みケース", en: "Saved cases" },
    'opt.all_types': { ja: "すべての計算", en: "All types" },
    'empty.title': { ja: "まだ計算していません", en: "No results yet" },
    'empty.desc': { ja: "左で計算の種類を選び、条件を入力して実行してください。", en: "Pick a calculation on the left, enter the inputs and run it." },
    'btn.goal_seek': { ja: "ゴールシーク", en: "Goal seek" },
    'btn.mermaid': { ja: "Mermaid図", en: "Mermaid diagram" },
    'btn.clear': { ja: "クリア", en: "Clear" },
    'btn.close': { ja: "閉じる", en: "Close" },
    'btn.template': { ja: "入力テンプレート", en: "Prompt template" },
    'btn.show_steps': { ja: "計算過程を表示", en: "Show calculation steps" },
    'btn.download_report': { ja: "レポート出力", en: "Download report" },
    'btn.steps': { ja: "計算過程を表示", en: "Show calculation steps" },
    'btn.report': { ja: "レポート出力", en: "Download report" },
    'btn.save_short': { ja: "ダッシュボード保存", en: "Save to dashboard" },
    'h.warnings': { ja: "注意", en: "Warnings" },
    'r.temperature': { ja: "温度", en: "Temperature" },
    'r.pressure': { ja: "圧力", en: "Pressure" },
    'h.temp_dependence': { ja: "温度依存性", en: "Temperature dependence" },
    'btn.plot': { ja: "描画", en: "Plot" },
    'svg.condenser': { ja: "凝縮器", en: "Condenser" },
    'svg.reboiler': { ja: "リボイラー", en: "Reboiler" },
    'svg.feed': { ja: "原料", en: "Feed" },
    'svg.distillate': { ja: "留出液", en: "Distillate" },
    'svg.bottoms': { ja: "缶出液", en: "Bottoms" },
    'r.stages_incl_reboiler': { ja: "理論段数 (リボイラー含む)", en: "Theoretical stages (incl. reboiler)" },
    'r.feed_stage': { ja: "原料供給段", en: "Feed stage" },
    'r.reflux': { ja: "還流比", en: "Reflux ratio" },
    'r.diameter': { ja: "塔径", en: "Column diameter" },
    'th.equipment': { ja: "機器", en: "Equipment" },
    'th.heat_duty': { ja: "熱負荷", en: "Heat duty" },
    'r.qc': { ja: "凝縮器 Qc", en: "Condenser Qc" },
    'r.qr': { ja: "リボイラー Qr", en: "Reboiler Qr" },
    'svg.process': { ja: "プロセス", en: "Process" },
    'svg.unit': { ja: "ユニット", en: "Unit" },
    'r.closure': { ja: "収支閉合率", en: "Mass closure" },
    'svg.hx': { ja: "熱交換器", en: "Heat exchanger" },
    'svg.inlet': { ja: "入口", en: "Inlet" },
    'svg.outlet': { ja: "出口", en: "Outlet" },
    'r.sensible': { ja: "顕熱", en: "Sensible heat" },
    'r.latent': { ja: "潜熱", en: "Latent heat" },
    'r.total_duty': { ja: "熱負荷 (理論)", en: "Total duty" },
    'r.actual_duty': { ja: "所要熱量 (効率考慮)", en: "Actual duty" },
    'th.phase': { ja: "相の状態", en: "Phase" },
    'th.value': { ja: "値", en: "Value" },
    'r.phase_in': { ja: "入口の相", en: "Inlet phase" },
    'r.phase_out': { ja: "出口の相", en: "Outlet phase" },
    'r.bp': { ja: "沸点", en: "Boiling point" },
    'r.phase_change': { ja: "相変化", en: "Phase change" },
    'svg.ext_column': { ja: "抽出塔", en: "Extraction column" },
    'svg.feed_f': { ja: "原料 F", en: "Feed F" },
    'svg.solvent_s': { ja: "抽剤 S", en: "Solvent S" },
    'svg.raffinate_r': { ja: "抽残液 R", en: "Raffinate R" },
    'svg.extract_e': { ja: "抽出液 E", en: "Extract E" },
    'r.recovery': { ja: "抽出率", en: "Recovery" },
    'r.stages': { ja: "段数", en: "Stages" },
    'r.ext_factor': { ja: "抽出因子 E", en: "Extraction factor E" },
    'r.dist_coef': { ja: "分配係数 m", en: "Distribution coefficient m" },
    'th.stream': { ja: "流れ", en: "Stream" },
    'th.flow_kmolh': { ja: "流量 (kmol/h)", en: "Flow (kmol/h)" },
    'th.solute_comp': { ja: "溶質モル分率", en: "Solute mole fraction" },
    'row.solvent': { ja: "抽剤", en: "Solvent" },
    'row.raffinate': { ja: "抽残液", en: "Raffinate" },
    'row.extract': { ja: "抽出液", en: "Extract" },
    'svg.abs_tower': { ja: "吸収塔", en: "Absorption tower" },
    'row.gas_in': { ja: "入口ガス", en: "Gas in" },
    'row.gas_out': { ja: "出口ガス", en: "Gas out" },
    'row.liq_in': { ja: "入口液", en: "Liquid in" },
    'row.liq_out': { ja: "出口液", en: "Liquid out" },
    'r.removal': { ja: "除去率", en: "Removal" },
    'r.abs_factor': { ja: "吸収因子 A", en: "Absorption factor A" },
    'r.lg': { ja: "液ガス比 L/G", en: "L/G ratio" },
    'th.comp': { ja: "モル分率", en: "Mole fraction" },
    'r.absorbed': { ja: "吸収量", en: "Absorbed amount" },
    'h.lcoh': { ja: "水素製造原価 (LCOH)", en: "Levelized cost of hydrogen" },
    'r.lcoh': { ja: "均等化水素製造原価", en: "Levelized cost of hydrogen" },
    'h.cost_breakdown': { ja: "コスト内訳", en: "Cost breakdown" },
    'r.annual_prod': { ja: "年間生産量", en: "Annual production" },
    'u.t_per_year': { ja: "t/年", en: "t/year" },
    'r.total_capex': { ja: "総設備費", en: "Total CAPEX" },
    'r.energy_eff': { ja: "エネルギー効率", en: "Energy efficiency" },
    'r.co2': { ja: "CO₂排出原単位", en: "CO₂ intensity" },
    'th.cost_item': { ja: "コスト項目", en: "Cost component" },
    'th.share': { ja: "構成比", en: "Share" },
    'c.capex': { ja: "設備費 (CAPEX)", en: "CAPEX" },
    'c.energy': { ja: "エネルギー費", en: "Energy" },
    'c.opex': { ja: "固定運転費", en: "Fixed OPEX" },
    'c.labor': { ja: "人件費", en: "Labor" },
    'c.maintenance': { ja: "保守費", en: "Maintenance" },
    'c.stack': { ja: "スタック交換費", en: "Stack replacement" },
    'c.water': { ja: "用水費", en: "Water" },
    'c.carbon': { ja: "炭素コスト", en: "Carbon cost" },
    'c.revenue': { ja: "副産物収入・補助", en: "Revenue / subsidy" },
    'h.sensitivity': { ja: "感度分析", en: "Sensitivity analysis" },
    'sens.elec': { ja: "電力単価", en: "Electricity price" },
    'sens.capex': { ja: "設備単価", en: "CAPEX" },
    'sens.hours': { ja: "稼働時間", en: "Operating hours" },
    'h.compare': { ja: "ケース比較", en: "Case comparison" },
    'h.compare_hint': { ja: "左の一覧から比較するケースを選んでください", en: "Select cases on the left to compare" },
    'h.cost_compare': { ja: "コスト内訳の比較", en: "Cost breakdown comparison" },
    'h.detail_compare': { ja: "詳細比較", en: "Detailed comparison" },
    'th.case_name': { ja: "ケース名", en: "Case" },
    'th.type': { ja: "計算の種類", en: "Type" },
    'th.main_result': { ja: "主な結果", en: "Main result" },
    'th.details': { ja: "詳細", en: "Details" },
    'th.actions': { ja: "操作", en: "Actions" },
    'btn.export_chart': { ja: "グラフを画像で保存", en: "Save chart as image" },
    'fb.title': { ja: "フィードバック", en: "Feedback" },
    'fb.category': { ja: "種類", en: "Category" },
    'fb.bug': { ja: "不具合", en: "Bug" },
    'fb.feature': { ja: "機能の要望", en: "Feature request" },
    'fb.question': { ja: "質問", en: "Question" },
    'fb.other': { ja: "その他", en: "Other" },
    'fb.name': { ja: "名前", en: "Name" },
    'fb.optional': { ja: "(任意)", en: "(optional)" },
    'fb.message': { ja: "内容", en: "Message" },
    'fb.send': { ja: "送信", en: "Send" },
    'fb.thanks': { ja: "送信しました。ありがとうございます。", en: "Sent. Thank you." },
    'ft.api_docs': { ja: "APIドキュメント", en: "API documentation" },
    'ft.powered': { ja: "物性データ: thermo / chemicals", en: "Property data: thermo / chemicals" },
    'ph.substance': { ja: "例: ethanol", en: "e.g. ethanol" },
    'ph.stages': { ja: "空欄なら目標抽出率から計算", en: "Leave empty to size from target recovery" },
    'ph.liquid_flow': { ja: "空欄なら自動で計算", en: "Calculated if left empty" },
    'ph.capex': { ja: "空欄なら製造方法の標準値", en: "Method default if left empty" },
    'ph.anonymous': { ja: "匿名", en: "Anonymous" },
    'ph.feedback': { ja: "気づいた点や要望を書いてください", en: "What should we know?" },
    'tt.help': { ja: "ヘルプ", en: "Help" },
    'tt.lang': { ja: "表示言語を切替", en: "Switch language" },
    'tt.import': { ja: "JSONからパラメータを読込", en: "Import parameters from JSON" },
    'tt.theme': { ja: "表示テーマを切替", en: "Switch theme" },
    'tt.stacked': { ja: "積み上げ", en: "Stacked" },
    'tt.stacked100': { ja: "構成比", en: "100% stacked" },
    'tt.feedback': { ja: "フィードバック", en: "Feedback" },
    // Dashboard confirm
    'confirm.delete_case': { ja: 'このケースを削除しますか？', en: 'Delete this case?' },
    'confirm.clear_all': { ja: '全ケースを削除しますか？元に戻せません。', en: 'Delete all saved cases? This cannot be undone.' },
};

function t(key) {
    const entry = I18N[key];
    if (!entry) return key;
    return entry[currentLang] || entry['ja'] || key;
}

// Inline pair for strings built in JavaScript (toasts, generated rows).
function tr(ja, en) {
    return currentLang === 'en' ? en : ja;
}

// Static markup carries data-i18n (text), data-i18n-placeholder, data-i18n-title
// and data-i18n-aria (aria-label). Elements filled by a calculation are left alone
// and pick up the new language on the next run.
// Replace an element's own text but keep child elements (form labels get a
// tooltip trigger appended after load).
function setOwnText(el, text) {
    if (!el.children.length) { el.textContent = text; return; }
    const node = [...el.childNodes].find(n => n.nodeType === Node.TEXT_NODE && n.textContent.trim());
    if (node) node.textContent = text;
    else el.insertBefore(document.createTextNode(text), el.firstChild);
}

function applyLanguage() {
    document.documentElement.lang = currentLang;
    document.querySelectorAll('[data-i18n]').forEach(el => {
        setOwnText(el, t(el.getAttribute('data-i18n')));
    });
    const attrs = [['data-i18n-placeholder', 'placeholder'], ['data-i18n-title', 'title'], ['data-i18n-aria', 'aria-label']];
    attrs.forEach(([data, attr]) => {
        document.querySelectorAll(`[${data}]`).forEach(el => {
            el.setAttribute(attr, t(el.getAttribute(data)));
        });
    });
    const btn = document.getElementById('lang-toggle');
    if (btn) btn.textContent = currentLang === 'ja' ? 'EN' : 'JA';
}

function setLanguage(lang) {
    currentLang = lang;
    localStorage.setItem('chemeng_lang', lang);
    applyLanguage();
    // Refresh dynamic components that use t()
    if (typeof checkStatus === 'function') checkStatus();
    if (typeof updateCompareButton === 'function') updateCompareButton();
    if (typeof renderDashboardCaseList === 'function') renderDashboardCaseList();
}

// ==================== Prompt Template Constants ====================
const SKILL_NAMES = {
    property_estimation: { ja: '物性推算', en: 'Property Estimation' },
    distillation: { ja: '蒸留塔設計', en: 'Distillation Column Design' },
    mass_balance: { ja: '物質収支', en: 'Mass Balance' },
    heat_balance: { ja: '熱収支', en: 'Heat Balance' },
    extraction: { ja: '液液抽出', en: 'Liquid-Liquid Extraction' },
    absorption: { ja: 'ガス吸収', en: 'Gas Absorption' },
    lcoh: { ja: '水素原価計算', en: 'Levelized Cost of Hydrogen' }
};

const SKILL_PARAMS = {
    property_estimation: [
        { name: 'substance', ja: '物質名', en: 'Substance name', required: true, example: 'ethanol', choices: 'water, ethanol, methanol, benzene, toluene, acetone, etc.' },
        { name: 'property', ja: '物性', en: 'Property', required: true, example: 'vapor_pressure', choices: 'vapor_pressure, liquid_density, gas_density, liquid_viscosity, gas_viscosity, heat_capacity_liquid, heat_capacity_gas, thermal_conductivity_liquid, thermal_conductivity_gas, surface_tension, heat_of_vaporization, critical_temperature, critical_pressure, acentric_factor, molecular_weight' },
        { name: 'temperature', ja: '温度', en: 'Temperature', required: false, unit: 'K', default: 298.15, range: '50-2000' },
        { name: 'pressure', ja: '圧力', en: 'Pressure', required: false, unit: 'Pa', default: 101325, range: '100-100000000' }
    ],
    distillation: [
        { name: 'light_component', ja: '軽沸成分', en: 'Light component', required: true, example: 'ethanol' },
        { name: 'heavy_component', ja: '重沸成分', en: 'Heavy component', required: true, example: 'water' },
        { name: 'feed_flow_rate', ja: '原料流量', en: 'Feed flow rate', required: true, unit: 'kmol/h', example: 100 },
        { name: 'feed_composition', ja: '原料中軽沸成分モル分率', en: 'Light component mole fraction in feed', required: true, range: '0.001-0.999', example: 0.4 },
        { name: 'distillate_purity', ja: '留出液目標純度', en: 'Target distillate purity', required: true, range: '0.5-0.9999', example: 0.95 },
        { name: 'bottoms_purity', ja: '缶出液目標純度（重沸成分）', en: 'Target bottoms purity (heavy component)', required: true, range: '0.5-0.9999', example: 0.98 },
        { name: 'feed_temperature', ja: '原料温度', en: 'Feed temperature', required: false, unit: 'K', default: 350, range: '200-600' },
        { name: 'feed_condition', ja: '原料熱状態 q', en: 'Feed thermal condition q', required: false, default: 1.0, range: '-0.5-1.5' },
        { name: 'column_pressure', ja: '塔頂圧力', en: 'Column pressure', required: false, unit: 'Pa', default: 101325 },
        { name: 'reflux_ratio_factor', ja: '還流比係数（最小還流比に対する倍率）', en: 'Reflux ratio factor', required: false, default: 1.3, range: '1.05-5.0' }
    ],
    mass_balance: [
        { name: 'components', ja: '成分リスト', en: 'Components (comma-separated)', required: true, example: 'ethanol, water' },
        { name: 'feed_flow_rate', ja: '原料流量', en: 'Feed flow rate', required: true, unit: 'mol/s', example: 100 },
        { name: 'feed_composition', ja: '原料組成（第1成分モル分率）', en: 'Feed composition (first component mole fraction)', required: true, range: '0-1', example: 0.4 },
        { name: 'distillate_composition', ja: '留出液組成', en: 'Distillate composition', required: true, range: '0-1', example: 0.95 },
        { name: 'bottoms_composition', ja: '缶出液組成', en: 'Bottoms composition', required: true, range: '0-1', example: 0.05 }
    ],
    heat_balance: [
        { name: 'substance', ja: '物質名', en: 'Substance name', required: true, example: 'water' },
        { name: 'flow_rate', ja: '流量', en: 'Flow rate', required: true, unit: 'mol/s', example: 100 },
        { name: 'inlet_temperature', ja: '入口温度', en: 'Inlet temperature', required: true, unit: 'K', example: 300 },
        { name: 'outlet_temperature', ja: '出口温度', en: 'Outlet temperature', required: true, unit: 'K', example: 400 },
        { name: 'pressure', ja: '圧力', en: 'Pressure', required: false, unit: 'Pa', default: 101325 },
        { name: 'phase_change', ja: '相変化考慮', en: 'Consider phase change', required: false, default: true, type: 'boolean' }
    ],
    extraction: [
        { name: 'solute', ja: '溶質', en: 'Solute', required: true, example: 'acetic_acid' },
        { name: 'carrier', ja: '原溶媒', en: 'Carrier solvent', required: true, example: 'water' },
        { name: 'solvent', ja: '抽剤', en: 'Extraction solvent', required: true, example: 'ethyl_acetate' },
        { name: 'feed_flow_rate', ja: '原料流量', en: 'Feed flow rate', required: true, unit: 'kmol/h', example: 100 },
        { name: 'feed_composition', ja: '原料中溶質モル分率', en: 'Solute mole fraction in feed', required: true, range: '0.001-0.5', example: 0.1 },
        { name: 'solvent_flow_rate', ja: '抽剤流量', en: 'Solvent flow rate', required: true, unit: 'kmol/h', example: 50 },
        { name: 'temperature', ja: '温度', en: 'Temperature', required: false, unit: 'K', default: 298.15 },
        { name: 'recovery', ja: '目標抽出率', en: 'Target recovery', required: false, default: 0.9, range: '0-1' }
    ],
    absorption: [
        { name: 'gas_component', ja: '被吸収成分', en: 'Gas component to absorb', required: true, example: 'ammonia' },
        { name: 'carrier_gas', ja: 'キャリアガス', en: 'Carrier gas', required: true, example: 'air' },
        { name: 'solvent', ja: '吸収液', en: 'Absorbent', required: true, example: 'water' },
        { name: 'gas_flow_rate', ja: 'ガス流量', en: 'Gas flow rate', required: true, unit: 'kmol/h', example: 100 },
        { name: 'inlet_gas_composition', ja: '入口ガス組成', en: 'Inlet gas composition', required: false, default: 0.05, range: '0-1' },
        { name: 'liquid_flow_rate', ja: '液流量', en: 'Liquid flow rate', required: false, unit: 'kmol/h', example: 200 },
        { name: 'temperature', ja: '温度', en: 'Temperature', required: false, unit: 'K', default: 298.15 },
        { name: 'pressure', ja: '圧力', en: 'Pressure', required: false, unit: 'Pa', default: 101325 },
        { name: 'removal_efficiency', ja: '目標除去率', en: 'Target removal efficiency', required: false, default: 0.9, range: '0-0.9999' }
    ],
    lcoh: [
        { name: 'production_method', ja: '製造方法', en: 'Production method', required: true, choices: 'pem_electrolysis, alkaline_electrolysis, soec_electrolysis, smr, smr_ccs, atr_ccs', example: 'pem_electrolysis' },
        { name: 'capacity', ja: '設備容量', en: 'Capacity', required: true, unit: 'MW', range: '0.1-1000', example: 10 },
        { name: 'electricity_price', ja: '電力単価', en: 'Electricity price', required: false, unit: 'EUR/MWh', default: 50 },
        { name: 'natural_gas_price', ja: 'ガス単価', en: 'Natural gas price', required: false, unit: 'EUR/MWh', default: 30 },
        { name: 'operating_hours', ja: '年間稼働時間', en: 'Operating hours', required: false, unit: 'h/year', default: 4000, range: '1000-8760' },
        { name: 'capex_per_kw', ja: 'CAPEX単価', en: 'CAPEX per kW', required: false, unit: 'EUR/kW', range: '100-5000' },
        { name: 'opex_percent', ja: 'OPEX率', en: 'OPEX percentage', required: false, unit: '%', default: 3.0 },
        { name: 'discount_rate', ja: '割引率', en: 'Discount rate', required: false, unit: '%', default: 6.0 },
        { name: 'project_lifetime', ja: 'プロジェクト寿命', en: 'Project lifetime', required: false, unit: 'years', default: 20 },
        { name: 'carbon_price', ja: '炭素価格', en: 'Carbon price', required: false, unit: 'EUR/ton', default: 0 },
        { name: 'capex_subsidy_percent', ja: 'CAPEX補助率', en: 'CAPEX subsidy percent', required: false, unit: '%', default: 0 },
        { name: 'capex_subsidy_amount', ja: 'CAPEX補助額', en: 'CAPEX subsidy amount', required: false, unit: 'EUR', default: 0 },
        { name: 'maintenance_days', ja: '計画停止日数', en: 'Maintenance downtime days', required: false, unit: 'days/year', default: 0 },
        { name: 'labor_cost', ja: '人件費', en: 'Labor cost', required: false, unit: 'EUR/year', default: 0 },
        { name: 'maintenance_cost', ja: '保守費用', en: 'Maintenance cost', required: false, unit: 'EUR/year', default: 0 },
        { name: 'subsidies', ja: '補助金', en: 'Subsidy per kg', required: false, unit: 'EUR/kg H2', default: 0 },
        { name: 'water_price', ja: '水価格', en: 'Water price', required: false, unit: 'EUR/m3', default: 2.0 },
    ]
};

// ==================== Help Content ====================
const HELP_CONTENT = {
    overview: {
        title: 'ChemEngとは?',
        content: `
            <p><strong>ChemEng</strong>は、化学工学の計算を簡単に行えるWebアプリケーションです。</p>
            <p>主な機能:</p>
            <ul>
                <li><strong>物性推算</strong> - 蒸気圧、密度、粘度などの物性値を計算</li>
                <li><strong>蒸留塔設計</strong> - McCabe-Thiele法による段数計算</li>
                <li><strong>物質収支</strong> - 分離プロセスの物質収支計算</li>
                <li><strong>熱収支</strong> - 加熱/冷却に必要な熱量計算</li>
            </ul>
            <p>左のパネルでパラメータを入力し、計算を実行すると右のパネルに結果が表示されます。</p>
        `
    },
    property: {
        title: '物性推算の使い方',
        content: `
            <p><strong>物性推算</strong>では、化学物質の物理的性質を計算できます。</p>
            <p><strong>入力項目:</strong></p>
            <ul>
                <li><strong>物質名</strong> - ethanol, water, benzene などを入力（オートコンプリート対応）</li>
                <li><strong>物性</strong> - 蒸気圧、液密度、粘度、蒸発熱、表面張力、沸点から選択</li>
                <li><strong>温度</strong> - K, °C, °F で入力可能（チップで単位切替）</li>
                <li><strong>圧力</strong> - Pa, kPa, atm, bar で入力可能</li>
            </ul>
            <p><strong>ヒント:</strong> <kbd>Ctrl</kbd>+<kbd>Enter</kbd> で計算を実行できます。</p>
        `
    },
    distillation: {
        title: '蒸留塔設計の使い方',
        content: `
            <p><strong>蒸留塔設計</strong>では、McCabe-Thiele法を用いた二成分蒸留塔の設計ができます。</p>
            <p><strong>入力項目:</strong></p>
            <ul>
                <li><strong>軽沸/重沸成分</strong> - 分離する2成分を指定</li>
                <li><strong>原料流量</strong> - kmol/h で入力</li>
                <li><strong>組成</strong> - 軽沸成分のモル分率（0〜1）</li>
                <li><strong>還流比係数</strong> - R/Rmin（通常1.2〜1.5）</li>
            </ul>
            <p><strong>出力:</strong> 理論段数、フィード段、塔径、コンデンサー/リボイラー熱負荷</p>
        `
    },
    mass_balance: {
        title: '物質収支の使い方',
        content: `
            <p><strong>物質収支</strong>では、分離プロセスの物質収支を計算します。</p>
            <p><strong>入力項目:</strong></p>
            <ul>
                <li><strong>成分リスト</strong> - カンマ区切りで入力（例: ethanol, water）</li>
                <li><strong>原料流量</strong> - mol/s で入力</li>
                <li><strong>各組成</strong> - 第一成分のモル分率</li>
            </ul>
            <p><strong>出力:</strong> 各ストリームの流量とクロージャー（収支誤差）</p>
        `
    },
    heat_balance: {
        title: '熱収支の使い方',
        content: `
            <p><strong>熱収支</strong>では、加熱・冷却に必要な熱量を計算します。</p>
            <p><strong>入力項目:</strong></p>
            <ul>
                <li><strong>物質名</strong> - 対象物質を指定</li>
                <li><strong>流量</strong> - mol/s で入力</li>
                <li><strong>入口/出口温度</strong> - K で入力</li>
                <li><strong>圧力</strong> - Pa で入力</li>
                <li><strong>熱効率</strong> - 0〜1 の値</li>
            </ul>
            <p><strong>出力:</strong> 顕熱、潜熱、総熱負荷、実熱負荷、相変化情報</p>
        `
    },
    extraction: {
        title: '液液抽出の使い方',
        content: `
            <p><strong>液液抽出</strong>では、向流多段抽出の設計計算を行います。</p>
            <p><strong>入力項目:</strong></p>
            <ul>
                <li><strong>溶質</strong> - 抽出したい物質（例: acetic_acid）</li>
                <li><strong>原溶媒</strong> - 溶質が含まれる溶媒（例: water）</li>
                <li><strong>抽剤</strong> - 溶質を抽出する溶媒（例: ethyl_acetate）</li>
                <li><strong>原料流量/組成</strong> - kmol/h とモル分率</li>
                <li><strong>抽剤流量</strong> - kmol/h</li>
                <li><strong>目標抽出率</strong> - 0〜1（デフォルト0.9 = 90%）</li>
            </ul>
            <p><strong>出力:</strong> Kremser式による理論段数、分配係数、抽出係数、物質収支</p>
        `
    },
    absorption: {
        title: 'ガス吸収の使い方',
        content: `
            <p><strong>ガス吸収</strong>では、充填塔や段塔によるガス吸収の設計計算を行います。</p>
            <p><strong>入力項目:</strong></p>
            <ul>
                <li><strong>被吸収成分</strong> - 吸収する気体成分（例: ammonia）</li>
                <li><strong>キャリアガス</strong> - 不活性ガス（例: air）</li>
                <li><strong>吸収液</strong> - 吸収に使用する液体（例: water）</li>
                <li><strong>ガス流量</strong> - kmol/h</li>
                <li><strong>目標除去率</strong> - 0〜0.9999（デフォルト0.9 = 90%）</li>
            </ul>
            <p><strong>出力:</strong> Kremser式による理論段数、吸収係数、出口濃度、物質収支</p>
        `
    },
    lcoh: {
        title: '水素原価計算の使い方',
        content: `
            <p><strong>LCOH</strong>（Levelized Cost of Hydrogen）は、水素の均等化原価を計算します。</p>
            <p><strong>製造方法:</strong></p>
            <ul>
                <li><strong>PEM電解</strong> - 固体高分子電解質膜方式</li>
                <li><strong>アルカリ電解</strong> - アルカリ水電解方式</li>
                <li><strong>SOEC電解</strong> - 固体酸化物電解方式</li>
                <li><strong>SMR</strong> - 水蒸気メタン改質（CCS有/無）</li>
                <li><strong>ATR+CCS</strong> - 自己熱改質+CO2回収</li>
            </ul>
            <p><strong>主要パラメータ:</strong> 設備容量(MW)、電力/ガス単価、稼働時間、CAPEX、割引率</p>
            <p><strong>出力:</strong> LCOH (EUR/kg H2)、コスト内訳、感度分析チャート</p>
        `
    }
};
