// ==================== UI Utilities ====================

// ==================== Escape HTML ====================
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ==================== Toast System ====================
function toast(msg, type = 'success', duration) {
    if (!duration) duration = type === 'error' ? 8000 : 4000;
    const container = document.getElementById('toast-container');
    // Deduplicate: skip if last toast has same message
    const lastMsg = container.lastElementChild?.querySelector('.toast-message')?.textContent;
    if (lastMsg === msg) return;
    // Limit concurrent toasts
    while (container.children.length >= 4) container.firstElementChild.remove();
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.setAttribute('role', type === 'error' ? 'alert' : 'status');
    const icon = type === 'success' ? '✓' : type === 'error' ? '✕' : '⚠';
    el.innerHTML = `
        <span class="toast-icon">${icon}</span>
        <span class="toast-message">${escapeHtml(msg)}</span>
        <button class="toast-close" aria-label="Close">×</button>
    `;
    container.appendChild(el);
    el.querySelector('.toast-close').onclick = () => el.remove();
    setTimeout(() => { if (el.parentNode) el.remove(); }, duration);
}

// ==================== Error Message Formatter ====================
function formatApiErrors(errors, warnings) {
    if (!errors || errors.length === 0) {
        return 'An unexpected error occurred / 予期しないエラーが発生しました';
    }
    const TRANSLATIONS = {
        'Skill not found': '計算タイプが見つかりません / Calculation type not found',
        'No calculation engine available': '計算エンジンが利用できません / No engine available',
        'No template or engine available': 'この計算はまだサポートされていません / Not yet supported',
        'Calculation timed out': '計算がタイムアウトしました / Calculation timed out',
        'Relative volatility': '相対揮発度が1以下です。この系では蒸留分離ができません / Relative volatility ≤ 1',
        'Feed composition': '原料組成が留出/缶出仕様と整合しません / Feed composition inconsistent',
        'Invalid material balance': '物質収支が成立しません。仕様を確認してください / Invalid material balance',
        'Henry constant': 'ヘンリー定数が正でなければなりません / Henry constant must be positive',
        'Distribution coefficient': '分配係数が正でなければなりません / Distribution coefficient must be positive',
        'Physically impossible': '物理的に不可能な結果です。パラメータを確認してください',
    };
    return errors.map(e => {
        for (const [key, translation] of Object.entries(TRANSLATIONS)) {
            if (e.includes(key)) return translation;
        }
        if (e.includes('ref:')) {
            return '内部計算エラー。異なるパラメータをお試しください / Internal error. Try different parameters.';
        }
        return e;
    }).join('\n');
}

// ==================== Confirmation Dialog ====================
function confirmAction(message, onConfirm) {
    const overlay = document.createElement('div');
    overlay.className = 'confirm-overlay';
    overlay.innerHTML = `
        <div class="confirm-dialog" role="dialog" aria-modal="true" aria-label="確認">
            <p>${escapeHtml(message)}</p>
            <div class="confirm-actions">
                <button class="confirm-cancel">Cancel / キャンセル</button>
                <button class="confirm-ok">OK / 確認</button>
            </div>
        </div>
    `;
    document.body.appendChild(overlay);
    const close = () => { overlay.remove(); document.removeEventListener('keydown', escHandler); };
    const escHandler = (e) => { if (e.key === 'Escape') close(); };
    overlay.querySelector('.confirm-cancel').onclick = close;
    overlay.querySelector('.confirm-ok').onclick = () => { close(); onConfirm(); };
    document.addEventListener('keydown', escHandler);
    overlay.querySelector('.confirm-cancel').focus();
}

// ==================== Theme ====================
function initTheme() {
    const saved = localStorage.getItem('theme');
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (saved === 'light' || (!saved && !prefersDark)) {
        document.documentElement.setAttribute('data-theme', 'light');
        updateThemeIcon(false);
    } else {
        updateThemeIcon(true);
    }
}

function updateThemeIcon(isDark) {
    const icon = document.getElementById('theme-icon');
    icon.innerHTML = isDark
        ? '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>'
        : '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>';
}

// ==================== Loading / Result Display ====================
function showLoading(message, showProgress) {
    document.getElementById('empty-state').classList.add('hidden');
    const loadingEl = document.getElementById('loading-state');
    loadingEl.classList.add('active');
    document.querySelectorAll('.result-section').forEach(s => s.classList.remove('active'));
    const msgEl = document.getElementById('loading-text');
    if (msgEl && message) msgEl.textContent = message;
    const progressEl = document.getElementById('loading-progress');
    if (progressEl) {
        progressEl.classList.toggle('active', !!showProgress);
    }
}

function hideLoading() {
    document.getElementById('loading-state').classList.remove('active');
    const progressEl = document.getElementById('loading-progress');
    if (progressEl) progressEl.classList.remove('active');
}

function updateLoadingProgress(current, total) {
    const fill = document.getElementById('loading-progress-fill');
    if (fill) {
        const pct = Math.round((current / total) * 100);
        fill.style.width = `${pct}%`;
    }
    const textEl = document.getElementById('loading-progress-text');
    if (textEl) textEl.textContent = `${current} / ${total}`;
    const msgEl = document.getElementById('loading-text');
    if (msgEl) msgEl.textContent = tr(`計算中 ${current}/${total}`, `Running ${current}/${total}`);
}

function showResult(type) {
    hideLoading();
    document.querySelectorAll('.result-section').forEach(s => s.classList.remove('active'));
    document.getElementById('empty-state').classList.add('hidden');
    const resultEl = document.getElementById(`${type}-result`);
    resultEl.classList.add('active');
    setTimeout(() => {
        if (window.innerWidth <= 1024) {
            // Mobile: result is below form, scroll to it
            resultEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
            // Desktop: result is beside form, scroll to top to see both
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    }, 100);
}

// ==================== Render Calculation Steps ====================
// A step's name: numbered steps carry it in `title`, LCOH steps in `step` itself.
function stepTitle(step) {
    return step?.title || (typeof step?.step === 'string' ? step.step : '');
}

// Description, formula lines, symbolic values and result of one step. Shared by
// the result panels and the report so both show the same derivation.
function renderStepBody(step) {
    const lines = [];
    if (step.formula) lines.push(step.formula);
    if (Array.isArray(step.formulas)) lines.push(...step.formulas);
    else if (typeof step.formulas === 'string') lines.push(step.formulas);

    // Multi-line derivations already show every substituted number, and their
    // `values` repeat them in other units (W against kW in heat balance).
    // List values only where the formula is symbolic.
    const showValues = step.values && typeof step.values === 'object' && !Array.isArray(step.formulas);
    const hasResult = step.result != null && step.result !== '';

    return (step.description ? `<div class="step-desc">${escapeHtml(step.description)}</div>` : '')
        + (lines.length ? `<div class="step-formula">${renderFormulaLines(lines)}</div>` : '')
        + (showValues ? `<div class="step-formula">${renderValueLines(step.values)}</div>` : '')
        + (hasResult ? `<div class="step-result">∴ ${escapeHtml(formatReportValue(step.result))}</div>` : '');
}

function renderSteps(steps) {
    return steps.map((s, i) => `
        <div class="step-item">
            <div class="step-title">(${i + 1}) ${escapeHtml(stepTitle(s))}</div>
            ${renderStepBody(s || {})}
        </div>`).join('');
}

// ==================== Report Generation ====================
// Report styling: laid out like a Japanese design calculation sheet (設計計算書).
// One stylesheet, scoped to .report-container, used both for the downloadable
// HTML and for the PDF render (which injects it into the page temporarily).
const REPORT_CSS = `
.report-container {
    max-width: 780px;
    margin: 0 auto;
    font-family: 'IBM Plex Sans JP', 'Hiragino Sans', 'Yu Gothic UI', 'Meiryo', sans-serif;
    font-size: 13px;
    line-height: 1.6;
    color: #1c2023;
    background: #ffffff;
    font-variant-numeric: tabular-nums;
}
.report-container * { box-sizing: border-box; margin: 0; padding: 0; }
.report-container .title-block { position: static; z-index: auto; background: none; }
.report-container .title-block {
    display: grid;
    grid-template-columns: 1fr auto auto;
    border: 1.5px solid #1c2023;
    margin-bottom: 20px;
}
.report-container .tb-main {
    padding: 10px 14px;
    border-right: 1px solid #1c2023;
}
.report-container .tb-doc {
    font-size: 11px;
    color: #464d52;
}
.report-container .tb-main h1 {
    font-size: 18px;
    font-weight: 600;
    line-height: 1.35;
}
.report-container .tb-meta {
    border-collapse: collapse;
    font-size: 11px;
    border-right: 1px solid #1c2023;
}
.report-container .tb-meta th,
.report-container .tb-meta td {
    padding: 3px 8px;
    border-bottom: 1px solid #b4b9b8;
    text-align: left;
    white-space: nowrap;
}
.report-container .tb-meta tr:last-child th,
.report-container .tb-meta tr:last-child td { border-bottom: none; }
.report-container .tb-meta th { font-weight: 400; color: #464d52; }
.report-container .tb-stamps {
    border-collapse: collapse;
    font-size: 11px;
}
.report-container .tb-stamps th {
    width: 56px;
    padding: 2px 0;
    font-weight: 400;
    text-align: center;
    border-bottom: 1px solid #1c2023;
}
.report-container .tb-stamps th + th,
.report-container .tb-stamps td + td { border-left: 1px solid #1c2023; }
.report-container .tb-stamps td { height: 52px; }
.report-container .section {
    margin-bottom: 18px;
    page-break-inside: avoid;
}
.report-container .section-title {
    font-size: 14px;
    font-weight: 600;
    padding-bottom: 3px;
    margin-bottom: 6px;
    border-bottom: 1px solid #1c2023;
}
.report-container .sub-title {
    font-size: 13px;
    font-weight: 600;
    margin: 10px 0 4px;
}
.report-container table.kv {
    width: 100%;
    border-collapse: collapse;
}
.report-container table.kv th,
.report-container table.kv td {
    padding: 4px 6px;
    text-align: left;
    vertical-align: top;
    border-bottom: 1px solid #d4d7d6;
}
.report-container table.kv th {
    width: 48%;
    font-weight: 400;
    color: #464d52;
}
.report-container ul.assumptions {
    list-style: none;
}
.report-container ul.assumptions li {
    padding: 3px 0 3px 1.2em;
    text-indent: -1.2em;
    border-bottom: 1px solid #d4d7d6;
}
.report-container ul.assumptions li::before {
    content: '・';
    display: inline-block;
    width: 1.2em;
    text-indent: 0;
}
.report-container .answer {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 16px;
    margin: 4px 0 12px;
    padding: 6px 6px 4px;
    border-bottom: 3px double #1c2023;
}
.report-container .answer-label { color: #464d52; }
.report-container .answer-value { font-size: 20px; font-weight: 600; }
.report-container .answer-unit { font-size: 13px; font-weight: 400; margin-left: 4px; }
.report-container .step {
    padding: 6px 0 8px;
    border-bottom: 1px solid #d4d7d6;
    page-break-inside: avoid;
}
.report-container .step-title,
.report-container .step-desc,
.report-container .step-formula {
    font-family: inherit;
    font-size: 13px;
    color: #1c2023;
    background: none;
    border-radius: 0;
    padding: 0;
}
.report-container .step-title { font-weight: 600; margin-bottom: 2px; }
.report-container .step-desc { margin-bottom: 4px; }
.report-container div.step-formula { padding-left: 1.5em; }
.report-container div.step-formula + div.step-formula { margin-top: 2px; color: #464d52; }
.report-container .fl { min-height: 1.6em; }
.report-container .fl-gap { height: 0.5em; }
/* The PDF is rendered inside the live page, where the on-screen panel rules
   (.step-formula .katex, .step-result) set light text for the dark theme.
   These selectors outrank them so the PDF stays dark on white. */
.report-container .katex,
.report-container .step-formula .katex { font-size: 1.05em; color: #1c2023; }
.report-container .step-result { padding-left: 1.5em; margin-top: 4px; font-size: 13px; font-weight: 600; color: #1c2023; }
.report-container pre {
    font-family: 'IBM Plex Mono', Consolas, monospace;
    font-size: 11px;
    white-space: pre-wrap;
}
.report-container .footer {
    margin-top: 20px;
    padding-top: 6px;
    border-top: 1px solid #1c2023;
    display: flex;
    justify-content: space-between;
    font-size: 11px;
    color: #464d52;
}
`;

const REPORT_TYPE_LABELS = {
    property: '物性推算 / Property Estimation',
    distillation: '蒸留塔設計 / Distillation Column Design',
    mass_balance: '物質収支 / Mass Balance',
    heat_balance: '熱収支 / Heat Balance',
    extraction: '液液抽出 / Liquid-Liquid Extraction',
    absorption: 'ガス吸収 / Gas Absorption',
    lcoh: '水素製造原価 / LCOH (Levelized Cost of Hydrogen)'
};

function generateReport(type) {
    const data = lastCalculationData[type];
    if (!data) {
        toast(tr('先に計算を実行してください', 'Run a calculation first'), 'error');
        return;
    }

    const timestamp = new Date().toLocaleString('ja-JP');
    const typeLabel = REPORT_TYPE_LABELS[type] || type;

    let html = `<!DOCTYPE html>
<html lang="ja">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>設計計算書 - ${escapeHtml(typeLabel)}</title>
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono&family=IBM+Plex+Sans+JP:wght@400;600&display=swap">
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css" crossorigin="anonymous">
    <style>
        body { margin: 0; padding: 24px; background: #ffffff; }
        @page { size: A4; margin: 15mm; }
        @media print { body { padding: 0; } }
        ${REPORT_CSS}
    </style>
</head>
<body>
    <div class="report-container">
        <header class="title-block">
            <div class="tb-main">
                <div class="tb-doc">設計計算書</div>
                <h1>${escapeHtml(typeLabel)}</h1>
            </div>
            <table class="tb-meta">
                <tr><th>作成日時</th><td>${escapeHtml(timestamp)}</td></tr>
                <tr><th>計算ツール</th><td>ChemEng</td></tr>
                <tr><th>物性ライブラリ</th><td>thermo / chemicals</td></tr>
            </table>
            <table class="tb-stamps">
                <tr><th>承認</th><th>照査</th><th>作成</th></tr>
                <tr><td></td><td></td><td></td></tr>
            </table>
        </header>
`;
    html += generateReportContent(type, data);

    html += `
        <div class="footer">
            <span>ChemEng ${escapeHtml(typeLabel)}</span>
            <span>${escapeHtml(timestamp)}</span>
        </div>
    </div>
</body>
</html>`;

    return html;
}

function getAssumptions(type, params) {
    const common = [
        '定常状態を仮定 / Steady-state operation assumed',
        '理想的な混合を仮定 / Ideal mixing assumed',
    ];
    const specific = {
        property: [
            '物性値は thermo/chemicals ライブラリの相関式から算出 / Properties calculated from thermo/chemicals library correlations',
            '純物質の物性を計算（混合物は未対応）/ Pure substance properties (mixtures not supported)',
        ],
        distillation: [
            'Fenske-Underwood-Gilliland 法による簡易設計 / Shortcut design using Fenske-Underwood-Gilliland method',
            '一定モル流量を仮定 (CMO: Constant Molar Overflow) / Constant molar overflow assumed',
            '相対揮発度はカラム全体で一定と仮定 / Relative volatility assumed constant throughout column',
            '全縮器・全蒸発器を使用 / Total condenser and total reboiler',
            '段効率はO\'Connell相関で推定 / Stage efficiency estimated by O\'Connell correlation',
            `還流比係数 R/R_min = ${params.reflux_ratio_factor || params.reflux_ratio || '1.3'} を使用 / Reflux ratio factor applied`,
        ],
        mass_balance: [
            '全成分の物質収支を計算 / Total and component mass balances computed',
            '反応なし（分離プロセスのみ）/ No reaction (separation process only)',
            '各ストリームの組成合計は1.0と仮定 / Stream compositions sum to 1.0',
        ],
        heat_balance: [
            '比熱は Shomate 方程式で温度依存性を考慮 / Heat capacity from Shomate equation (temperature-dependent)',
            '相変化がある場合は蒸発潜熱を含む / Latent heat included when phase change occurs',
            `効率 η = ${params.efficiency || 1.0} を適用 / Efficiency η applied to total duty`,
            '圧力降下は無視 / Pressure drop neglected',
        ],
        extraction: [
            'Kremser の式による多段抽出計算 / Kremser equation for multistage extraction',
            '分配係数は修正UNIFAC法で推定 / Distribution coefficient estimated by modified UNIFAC',
            '向流抽出を仮定 / Countercurrent extraction assumed',
            '各段で平衡に到達すると仮定 / Equilibrium reached at each stage',
        ],
        absorption: [
            'Kremser の式によるガス吸収計算 / Kremser equation for gas absorption',
            'ヘンリーの法則が成立する希薄溶液を仮定 / Dilute solution assumption (Henry\'s law applicable)',
            '向流接触を仮定 / Countercurrent contact assumed',
            '等温操作を仮定 / Isothermal operation assumed',
        ],
        lcoh: [
            '均等化原価法 (Levelized Cost) による経済評価 / Levelized cost methodology',
            // discount_rate is already a percent (schema: unit "%", default 6.0).
            `割引率 ${Number(params.discount_rate ?? 6).toFixed(1)}% で資本回収係数を計算 / CRF calculated at given discount rate`,
            `プロジェクト期間 ${params.project_lifetime || 20} 年 / Project lifetime applied`,
            'インフレ・為替変動は考慮しない / Inflation and exchange rate fluctuations not considered',
        ],
    };
    return [...common, ...(specific[type] || [])];
}

// Keys the report never lists as plain rows: shown elsewhere, or a copy of the inputs.
const REPORT_SKIP_KEYS = ['calculation_steps', 'sensitivity_data', 'lcoh_breakdown', 'conditions'];

// Labels for keys inside nested outputs (phase_info, balance_check, annual_costs).
const REPORT_NESTED_LABELS = {
    inlet_phase: '入口相 / Inlet Phase',
    outlet_phase: '出口相 / Outlet Phase',
    boiling_point: '沸点 / Boiling Point (K)',
    has_phase_change: '相変化 / Phase Change',
    flow_rate: '流量 / Flow Rate',
    composition: '組成 / Composition',
    component_flows: '成分流量 / Component Flows',
    inlet: '入口 / Inlet',
    outlet: '出口 / Outlet',
    difference: '差分 / Difference',
    relative_error: '相対誤差 / Relative Error',
    capex_annualized: '設備費（年換算）/ CAPEX (annualized)',
    energy: 'エネルギー費 / Energy',
    fixed_opex: '固定運転費 / Fixed OPEX',
    labor: '人件費 / Labor',
    maintenance: '保守費 / Maintenance',
    stack_replacement: 'スタック交換費 / Stack Replacement',
    water: '用水費 / Water',
    carbon: '炭素コスト / Carbon Cost',
    revenue: '収入 / Revenue',
    total: '合計 / Total'
};

// Readable names for coded input values.
const REPORT_VALUE_LABELS = {
    production_method: {
        pem_electrolysis: 'PEM電解 / PEM Electrolysis',
        alkaline_electrolysis: 'アルカリ電解 / Alkaline Electrolysis',
        soec_electrolysis: 'SOEC電解 / SOEC Electrolysis',
        smr: '水蒸気改質 / SMR (Gray H₂)',
        smr_ccs: '水蒸気改質＋CCS / SMR + CCS (Blue H₂)',
        atr_ccs: '自己熱改質＋CCS / ATR + CCS (Blue H₂)'
    },
    phase: { liquid: '液相 / liquid', vapor: '気相 / vapor', unknown: '不明 / unknown' }
};

// Fallback label for a key with no entry: "feed_stage" -> "feed stage".
function humanizeKey(key) {
    return REPORT_NESTED_LABELS[key] || String(key).replace(/_/g, ' ');
}

const PROPERTY_NAMES_JA = {
    vapor_pressure: '蒸気圧', liquid_density: '液密度', liquid_viscosity: '液粘度',
    heat_of_vaporization: '蒸発熱', surface_tension: '表面張力', boiling_point: '沸点'
};

// "蒸気圧 / Vapor Pressure" for a property code.
function propertyLabel(code) {
    const en = typeof PROPERTIES !== 'undefined' && PROPERTIES[code] ? PROPERTIES[code].name : humanizeKey(code);
    return PROPERTY_NAMES_JA[code] ? `${PROPERTY_NAMES_JA[code]} / ${en}` : en;
}

// A value as the report shows it: coded values by name, numbers formatted.
function reportValue(key, value) {
    if (key === 'property' && typeof value === 'string') return propertyLabel(value);
    if (REPORT_VALUE_LABELS[key]?.[value]) return REPORT_VALUE_LABELS[key][value];
    if (/_phase$/.test(key) && REPORT_VALUE_LABELS.phase[value]) return REPORT_VALUE_LABELS.phase[value];
    return formatReportValue(value);
}

function generateReportContent(type, data) {
    const { params, result } = data;
    let html = '';
    let sectionNo = 0;
    const openSection = (title) => `<div class="section"><div class="section-title">${++sectionNo}. ${escapeHtml(title)}</div>`;
    const kvRow = (label, value) => `<tr><th>${escapeHtml(label)}</th><td>${escapeHtml(value)}</td></tr>`;
    const paramLabels = getParamLabels(type);
    const outputLabels = getOutputLabels(type);

    // Input conditions
    html += openSection('計算条件 / Input Conditions') + '<table class="kv">';
    for (const [key, value] of Object.entries(params)) {
        html += kvRow(paramLabels[key] || humanizeKey(key), reportValue(key, value));
    }
    html += '</table></div>';

    // Assumptions
    html += openSection('前提条件・仮定 / Assumptions') + '<ul class="assumptions">';
    getAssumptions(type, params).forEach(a => {
        html += `<li>${escapeHtml(a)}</li>`;
    });
    html += '</ul></div>';

    // Results: the headline answer first, then every scalar output
    if (result) {
        html += openSection('計算結果 / Results');
        html += generateMainResult(type, result);
        html += '<table class="kv">';
        for (const [key, value] of Object.entries(result)) {
            if (REPORT_SKIP_KEYS.includes(key)) continue;
            if (value !== null && typeof value === 'object') continue;
            html += kvRow(outputLabels[key] || humanizeKey(key), reportValue(key, value));
        }
        html += '</table></div>';
    }

    // LCOH cost breakdown
    if (type === 'lcoh' && result?.lcoh_breakdown) {
        const breakdownLabels = {
            capex: '設備費 / CAPEX',
            energy: 'エネルギー費 / Energy',
            opex: '固定運転費 / Fixed OPEX',
            labor: '人件費 / Labor',
            maintenance: '保守費 / Maintenance',
            stack_replacement: 'スタック交換費 / Stack Replacement',
            water: '用水費 / Water',
            carbon: '炭素コスト / Carbon Cost',
            revenue_offset: '収入控除 / Revenue Offset'
        };
        html += openSection('コスト内訳 / Cost Breakdown (EUR/kg H₂)') + '<table class="kv">';
        for (const [key, value] of Object.entries(result.lcoh_breakdown)) {
            if (key === 'total') continue;
            const num = Number(value);
            html += kvRow(breakdownLabels[key] || humanizeKey(key), Number.isFinite(num) ? num.toFixed(3) : '-');
        }
        html += '</table></div>';
    }

    // Structured outputs (streams, balance checks, annual costs), flattened to rows
    if (result) {
        const objectEntries = Object.entries(result).filter(([key, value]) =>
            value !== null && typeof value === 'object' && !REPORT_SKIP_KEYS.includes(key));
        if (objectEntries.length) {
            html += openSection('内訳データ / Detailed Outputs');
            objectEntries.forEach(([key, value]) => {
                html += `<div class="sub-title">${escapeHtml(outputLabels[key] || humanizeKey(key))}</div>`;
                html += '<table class="kv">';
                flattenForReport(value).forEach(([path, v, leafKey]) => {
                    html += kvRow(path, reportValue(leafKey, v));
                });
                html += '</table>';
            });
            html += '</div>';
        }
    }

    // Calculation steps (formulas and derivation)
    if (result?.calculation_steps?.length) {
        html += openSection('計算過程 / Calculation Steps');
        result.calculation_steps.forEach((step, i) => {
            html += `<div class="step">
                <div class="step-title">(${i + 1}) ${escapeHtml(stepTitle(step))}</div>
                ${renderStepBody(step)}
            </div>`;
        });
        html += '</div>';
    }

    return html;
}

// Nested outputs become "Feed：組成 / Composition：benzene" rows. Arrays of named records
// (streams) use the record's name instead of its index.
function flattenForReport(value, prefix = '') {
    const rows = [];
    // Full-width colon between levels: labels themselves already contain " / ".
    const join = (key) => (prefix ? `${prefix}：${key}` : String(key));
    if (Array.isArray(value)) {
        if (value.every(v => v === null || typeof v !== 'object')) {
            rows.push([prefix || '-', value, '']);
            return rows;
        }
        value.forEach((item, i) => {
            const name = item && typeof item === 'object' && item.name ? item.name : String(i + 1);
            if (item && typeof item === 'object') {
                const { name: _omit, ...rest } = item;
                rows.push(...flattenForReport(item.name ? rest : item, join(name)));
            } else {
                rows.push([join(name), item, '']);
            }
        });
        return rows;
    }
    for (const [k, v] of Object.entries(value)) {
        if (v !== null && typeof v === 'object') {
            rows.push(...flattenForReport(v, join(humanizeKey(k))));
        } else {
            rows.push([join(humanizeKey(k)), v, k]);
        }
    }
    return rows;
}

// The headline answer, underlined twice as on a hand calculation.
// Values and units follow what the result panel shows on screen.
function generateMainResult(type, result) {
    if (!result) return '';
    const answer = (label, value, unit = '') => `<div class="answer">
        <span class="answer-label">${escapeHtml(label)}</span>
        <span class="answer-value">${escapeHtml(value)}${unit ? `<span class="answer-unit">${escapeHtml(unit)}</span>` : ''}</span>
    </div>`;
    const num = (v, digits) => (v != null && Number.isFinite(Number(v))
        ? Number(v).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })
        : '-');
    const pct = (v) => (v != null && Number.isFinite(Number(v)) ? (Number(v) * 100).toFixed(1) : '-');

    switch (type) {
        case 'property': {
            const p = (typeof PROPERTIES !== 'undefined' && PROPERTIES[result.property]) || null;
            const label = propertyLabel(result.property || 'value');
            if (p && result.value != null) return answer(label, formatReportValue(result.value * p.factor), p.unit);
            return answer(label, formatReportValue(result.value), result.unit || '');
        }
        case 'distillation':
            // actual_stages = round(N) + 1, the reboiler counted as a stage.
            return answer('理論段数（リボイラー含む）/ Theoretical Stages', String(result.actual_stages ?? '-'), '段');
        case 'mass_balance':
            return answer('収支閉合率 / Mass Closure', num(result.closure, 2), '%');
        case 'heat_balance':
            return answer('所要熱量（効率考慮）/ Actual Heat Duty', num(result.actual_heat_duty, 1), 'kW');
        case 'extraction':
            return answer('抽出率 / Recovery', pct(result.recovery), '%');
        case 'absorption':
            return answer('除去率 / Removal Efficiency', pct(result.removal_efficiency), '%');
        case 'lcoh':
            return answer('水素製造原価 / LCOH', num(result.lcoh, 2), 'EUR/kg H₂');
        default:
            return '';
    }
}

// Labels for the keys each form actually sends (see forms.js).
function getParamLabels(type) {
    const common = {
        substance: '物質名 / Substance',
        temperature: '温度 / Temperature (K)',
        pressure: '圧力 / Pressure (Pa)',
        components: '成分 / Components'
    };
    const specific = {
        property: { property: '推算物性 / Property' },
        distillation: {
            light_component: '軽沸成分 / Light Component',
            heavy_component: '重沸成分 / Heavy Component',
            feed_flow_rate: '原料流量 / Feed Flow (kmol/h)',
            feed_composition: '原料組成（軽沸モル分率）/ Feed Composition',
            distillate_purity: '留出液純度（軽沸）/ Distillate Purity',
            bottoms_purity: '缶出液純度（重沸）/ Bottoms Purity',
            reflux_ratio_factor: '還流比係数 R/Rmin / Reflux Ratio Factor'
        },
        mass_balance: {
            feed_flow_rate: '原料流量 / Feed Flow (mol/s)',
            feed_composition: '原料組成（第1成分）/ Feed Composition',
            distillate_composition: '留出液組成（第1成分）/ Distillate Composition',
            bottoms_composition: '缶出液組成（第1成分）/ Bottoms Composition'
        },
        heat_balance: {
            flow_rate: '流量 / Flow Rate (mol/s)',
            inlet_temperature: '入口温度 / Inlet Temperature (K)',
            outlet_temperature: '出口温度 / Outlet Temperature (K)',
            efficiency: '熱効率 / Efficiency',
            phase_change: '相変化を考慮 / Phase Change'
        },
        extraction: {
            solute: '溶質 / Solute',
            carrier: 'キャリア / Carrier',
            solvent: '抽剤 / Solvent',
            feed_flow_rate: '原料流量 / Feed Flow (kmol/h)',
            feed_composition: '原料組成（溶質モル分率）/ Feed Composition',
            solvent_flow_rate: '抽剤流量 / Solvent Flow (kmol/h)',
            recovery: '目標抽出率 / Target Recovery',
            stages: '指定段数 / Specified Stages'
        },
        absorption: {
            gas_component: '吸収成分 / Gas Component',
            carrier_gas: 'キャリアガス / Carrier Gas',
            solvent: '吸収液 / Solvent',
            gas_flow_rate: 'ガス流量 / Gas Flow (kmol/h)',
            inlet_gas_composition: '入口ガス組成 / Inlet Gas Composition',
            removal_efficiency: '目標除去率 / Target Removal',
            liquid_flow_rate: '液流量 / Liquid Flow (kmol/h)'
        },
        lcoh: {
            production_method: '製造方法 / Production Method',
            capacity: '設備容量 / Capacity (MW)',
            electricity_price: '電力単価 / Electricity Price (EUR/MWh)',
            natural_gas_price: 'ガス単価 / Gas Price (EUR/MWh)',
            operating_hours: '稼働時間 / Operating Hours (h/year)',
            capex_per_kw: 'CAPEX単価 / CAPEX (EUR/kW)',
            opex_percent: '固定OPEX率 / Fixed OPEX (% of CAPEX)',
            discount_rate: '割引率 / Discount Rate (%)',
            project_lifetime: 'プロジェクト期間 / Project Lifetime (years)',
            carbon_price: '炭素価格 / Carbon Price (EUR/t)',
            subsidies: '生産補助 / Subsidy (EUR/kg)',
            water_price: '水単価 / Water Price (EUR/m³)',
            capex_subsidy_percent: 'CAPEX補助率 / CAPEX Subsidy (%)',
            capex_subsidy_amount: 'CAPEX補助額 / CAPEX Subsidy (EUR)',
            maintenance_days: '保守停止日数 / Maintenance Days (days/year)',
            labor_cost: '人件費 / Labor Cost (EUR/year)',
            maintenance_cost: '保守費 / Maintenance Cost (EUR/year)'
        }
    };
    return { ...common, ...(specific[type] || {}) };
}

// Labels for the keys each skill returns. Per type, because the same key can
// mean different things (extraction `recovery` is a result, not a target).
function getOutputLabels(type) {
    const specific = {
        property: {
            value: '値 / Value',
            unit: '単位 / Unit',
            substance: '物質名 / Substance',
            property: '推算物性 / Property'
        },
        distillation: {
            minimum_reflux_ratio: '最小還流比 Rmin / Minimum Reflux Ratio',
            actual_reflux_ratio: '操作還流比 R / Reflux Ratio',
            minimum_stages: '最小理論段数 Nmin / Minimum Stages',
            actual_stages: '理論段数（リボイラー含む）/ Theoretical Stages',
            feed_stage: '原料供給段（塔頂から）/ Feed Stage',
            distillate_flow_rate: '留出液流量 D / Distillate Flow (kmol/h)',
            bottoms_flow_rate: '缶出液流量 B / Bottoms Flow (kmol/h)',
            condenser_duty: '凝縮器熱負荷 Qc / Condenser Duty (kW)',
            reboiler_duty: '再沸器熱負荷 Qr / Reboiler Duty (kW)',
            relative_volatility: '相対揮発度 α / Relative Volatility',
            column_diameter: '塔径 / Column Diameter (m)',
            vapor_flow_rate: '塔頂蒸気流量 V / Vapor Flow (kmol/h)',
            liquid_flow_rate_rectifying: '精留部液流量 L / Rectifying Liquid Flow (kmol/h)'
        },
        mass_balance: {
            closure: '収支閉合率 / Mass Closure (%)',
            basis: '計算基準 / Basis',
            inlet_total: '入口合計 / Inlet Total',
            outlet_total: '出口合計 / Outlet Total',
            inlet_streams: '入口ストリーム / Inlet Streams',
            outlet_streams: '出口ストリーム / Outlet Streams',
            balance_check: '成分収支チェック / Balance Check'
        },
        heat_balance: {
            sensible_heat: '顕熱 / Sensible Heat (kW)',
            latent_heat: '潜熱 / Latent Heat (kW)',
            reaction_heat: '反応熱 / Reaction Heat (kW)',
            total_heat_duty: '総熱量 / Total Heat Duty (kW)',
            actual_heat_duty: '所要熱量（効率考慮）/ Actual Heat Duty (kW)',
            inlet_enthalpy: '入口エンタルピー / Inlet Enthalpy',
            outlet_enthalpy: '出口エンタルピー / Outlet Enthalpy',
            phase_info: '相状態 / Phase Information'
        },
        extraction: {
            extraction_factor: '抽出係数 E / Extraction Factor',
            distribution_coefficient: '分配係数 m / Distribution Coefficient',
            actual_stages: '理論段数 N / Stages',
            recovery: '抽出率 / Recovery',
            raffinate_flow_rate: 'ラフィネート流量 / Raffinate Flow (kmol/h)',
            raffinate_composition: 'ラフィネート溶質組成 / Raffinate Composition',
            extract_flow_rate: 'エキストラクト流量 / Extract Flow (kmol/h)',
            extract_composition: 'エキストラクト溶質組成 / Extract Composition',
            solute_in_raffinate: 'ラフィネート中溶質 / Solute in Raffinate (kmol/h)',
            solute_in_extract: 'エキストラクト中溶質 / Solute in Extract (kmol/h)'
        },
        absorption: {
            absorption_factor: '吸収係数 A / Absorption Factor',
            henry_constant: 'ヘンリー定数 H / Henry Constant (Pa)',
            actual_stages: '理論段数 N / Stages',
            ntu: '移動単位数 / NTU',
            removal_efficiency: '除去率 / Removal Efficiency',
            liquid_gas_ratio: '液ガス比 L/G / L/G Ratio',
            min_liquid_gas_ratio: '最小液ガス比 (L/G)min / Minimum L/G Ratio',
            outlet_gas_flow: '出口ガス流量 / Outlet Gas Flow (kmol/h)',
            outlet_gas_composition: '出口ガス組成 / Outlet Gas Composition',
            outlet_liquid_flow: '出口液流量 / Outlet Liquid Flow (kmol/h)',
            outlet_liquid_composition: '出口液組成 / Outlet Liquid Composition',
            absorbed_amount: '吸収量 / Absorbed Amount (kmol/h)'
        },
        lcoh: {
            lcoh: '水素製造原価 / LCOH (EUR/kg H₂)',
            annual_h2_production: '年間生産量 / Annual Production (kg/year)',
            total_capex: '総CAPEX / Total CAPEX (EUR)',
            energy_efficiency: 'エネルギー効率 / Energy Efficiency (%)',
            carbon_intensity: 'CO₂原単位 / Carbon Intensity (kg CO₂/kg H₂)',
            production_method: '製造方法 / Production Method',
            capacity_mw: '設備容量 / Capacity (MW)',
            operating_hours: '稼働時間 / Operating Hours (h/year)',
            annual_costs: '年間費用 / Annual Costs (EUR/year)'
        }
    };
    return specific[type] || {};
}

// ---------- Formula rendering ----------
// Calculation steps arrive as plain-text lines that mix Japanese prose, unit
// strings and formulas ("温度 T = 373.15 K", "α_top (x=0.950) = 2.632",
// "Y = 1 - exp[(1+54.4X)/(11+117.2X) × (X-1)/√X]"). Lines with an equation
// sign or math operator go through KaTeX; prose and "label: value" lines stay
// as text. Anything KaTeX rejects falls back to text.

const GREEK_TEX = {
    α: '\\alpha', β: '\\beta', γ: '\\gamma', δ: '\\delta', ε: '\\varepsilon',
    η: '\\eta', θ: '\\theta', κ: '\\kappa', λ: '\\lambda', μ: '\\mu', ν: '\\nu',
    π: '\\pi', ρ: '\\rho', σ: '\\sigma', τ: '\\tau', φ: '\\phi', χ: '\\chi',
    ψ: '\\psi', ω: '\\omega', Γ: '\\Gamma', Δ: '\\Delta', Θ: '\\Theta',
    Λ: '\\Lambda', Π: '\\Pi', Σ: '\\Sigma', Φ: '\\Phi', Ψ: '\\Psi', Ω: '\\Omega'
};
const SYMBOL_TEX = {
    '×': '\\times ', '÷': '\\div ', '·': '\\cdot ', '*': '\\cdot ', '≈': '\\approx ',
    '≥': '\\geq ', '≤': '\\leq ', '≠': '\\neq ', '→': '\\rightarrow ', '←': '\\leftarrow ',
    '∑': '\\sum ', '∫': '\\int ', '∞': '\\infty ', '±': '\\pm ', '∝': '\\propto ',
    '<': '<', '>': '>', '=': '=', '+': '+', '-': '-', '−': '-', '/': '/',
    '(': '(', ')': ')', '[': '[', ']': ']', '|': '|', ',': ',\\,', '.': '.',
    ':': '{:}\\,', ';': ';', '!': '!', "'": "'",
    '%': '\\%', '#': '\\#', '&': '\\&', '$': '\\$', '{': '\\{', '}': '\\}', '~': '\\sim '
};
const SUPER_DIGITS = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9' };
const SUB_DIGITS = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9' };
const MATH_FUNCS = ['ln', 'log', 'exp', 'sin', 'cos', 'tan', 'max', 'min'];
const GREEK_RE = /[Α-Ωα-ω]/;

function texEscapeText(s) {
    return s.replace(/[\\{}%#&$_^~]/g, ch => ({
        '\\': '\\textbackslash{}', '~': '\\textasciitilde{}', '^': '\\textasciicircum{}'
    }[ch] || '\\' + ch));
}

// Index of the ')' that closes the '(' at `open`, or -1.
function matchParen(s, open) {
    let depth = 0;
    for (let j = open; j < s.length; j++) {
        if (s[j] === '(') depth++;
        else if (s[j] === ')' && --depth === 0) return j;
    }
    return -1;
}

// Plain-text formula -> LaTeX. Returns null for text that is not a formula.
function formulaToKatex(text) {
    if (!text || !text.trim()) return null;
    if (!/[=≈≤≥<>^√∑∫]|[A-Za-zΑ-ω]_[A-Za-z0-9]/.test(text)) return null;
    return toTex(text.trim());
}

function toTex(s) {
    const out = [];
    let i = 0;
    // Math mode drops ordinary spaces, so a space written between two
    // operands ("373.15 K", "N = 6 段") is kept as an explicit one.
    let prevKind = null;
    let pendingSpace = false;
    const push = (tex, kind) => {
        if (pendingSpace && prevKind && prevKind !== 'op' && kind !== 'op') out.push('\\ ');
        pendingSpace = false;
        out.push(tex);
        prevKind = kind;
    };
    // Read an argument for ^ or √: a bracketed group, or the next number/name.
    const readArg = () => {
        if (s[i] === '(') {
            const close = matchParen(s, i);
            if (close > 0) {
                const inner = s.slice(i + 1, close);
                i = close + 1;
                return toTex(inner);
            }
        }
        const m = /^(\d+(?:\.\d+)?|[A-Za-z]+|[Α-Ωα-ω])/.exec(s.slice(i));
        if (m) {
            i += m[0].length;
            return GREEK_TEX[m[0]] || (m[0].length > 1 && /[A-Za-z]/.test(m[0]) ? `\\text{${m[0]}}` : m[0]);
        }
        return '';
    };

    while (i < s.length) {
        const ch = s[i];
        const rest = s.slice(i);

        if (/\s/.test(ch)) { pendingSpace = true; i++; continue; }

        // Number (1.2e-05, 101325, 0.5)
        let m = /^\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(rest);
        if (m) {
            const n = m[0].replace(/([eE])([+-]?\d+)$/, (_, __, exp) => `\\times10^{${Number(exp)}}`);
            push(n, 'num');
            i += m[0].length;
            continue;
        }

        // Name with optional subscript: x_D, R_min, α_top, Cp_liq, discount_rate
        m = /^([A-Za-z]+|[Α-Ωα-ω])(?:_([A-Za-z0-9Α-Ωα-ω]+))?/.exec(rest);
        if (m) {
            const [whole, base, sub] = m;
            i += whole.length;
            if (!sub && MATH_FUNCS.includes(base)) { push(`\\${base} `, 'op'); continue; }
            // snake_case identifiers (discount_rate, capex_per_kw) read as words
            if (sub && base.length > 3 && /^[a-z]+$/.test(base)) {
                let word = whole;
                const more = /^(?:_[A-Za-z0-9]+)+/.exec(s.slice(i));
                if (more) { word += more[0]; i += more[0].length; }
                push(`\\text{${texEscapeText(word)}}`, 'word');
                continue;
            }
            const baseTex = GREEK_TEX[base] || (base.length > 1 ? `\\text{${base}}` : base);
            let tex = baseTex;
            if (sub) {
                const subTex = [...sub].every(c => GREEK_RE.test(c))
                    ? [...sub].map(c => GREEK_TEX[c]).join(' ')
                    : (sub.length > 1 ? `\\text{${sub}}` : sub);
                tex += `_{${subTex}}`;
            }
            push(tex, base.length > 1 && !sub ? 'word' : 'var');
            continue;
        }

        if (ch === '^') {
            i++;
            push(`^{${readArg()}}`, 'op');
            continue;
        }
        if (ch === '√') {
            i++;
            push(`\\sqrt{${readArg()}}`, 'op');
            continue;
        }
        // Subscript after a bracket: (L/G)_min
        if (ch === '_') {
            const sm = /^_([A-Za-z0-9]+)/.exec(rest);
            if (sm) {
                push(`_{${sm[1].length > 1 ? `\\text{${sm[1]}}` : sm[1]}}`, 'op');
                i += sm[0].length;
            } else {
                push('\\_', 'op');
                i++;
            }
            continue;
        }
        // y*, x*: the equilibrium value when the star closes a name;
        // otherwise a product (mol*K).
        if (ch === '*' && i > 0 && /[A-Za-z0-9)Α-ω]/.test(s[i - 1]) && !/[A-Za-z0-9(]/.test(s[i + 1] || '')) {
            push('^{*}', 'op');
            i++;
            continue;
        }

        // Unicode super/subscript digits: τ³, log₁₀
        if (SUPER_DIGITS[ch] || SUB_DIGITS[ch]) {
            const table = SUPER_DIGITS[ch] ? SUPER_DIGITS : SUB_DIGITS;
            let digits = '';
            while (i < s.length && table[s[i]]) digits += table[s[i++]];
            push(`${table === SUPER_DIGITS ? '^' : '_'}{${digits}}`, 'op');
            continue;
        }

        if (SYMBOL_TEX[ch] !== undefined) { push(SYMBOL_TEX[ch], 'op'); i++; continue; }

        // Anything else (Japanese, °C, full-width brackets, ✓) stays as text.
        let run = '';
        while (i < s.length && !/[\sA-Za-z0-9_^√]/.test(s[i]) && SYMBOL_TEX[s[i]] === undefined
               && !GREEK_RE.test(s[i]) && !SUPER_DIGITS[s[i]] && !SUB_DIGITS[s[i]]) {
            run += s[i++];
        }
        if (run) {
            push(`\\text{${texEscapeText(run)}}`, 'word');
        } else {
            push(`\\text{${texEscapeText(ch)}}`, 'word');
            i++;
        }
    }
    return out.join('');
}

// Render one formula line: KaTeX when it is a formula, escaped text otherwise.
function renderFormula(text) {
    if (!text) return '';
    if (typeof window !== 'undefined' && window.katex) {
        const tex = formulaToKatex(text);
        if (tex) {
            try {
                return window.katex.renderToString(tex, { throwOnError: true, strict: 'ignore', displayMode: false });
            } catch (_) { /* not valid TeX: show the text as written */ }
        }
    }
    return escapeHtml(text);
}

// Formula lines keep their indentation (sub-items under "入力:") and blank
// lines become a small gap between groups.
function renderFormulaLines(lines) {
    return lines.map(line => {
        const s = String(line ?? '');
        if (!s.trim()) return '<div class="fl-gap"></div>';
        const indent = s.length - s.trimStart().length;
        const style = indent ? ` style="padding-left:${(indent * 0.5).toFixed(1)}em"` : '';
        return `<div class="fl"${style}>${renderFormula(s.trim())}</div>`;
    }).join('');
}

// Step inputs listed as "name = value", as text: keys are API names
// (electricity_price_eur_mwh) and values are often preformatted ("6.0%").
function renderValueLines(values) {
    return Object.entries(values)
        .map(([k, v]) => `<div class="fl">${escapeHtml(k)} = ${escapeHtml(formatReportValue(v))}</div>`)
        .join('');
}

// Named apart from spreadsheet.js's global formatValue, which loads later
// and would otherwise replace this one.
function formatReportValue(val) {
    if (val === null || val === undefined) return '-';
    if (typeof val === 'boolean') return val ? 'Yes' : 'No';
    if (typeof val === 'number') {
        if (!Number.isFinite(val)) return String(val);
        if (val === 0) return '0';  // also -0, which toLocaleString prints as "-0"
        if (Number.isInteger(val)) return val.toLocaleString('en-US');
        const abs = Math.abs(val);
        // Very small or very large: keep 4 significant figures instead of
        // rounding to 0 (outlet compositions are ~1e-3 to 1e-8).
        if (abs < 1e-3 || abs >= 1e9) return val.toExponential(3);
        if (abs >= 1000) return val.toLocaleString('en-US', { maximumFractionDigits: 2 });
        return String(Number(val.toPrecision(5)));
    }
    if (Array.isArray(val)) return val.map(formatReportValue).join(', ');
    if (typeof val === 'object') return JSON.stringify(val);
    return String(val);
}

function downloadReport(type) {
    const html = generateReport(type);
    if (!html) return;

    const timestamp = new Date().toISOString().slice(0, 19).replace(/[:-]/g, '');
    const filename = `chemeng_${type}_report_${timestamp}.pdf`;

    if (typeof window.html2pdf === 'undefined') {
        // Fallback: HTML download if html2pdf not loaded
        const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename.replace('.pdf', '.html');
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        toast(tr('レポートをHTMLで保存しました', 'Report saved as HTML'));
        return;
    }

    toast(tr('PDFを作成中...', 'Creating PDF...'), 'info');

    const container = document.createElement('div');
    container.innerHTML = html;
    const reportBody = container.querySelector('.report-container');
    if (!reportBody) {
        toast(tr('レポートを作成できませんでした', 'Could not create the report'), 'error');
        return;
    }

    // The <style> in the generated <head> is dropped when only the body is taken,
    // so carry the same stylesheet along inside the element being rendered.
    const style = document.createElement('style');
    style.textContent = REPORT_CSS;
    reportBody.prepend(style);

    document.body.appendChild(reportBody);

    window.html2pdf().set({
        margin: [10, 10, 10, 10],
        filename: filename,
        image: { type: 'jpeg', quality: 0.95 },
        html2canvas: { scale: 2, useCORS: true, logging: false },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
        pagebreak: { mode: ['avoid-all', 'css', 'legacy'] }
    }).from(reportBody).save().then(() => {
        document.body.removeChild(reportBody);
        toast(tr('PDFレポートを保存しました', 'PDF report saved'), 'success');
    }).catch(err => {
        document.body.removeChild(reportBody);
        toast(tr('PDFを作成できませんでした: ', 'Could not create PDF: ') + err.message, 'error');
    });
}

// ==================== Export ====================
function download(content, filename, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.click();
    URL.revokeObjectURL(url);
    toast(tr(`${filename} を保存しました`, `Saved ${filename}`));
}

// Universal JSON Export (importable format)
function exportJSON(skillId) {
    const typeKey = skillId === 'property_estimation' ? 'property' : skillId;
    const data = lastCalculationData[typeKey];
    if (!data) return toast(tr('出力するデータがありません。先に計算を実行してください', 'Nothing to export. Run a calculation first'), 'warning');

    const exportData = {
        skill_id: skillId,
        parameters: data.params,
        results: data.result,
        timestamp: data.timestamp || new Date().toISOString()
    };

    download(JSON.stringify(exportData, null, 2),
             `chemeng_${skillId}_${Date.now()}.json`,
             'application/json');
}

// Universal CSV Export
function exportCSV(skillId) {
    const typeKey = skillId === 'property_estimation' ? 'property' : skillId;
    const data = lastCalculationData[typeKey];
    if (!data) return toast(tr('出力するデータがありません。先に計算を実行してください', 'Nothing to export. Run a calculation first'), 'warning');

    const { params, result } = data;
    let csv = '';

    // Build CSV based on skill type
    if (skillId === 'property_estimation' || skillId === 'property') {
        const p = PROPERTIES[params.property] || { name: params.property, unit: '', factor: 1 };
        csv = `Substance,Property,Value,Unit,Temperature (K),Pressure (Pa)\n`;
        csv += `${params.substance},${p.name},${(result.value * p.factor).toFixed(4)},${p.unit},${params.temperature},${params.pressure}`;
    } else {
        // Generic CSV for other skill types
        csv = `Parameter,Value\n`;
        Object.entries(params).forEach(([key, val]) => {
            csv += `[Input] ${key},${formatCSVValue(val)}\n`;
        });
        csv += `\nResult,Value\n`;
        Object.entries(result).forEach(([key, val]) => {
            if (key !== 'calculation_steps' && key !== 'lcoh_breakdown' && key !== 'sensitivity_data') {
                csv += `[Output] ${key},${formatCSVValue(val)}\n`;
            }
        });
    }

    download(csv, `chemeng_${skillId}_${Date.now()}.csv`, 'text/csv');
}

function formatCSVValue(val) {
    if (val === null || val === undefined) return '';
    if (typeof val === 'number') return val.toString();
    let str;
    if (typeof val === 'object') {
        str = JSON.stringify(val);
    } else {
        str = String(val);
    }
    // Escape double quotes by doubling them, then wrap in quotes
    str = str.replace(/"/g, '""');
    // Prevent CSV formula injection (=, +, -, @, tab, CR)
    if (/^[=+\-@\t\r]/.test(str)) {
        str = "'" + str;
    }
    return `"${str}"`;
}

// ==================== Prompt Template Generation ====================
async function downloadPromptTemplate(skillId) {
    const template = generatePromptTemplate(skillId);
    download(template, `chemeng_${skillId}_template.txt`, 'text/plain');
}

function generatePromptTemplate(skillId) {
    const skillName = SKILL_NAMES[skillId] || { ja: skillId, en: skillId };
    const params = SKILL_PARAMS[skillId] || [];

    let template = `${'='.repeat(80)}\n`;
    template += `ChemEng - ${skillName.ja} / ${skillName.en} - Prompt Template\n`;
    template += `${'='.repeat(80)}\n\n`;

    template += `【使い方 / How to Use】\n`;
    template += `1. 下の「YOUR DATA」セクションにパラメータを入力してください\n`;
    template += `   Fill in your parameters in the "YOUR DATA" section below\n`;
    template += `2. このテンプレートをClaude等のLLMに送信してください\n`;
    template += `   Send this template to an LLM (like Claude)\n`;
    template += `3. 出力されたJSONをChemEngにインポートしてください\n`;
    template += `   Import the output JSON into ChemEng\n\n`;

    template += `${'='.repeat(80)}\n`;
    template += `【パラメータ説明 / Parameter Description】\n`;
    template += `${'='.repeat(80)}\n\n`;

    params.forEach((p, idx) => {
        template += `${idx + 1}. ${p.name} ${p.required ? '(必須/Required)' : '(オプション/Optional)'}\n`;
        template += `   - ${p.ja} / ${p.en}\n`;
        if (p.unit) template += `   - 単位/Unit: ${p.unit}\n`;
        if (p.default !== undefined) template += `   - デフォルト/Default: ${p.default}\n`;
        if (p.range) template += `   - 範囲/Range: ${p.range}\n`;
        if (p.choices) template += `   - 選択肢/Choices: ${p.choices}\n`;
        if (p.example !== undefined) template += `   - 例/Example: ${JSON.stringify(p.example)}\n`;
        template += `\n`;
    });

    template += `${'='.repeat(80)}\n`;
    template += `【YOUR DATA / あなたのデータ】\n`;
    template += `${'='.repeat(80)}\n\n`;

    params.forEach(p => {
        template += `${p.name}: _______________\n`;
    });

    template += `\n${'='.repeat(80)}\n`;
    template += `【LLMへの指示 / Instructions for LLM】\n`;
    template += `${'='.repeat(80)}\n\n`;
    template += `上記のデータを以下のJSON形式で出力してください。\n`;
    template += `空欄のフィールドは省略してください。\n\n`;
    template += `Please convert the above data to this JSON format.\n`;
    template += `Omit fields that are empty.\n\n`;

    const exampleParams = {};
    params.forEach(p => {
        if (p.example !== undefined) {
            exampleParams[p.name] = p.example;
        } else if (p.default !== undefined) {
            exampleParams[p.name] = p.default;
        }
    });

    template += `{\n`;
    template += `  "skill_id": "${skillId}",\n`;
    template += `  "parameters": ${JSON.stringify(exampleParams, null, 4).split('\n').map((line, i) => i === 0 ? line : '  ' + line).join('\n')}\n`;
    template += `}\n\n`;

    template += `${'='.repeat(80)}\n`;
    template += `ChemEng v1.0.0 | Chemical Engineering Calculator\n`;
    template += `${'='.repeat(80)}\n`;

    return template;
}

// ==================== Import ====================
async function handleImportFile(file) {
    if (!file || !file.name.endsWith('.json')) {
        showImportError('Please select a valid JSON file / 有効なJSONファイルを選択してください');
        return;
    }

    try {
        const text = await file.text();
        const data = JSON.parse(text);

        // Batch format detection: { cases: [...] }
        if (Array.isArray(data.cases) && data.cases.length > 0) {
            const validSkills = Object.keys(SKILL_NAMES);
            const errors = [];
            data.cases.forEach((c, i) => {
                if (!c.skill_id || !c.parameters) {
                    errors.push(`Case ${i + 1}: missing skill_id or parameters`);
                } else if (!validSkills.includes(c.skill_id)) {
                    errors.push(`Case ${i + 1}: unknown skill "${c.skill_id}"`);
                }
            });
            if (errors.length > 0) {
                showImportError(errors.join('\n'));
                return;
            }
            if (data.cases.length > 50) {
                showImportError('Maximum 50 cases per batch / 一括実行は最大50件です');
                return;
            }
            pendingImportData = { _batch: true, cases: data.cases };
            showBatchPreview(data.cases);
            document.getElementById('confirm-import').disabled = false;
            return;
        }

        if (!data.skill_id || !data.parameters) {
            showImportError('Invalid format. Missing skill_id or parameters. / 無効なフォーマット。skill_idまたはparametersがありません。');
            return;
        }

        const validSkills = Object.keys(SKILL_NAMES);
        if (!validSkills.includes(data.skill_id)) {
            showImportError(`Unknown skill: ${data.skill_id}. Valid: ${validSkills.join(', ')}`);
            return;
        }

        const validation = validateImportParams(data.skill_id, data.parameters);
        if (!validation.valid) {
            showImportError(`Validation error: ${validation.errors.join(', ')}`);
            return;
        }

        pendingImportData = data;
        showImportPreview(data);
        document.getElementById('confirm-import').disabled = false;

    } catch (e) {
        showImportError('Failed to parse JSON: ' + e.message);
    }
}

function validateImportParams(skillId, params) {
    const schema = SKILL_PARAMS[skillId] || [];
    const errors = [];

    schema.filter(p => p.required).forEach(p => {
        if (params[p.name] === undefined || params[p.name] === null || params[p.name] === '') {
            errors.push(`Missing required: ${p.name}`);
        }
    });

    return { valid: errors.length === 0, errors };
}

function showImportPreview(data) {
    const skillName = SKILL_NAMES[data.skill_id] || { ja: data.skill_id, en: data.skill_id };
    document.getElementById('import-skill-badge').textContent = tr(skillName.ja, skillName.en);

    const paramsList = document.getElementById('import-params-list');
    paramsList.innerHTML = Object.entries(data.parameters)
        .map(([key, val]) => `<div class="import-param-row">
            <span class="import-param-name">${escapeHtml(key)}:</span>
            <span class="import-param-value">${escapeHtml(JSON.stringify(val))}</span>
        </div>`)
        .join('');

    document.getElementById('import-preview').classList.remove('hidden');
    document.getElementById('import-dropzone').classList.add('hidden');
    document.getElementById('import-error').classList.add('hidden');
}

function showBatchPreview(cases) {
    const skillName = (id) => {
        const s = SKILL_NAMES[id];
        return s ? `${s.ja} / ${s.en}` : id;
    };
    document.getElementById('import-skill-badge').textContent = tr(`一括実行 (${cases.length}件)`, `Batch (${cases.length} cases)`);

    const paramsList = document.getElementById('import-params-list');
    paramsList.innerHTML = cases.map((c, i) => {
        const name = c.case_name || `Case ${i + 1}`;
        return `<div class="import-param-row">
            <span class="import-param-name">${escapeHtml(name)}</span>
            <span class="import-param-value">${escapeHtml(skillName(c.skill_id))}</span>
        </div>`;
    }).join('');

    document.getElementById('import-preview').classList.remove('hidden');
    document.getElementById('import-dropzone').classList.add('hidden');
    document.getElementById('import-error').classList.add('hidden');
}

function showImportError(message) {
    const errorEl = document.getElementById('import-error');
    errorEl.textContent = message;
    errorEl.classList.remove('hidden');
}

function resetImportModal() {
    pendingImportData = null;
    document.getElementById('import-preview').classList.add('hidden');
    document.getElementById('import-dropzone').classList.remove('hidden');
    document.getElementById('import-error').classList.add('hidden');
    document.getElementById('confirm-import').disabled = true;
    document.getElementById('import-file').value = '';
}

function populateForm(skillId, params) {
    const tabName = skillId === 'property_estimation' ? 'property' : skillId;
    const form = document.getElementById(`${tabName}-form`);
    if (!form) return;

    Object.entries(params).forEach(([name, value]) => {
        if (!/^[a-zA-Z0-9_-]+$/.test(name)) return;
        const input = form.querySelector(`[name="${name}"]`);
        if (input) {
            if (input.type === 'checkbox') {
                input.checked = !!value;
            } else if (Array.isArray(value)) {
                input.value = value.join(', ');
            } else {
                input.value = value;
            }
        }
    });
}

// ==================== Help System ====================
let helpPanelOpen = false;

function initHelpSystem() {
    const fab = document.getElementById('help-fab');
    const panel = document.getElementById('help-panel');
    const closeBtn = document.getElementById('help-panel-close');
    const messagesContainer = document.getElementById('help-messages');
    const input = document.getElementById('help-input');
    const sendBtn = document.getElementById('help-send-btn');

    // Toggle panel
    fab.onclick = () => {
        helpPanelOpen = !helpPanelOpen;
        panel.classList.toggle('hidden', !helpPanelOpen);
        fab.classList.toggle('active', helpPanelOpen);
        if (helpPanelOpen) {
            input.focus();
        }
    };

    // Close button
    closeBtn.onclick = () => {
        helpPanelOpen = false;
        panel.classList.add('hidden');
        fab.classList.remove('active');
    };

    // Quick action buttons
    document.querySelectorAll('.help-quick-btn').forEach(btn => {
        btn.onclick = () => {
            const topic = btn.dataset.topic;
            showHelpTopic(topic);
        };
    });

    // Close on Escape key
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && helpPanelOpen) {
            helpPanelOpen = false;
            panel.classList.add('hidden');
            fab.classList.remove('active');
        }
    });

    // Enable send button when input is non-empty
    input.oninput = () => {
        sendBtn.disabled = !input.value.trim();
    };

    // Chat history for the current session
    const chatHistory = [];

    // Send message to AI
    sendBtn.onclick = async () => {
        const text = input.value.trim();
        if (!text) return;
        addUserMessage(text);
        input.value = '';
        sendBtn.disabled = true;

        // Add typing indicator
        const typingId = addTypingIndicator();

        // Build context
        const context = {};
        const activeTab = document.querySelector('.calc-tab.active');
        if (activeTab) {
            context.current_skill = activeTab.dataset.tab || '';
        }

        try {
            const data = await sendChatMessage(text, chatHistory, context);
            removeTypingIndicator(typingId);

            const reply = data.reply || 'No response.';
            addSystemMessage(reply);

            // Update history
            chatHistory.push({ role: 'user', content: text });
            chatHistory.push({ role: 'assistant', content: reply });

            // Keep history bounded
            while (chatHistory.length > 20) {
                chatHistory.shift();
            }
        } catch (err) {
            removeTypingIndicator(typingId);
            addSystemMessage('エラーが発生しました: ' + (err.message || 'Unknown error'));
        }
    };

    // Enter to send
    input.onkeydown = e => {
        if (e.key === 'Enter' && !e.shiftKey && !sendBtn.disabled) {
            e.preventDefault();
            sendBtn.click();
        }
    };
}

function initFeedbackSystem() {
    const fab = document.getElementById('feedback-fab');
    const overlay = document.getElementById('feedback-overlay');
    const modal = document.getElementById('feedback-modal');
    const closeBtn = document.getElementById('feedback-modal-close');
    const form = document.getElementById('feedback-form');
    const textarea = document.getElementById('fb-message');
    const charCount = document.getElementById('fb-char-count');
    const result = document.getElementById('feedback-result');
    const submitBtn = document.getElementById('feedback-submit');
    if (!fab || !overlay || !modal || !closeBtn || !form || !textarea || !charCount || !result || !submitBtn) {
        return;
    }

    const defaultSubmitHtml = submitBtn.innerHTML;

    function openModal() {
        overlay.classList.remove('hidden');
        modal.classList.remove('hidden');
        textarea.focus();
    }

    function closeModal() {
        overlay.classList.add('hidden');
        modal.classList.add('hidden');
    }

    fab.addEventListener('click', openModal);
    overlay.addEventListener('click', closeModal);
    closeBtn.addEventListener('click', closeModal);
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !modal.classList.contains('hidden')) {
            closeModal();
        }
    });

    textarea.addEventListener('input', () => {
        charCount.textContent = textarea.value.length;
    });

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        submitBtn.disabled = true;
        submitBtn.textContent = '送信中...';
        const category = form.querySelector('input[name="fb-category"]:checked')?.value;
        const name = document.getElementById('fb-name')?.value.trim() || '';
        const message = textarea.value.trim();

        try {
            const resp = await apiFetch('/api/v1/feedback', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ category, name, message }),
            });
            const data = await resp.json();
            if (data.success) {
                form.classList.add('hidden');
                result.classList.remove('hidden');
                setTimeout(() => {
                    closeModal();
                    form.reset();
                    form.classList.remove('hidden');
                    result.classList.add('hidden');
                    charCount.textContent = '0';
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = defaultSubmitHtml;
                }, 2000);
            } else {
                alert(data.error || 'Failed to send feedback.');
                submitBtn.disabled = false;
                submitBtn.innerHTML = defaultSubmitHtml;
            }
        } catch (err) {
            alert('送信に失敗しました / Failed to send feedback.');
            submitBtn.disabled = false;
            submitBtn.innerHTML = defaultSubmitHtml;
        }
    });
}

function showHelpTopic(topic) {
    const content = HELP_CONTENT[topic];
    if (!content) return;

    const messagesContainer = document.getElementById('help-messages');

    // Clear quick actions and add response
    const quickActions = document.getElementById('help-quick-actions');
    if (quickActions) {
        quickActions.remove();
    }

    // Add system response
    const msgEl = document.createElement('div');
    msgEl.className = 'help-message system';
    msgEl.innerHTML = `
        <div class="help-message-avatar">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10"/>
                <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/>
            </svg>
        </div>
        <div class="help-message-content">
            <p style="font-weight: 600; color: var(--accent-cyan); margin-bottom: 0.75rem;">${content.title}</p>
            ${content.content}
        </div>
    `;
    messagesContainer.appendChild(msgEl);

    // Add back button
    const backBtn = document.createElement('button');
    backBtn.className = 'help-quick-btn';
    backBtn.innerHTML = `
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M19 12H5M12 19l-7-7 7-7"/>
        </svg>
        他のトピックを見る
    `;
    backBtn.onclick = () => resetHelpPanel();
    messagesContainer.appendChild(backBtn);

    // Scroll to bottom
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

function addUserMessage(text) {
    const messagesContainer = document.getElementById('help-messages');
    const msgEl = document.createElement('div');
    msgEl.className = 'help-message user';
    msgEl.innerHTML = `
        <div class="help-message-avatar">U</div>
        <div class="help-message-content">${escapeHtml(text)}</div>
    `;
    messagesContainer.appendChild(msgEl);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

function addSystemMessage(text) {
    const messagesContainer = document.getElementById('help-messages');
    const msgEl = document.createElement('div');
    msgEl.className = 'help-message system';
    msgEl.innerHTML = `
        <div class="help-message-avatar">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10"/>
                <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/>
            </svg>
        </div>
        <div class="help-message-content">${escapeHtml(text)}</div>
    `;
    messagesContainer.appendChild(msgEl);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

let _typingCounter = 0;
function addTypingIndicator() {
    const id = 'typing-' + (++_typingCounter);
    const messagesContainer = document.getElementById('help-messages');
    const el = document.createElement('div');
    el.className = 'help-message system';
    el.id = id;
    el.innerHTML = `
        <div class="help-message-avatar">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10"/>
                <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/>
            </svg>
        </div>
        <div class="help-message-content"><span class="typing-dots">...</span></div>
    `;
    messagesContainer.appendChild(el);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
    return id;
}

function removeTypingIndicator(id) {
    const el = document.getElementById(id);
    if (el) el.remove();
}

function resetHelpPanel() {
    const messagesContainer = document.getElementById('help-messages');
    messagesContainer.innerHTML = `
        <div class="help-message system">
            <div class="help-message-avatar">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10"/>
                    <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/>
                </svg>
            </div>
            <div class="help-message-content">
                <p>使い方を見たい計算を選ぶか、質問を入力してください。</p>
            </div>
        </div>
        <div class="help-quick-actions" id="help-quick-actions">
            <button class="help-quick-btn" data-topic="overview">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10"/>
                    <line x1="12" y1="16" x2="12" y2="12"/>
                    <line x1="12" y1="8" x2="12.01" y2="8"/>
                </svg>
                ChemEngとは?
            </button>
            <button class="help-quick-btn" data-topic="property">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                    <polyline points="14 2 14 8 20 8"/>
                </svg>
                物性推算の使い方
            </button>
            <button class="help-quick-btn" data-topic="distillation">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <rect x="8" y="2" width="8" height="20" rx="1"/>
                    <line x1="8" y1="10" x2="16" y2="10"/>
                    <line x1="8" y1="14" x2="16" y2="14"/>
                </svg>
                蒸留塔設計の使い方
            </button>
            <button class="help-quick-btn" data-topic="mass_balance">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10"/>
                    <line x1="12" y1="8" x2="12" y2="16"/>
                    <line x1="8" y1="12" x2="16" y2="12"/>
                </svg>
                物質収支の使い方
            </button>
            <button class="help-quick-btn" data-topic="heat_balance">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="5"/>
                    <line x1="12" y1="1" x2="12" y2="3"/>
                    <line x1="12" y1="21" x2="12" y2="23"/>
                    <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/>
                    <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
                    <line x1="1" y1="12" x2="3" y2="12"/>
                    <line x1="21" y1="12" x2="23" y2="12"/>
                </svg>
                熱収支の使い方
            </button>
        </div>
    `;

    // Re-attach event listeners
    document.querySelectorAll('.help-quick-btn').forEach(btn => {
        btn.onclick = () => {
            const topic = btn.dataset.topic;
            showHelpTopic(topic);
        };
    });
}
