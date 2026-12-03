// ==================== Chart theme ====================
// Colours come from the page's CSS variables so charts follow the light/dark theme.
const CHART_FONT = "'IBM Plex Sans JP', 'Hiragino Sans', 'Yu Gothic UI', sans-serif";

function chartTheme() {
    const cs = getComputedStyle(document.documentElement);
    if (window.Chart && Chart.defaults) Chart.defaults.font.family = CHART_FONT;
    return {
        text: cs.getPropertyValue('--text-dim').trim(),
        title: cs.getPropertyValue('--text-bright').trim(),
        grid: cs.getPropertyValue('--rule').trim(),
    };
}

// ==================== Charts (Chart.js) ====================

// ==================== Property Chart ====================
function initPropertyChart() {
    document.getElementById('gen-chart').onclick = async () => {
        if (!lastResult) return toast(t('msg.no_result'), 'warning');
        const tMin = parseFloat(document.getElementById('chart-tmin').value) || 280;
        const tMax = parseFloat(document.getElementById('chart-tmax').value) || 400;
        if (tMax <= tMin) return toast(tr('T_max は T_min より大きくしてください', 'T_max must be greater than T_min'), 'warning');
        const { params } = lastResult;
        toast(tr('グラフを作成中...', 'Plotting...'));

        const temps = [], vals = [];
        const step = (tMax - tMin) / 20;
        const totalSteps = Math.ceil((tMax - tMin) / step) + 1;
        let currentStep = 0;
        showLoading('Generating chart data... / チャートデータ生成中...', true);
        for (let t = tMin; t <= tMax; t += step) {
            temps.push(t);
            currentStep++;
            updateLoadingProgress(currentStep, totalSteps);
            try {
                const res = await apiFetch(`${API_BASE}/calculate/property_estimation`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ parameters: { substance: params.substance, property: params.property, temperature: t, pressure: params.pressure }})
                });
                const data = await res.json();
                const p = PROPERTIES[params.property] || { factor: 1 };
                vals.push(data.success ? data.outputs.value * p.factor : null);
            } catch { vals.push(null); }
        }
        hideLoading();
        // showLoading() hid the result section; bring the property result back with its chart.
        document.getElementById('property-result').classList.add('active');

        const ctx = document.getElementById('prop-chart').getContext('2d');
        const p = PROPERTIES[params.property] || { name: params.property, unit: '' };
        if (propChart) propChart.destroy();

        const theme = chartTheme();
        const gridColor = theme.grid;
        const textColor = theme.text;

        propChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: temps.map(t => t.toFixed(0)),
                datasets: [{ label: `${tr(t('p.' + lastResult.params.property), p.name)} (${p.unit})`, data: vals, borderColor: '#4a7fc1', backgroundColor: 'transparent', tension: 0, fill: false, borderWidth: 2, pointRadius: 0 }]
            },
            options: {
                responsive: true,
                interaction: { intersect: false, mode: 'index' },
                plugins: { legend: { labels: { color: textColor, font: { family: CHART_FONT }}}},
                scales: {
                    x: { title: { display: true, text: tr('温度 (K)', 'Temperature (K)'), color: textColor }, ticks: { color: textColor }, grid: { color: gridColor }},
                    y: { title: { display: true, text: p.unit, color: textColor }, ticks: { color: textColor }, grid: { color: gridColor }}
                }
            }
        });
        toast(t('msg.chart_generated'));
    };
}

// ==================== T-x-y Diagram ====================
let txyChart = null;

function initTxyDiagram() {
    document.getElementById('show-txy-btn').onclick = async () => {
        const form = document.getElementById('distillation-form');
        const fd = new FormData(form);
        const lightComp = fd.get('light_component');
        const heavyComp = fd.get('heavy_component');

        if (!lightComp || !heavyComp) {
            toast(tr('低沸点成分と高沸点成分を入力してください', 'Enter both components'), 'warning');
            return;
        }

        showLoading();

        try {
            const res = await apiFetch(`${API_BASE}/txy-diagram?light_component=${encodeURIComponent(lightComp)}&heavy_component=${encodeURIComponent(heavyComp)}&pressure=101325&points=21`, {
                method: 'POST'
            }, 60000);
            const data = await res.json();

            if (data.success) {
                // Show modal
                document.getElementById('txy-modal').classList.remove('hidden');

                // Create chart data
                const bubbleData = data.x.map((x, i) => ({ x: x, y: data.T_bubble[i] - 273.15 }));
                const dewData = data.x.map((x, i) => ({ x: data.y[i], y: data.T_dew[i] - 273.15 }));

                // Destroy previous chart if exists
                if (txyChart) {
                    txyChart.destroy();
                }

                // Create new chart
                const ctx = document.getElementById('txy-chart').getContext('2d');
                txyChart = new Chart(ctx, {
                    type: 'scatter',
                    data: {
                        datasets: [
                            {
                                label: tr('沸点曲線 (液相線)', 'Bubble point'),
                                data: bubbleData,
                                borderColor: '#4a7fc1',
                                backgroundColor: 'transparent',
                                showLine: true,
                                fill: false,
                                tension: 0.3,
                                pointRadius: 3,
                            },
                            {
                                label: tr('露点曲線 (気相線)', 'Dew point'),
                                data: dewData,
                                borderColor: '#c0554a',
                                backgroundColor: 'transparent',
                                showLine: true,
                                fill: false,
                                tension: 0.3,
                                pointRadius: 3,
                            }
                        ]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: true,
                        plugins: {
                            title: {
                                display: true,
                                text: `${lightComp} – ${heavyComp}  101.325 kPa`,
                                color: chartTheme().title,
                                font: { size: 14 }
                            },
                            legend: {
                                labels: { color: chartTheme().text }
                            }
                        },
                        scales: {
                            x: {
                                type: 'linear',
                                min: 0,
                                max: 1,
                                title: {
                                    display: true,
                                    text: tr(`x, y (${lightComp} のモル分率)`, `x, y (${lightComp} mole fraction)`),
                                    color: chartTheme().text
                                },
                                grid: { color: chartTheme().grid },
                                ticks: { color: chartTheme().text }
                            },
                            y: {
                                title: {
                                    display: true,
                                    text: tr('温度 (°C)', 'Temperature (°C)'),
                                    color: chartTheme().text
                                },
                                grid: { color: chartTheme().grid },
                                ticks: { color: chartTheme().text }
                            }
                        }
                    }
                });

                // Update info
                const bpLight = data.bp_light ? (data.bp_light - 273.15).toFixed(1) : '?';
                const bpHeavy = data.bp_heavy ? (data.bp_heavy - 273.15).toFixed(1) : '?';
                const safeLightComp = escapeHtml(lightComp);
                const safeHeavyComp = escapeHtml(heavyComp);
                document.getElementById('txy-info').innerHTML = `
                    <strong>${safeLightComp}</strong> bp: ${bpLight}°C |
                    <strong>${safeHeavyComp}</strong> bp: ${bpHeavy}°C
                `;

                toast(tr('T-x-y線図を作成しました', 'T-x-y diagram ready'));
            } else {
                toast(tr('エラー: ', 'Error: ') + (data.error || ''), 'error');
            }
        } catch (err) {
            toast(tr('サーバーに接続できません: ', 'Cannot reach the server: ') + err.message, 'error');
        }

        hideLoading();
    };

    // Close modal
    document.getElementById('close-txy-modal').onclick = () => {
        document.getElementById('txy-modal').classList.add('hidden');
    };

    document.getElementById('txy-modal').onclick = (e) => {
        if (e.target.id === 'txy-modal') {
            document.getElementById('txy-modal').classList.add('hidden');
        }
    };
}

// ==================== LCOH Breakdown Bar Chart ====================
function drawLcohBreakdownChart(breakdown, total) {
    const container = document.getElementById('lcoh-breakdown-chart');
    const items = [
        { label: tr('設備費', 'CAPEX'), value: breakdown.capex },
        { label: tr('エネルギー', 'Energy'), value: breakdown.energy },
        { label: tr('運転費', 'OPEX'), value: breakdown.opex },
        { label: tr('人件費', 'Labor'), value: breakdown.labor },
        { label: tr('保守費', 'Maintenance'), value: breakdown.maintenance },
        { label: tr('スタック', 'Stack'), value: breakdown.stack_replacement },
        { label: tr('用水', 'Water'), value: breakdown.water },
        { label: tr('炭素', 'Carbon'), value: breakdown.carbon }
    ].filter(i => i.value > 0.001);

    let html = '<div style="display: flex; flex-direction: column; gap: 0.5rem; height: 100%;">';
    items.forEach(item => {
        const pct = (item.value / total) * 100;
        html += `
            <div style="display: flex; align-items: center; gap: 0.5rem;">
                <div style="width: 70px; font-size: 0.75rem; color: var(--text-muted);">${item.label}</div>
                <div style="flex: 1; height: 24px; background: var(--bg-input); border-radius: 2px; overflow: hidden;">
                    <div style="width: ${pct}%; height: 100%; background: var(--accent); display: flex; align-items: center; justify-content: flex-end; padding-right: 8px;">
                        <span style="font-size: 0.7rem; color: var(--on-accent); font-weight: 500;">${item.value.toFixed(2)}</span>
                    </div>
                </div>
                <div style="width: 45px; text-align: right; font-size: 0.75rem; color: var(--text-dim);">${pct.toFixed(1)}%</div>
            </div>
        `;
    });
    html += '</div>';
    container.innerHTML = html;
}

// ==================== LCOH Sensitivity Chart ====================
function drawLcohSensitivityChart() {
    if (!lcohSensitivityData) return;

    const container = document.getElementById('lcoh-sensitivity-chart');
    let data, xLabel, xUnit;

    if (currentSensChart === 'electricity' && lcohSensitivityData.electricity_price) {
        data = lcohSensitivityData.electricity_price;
        xLabel = tr('電力単価', 'Electricity price');
        xUnit = 'EUR/MWh';
    } else if (currentSensChart === 'gas' && lcohSensitivityData.natural_gas_price) {
        data = lcohSensitivityData.natural_gas_price;
        xLabel = tr('天然ガス単価', 'Gas price');
        xUnit = 'EUR/MWh';
    } else if (currentSensChart === 'capex' && lcohSensitivityData.capex) {
        data = lcohSensitivityData.capex;
        xLabel = tr('設備単価', 'CAPEX');
        xUnit = 'EUR/kW';
    } else if (currentSensChart === 'hours' && lcohSensitivityData.operating_hours) {
        data = lcohSensitivityData.operating_hours;
        xLabel = tr('年間稼働時間', 'Operating hours');
        xUnit = tr('h/年', 'h/year');
    } else {
        // Fallback
        const available = Object.keys(lcohSensitivityData)[0];
        if (available) {
            data = lcohSensitivityData[available];
            xLabel = available;
            xUnit = '';
        }
    }

    if (!data || data.length < 2) {
        container.innerHTML = '<div style="display: flex; align-items: center; justify-content: center; height: 100%; color: var(--text-muted);">' + tr('感度分析のデータ点が足りません', 'Not enough sensitivity data points') + '</div>';
        return;
    }

    // Get min/max for scaling
    const lcohValues = data.map(d => d.lcoh);
    const minLcoh = Math.min(...lcohValues) * 0.9;
    const maxLcoh = Math.max(...lcohValues) * 1.1;

    // Draw SVG chart
    const width = Math.max(200, (container.clientWidth || 0) - 20);
    const height = 180;
    const padding = { left: 50, right: 20, top: 20, bottom: 30 };
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;

    let svg = `<svg width="${width}" height="${height}" style="overflow: visible;">`;

    // Y-axis labels
    const yTicks = 5;
    for (let i = 0; i <= yTicks; i++) {
        const y = padding.top + (chartHeight * i / yTicks);
        const val = maxLcoh - (maxLcoh - minLcoh) * i / yTicks;
        svg += `<text x="${padding.left - 5}" y="${y + 4}" text-anchor="end" font-size="10" fill="var(--text-muted)">${val.toFixed(1)}</text>`;
        svg += `<line x1="${padding.left}" y1="${y}" x2="${width - padding.right}" y2="${y}" stroke="var(--glass-border)" stroke-dasharray="2,2"/>`;
    }

    // X-axis and data points
    const xStep = chartWidth / (data.length - 1);
    let pathD = '';

    data.forEach((point, i) => {
        const x = padding.left + i * xStep;
        const y = padding.top + chartHeight * (1 - (point.lcoh - minLcoh) / (maxLcoh - minLcoh));
        const xVal = point.price || point.capex || point.hours || Object.values(point)[0];

        if (i === 0) pathD = `M ${x} ${y}`;
        else pathD += ` L ${x} ${y}`;

        // X label
        svg += `<text x="${x}" y="${height - 5}" text-anchor="middle" font-size="9" fill="var(--text-muted)">${xVal}</text>`;
        // Data point
        svg += `<circle cx="${x}" cy="${y}" r="4" fill="var(--accent-teal)"/>`;
        // Value label
        svg += `<text x="${x}" y="${y - 8}" text-anchor="middle" font-size="9" fill="var(--text-dim)">${point.lcoh.toFixed(2)}</text>`;
    });

    // Line
    svg += `<path d="${pathD}" fill="none" stroke="var(--accent-teal)" stroke-width="2"/>`;

    // Axis labels
    svg += `<text x="${padding.left - 35}" y="${height/2}" text-anchor="middle" font-size="10" fill="var(--text-muted)" transform="rotate(-90 ${padding.left - 35} ${height/2})">LCOH (EUR/kg)</text>`;
    svg += `<text x="${width/2}" y="${height + 10}" text-anchor="middle" font-size="10" fill="var(--text-muted)">${xLabel} (${xUnit})</text>`;

    svg += '</svg>';
    container.innerHTML = svg;
}

function initSensitivityChartButtons() {
    // Sensitivity chart buttons
    document.querySelectorAll('[data-sens]').forEach(btn => {
        btn.onclick = function() {
            document.querySelectorAll('[data-sens]').forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            const sens = this.dataset.sens;
            if (sens === 'electricity') currentSensChart = lcohSensitivityData?.electricity_price ? 'electricity' : 'gas';
            else if (sens === 'capex') currentSensChart = 'capex';
            else if (sens === 'hours') currentSensChart = 'hours';
            drawLcohSensitivityChart();
        };
    });
}

// ==================== Dashboard Chart ====================
let dashboardChart = null;

// Breakdown definitions per skill type
const DASHBOARD_BREAKDOWNS = {
    lcoh: {
        title: ['LCOHのコスト内訳 (EUR/kg H\u2082)', 'LCOH cost breakdown (EUR/kg H\u2082)'],
        unit: 'EUR/kg H\u2082',
        keys:   ['capex', 'energy', 'opex', 'stack_replacement', 'water', 'carbon'],
        labels: [['設備費', 'CAPEX'], ['エネルギー', 'Energy'], ['運転費', 'OPEX'], ['スタック', 'Stack'], ['用水', 'Water'], ['炭素', 'Carbon']],
        colors: ['#4a7fc1', '#4f9a5a', '#d08a2e', '#8a6bb0', '#c0554a', '#7f8a90'],
        extract: (c, key) => c.result?.lcoh_breakdown?.[key] || 0,
    },
    distillation: {
        title: ['蒸留塔設計の比較', 'Distillation design comparison'],
        unit: '',
        keys:   ['actual_stages', 'actual_reflux_ratio', 'condenser_duty', 'reboiler_duty'],
        labels: [['段数', 'Stages'], ['還流比', 'Reflux ratio'], ['Qc (MW)', 'Qc (MW)'], ['Qr (MW)', 'Qr (MW)']],
        colors: ['#4a7fc1', '#4f9a5a', '#d08a2e', '#8a6bb0'],
        extract: (c, key) => {
            const v = c.result?.[key];
            if (v == null) return 0;
            return (key === 'condenser_duty' || key === 'reboiler_duty') ? v / 1000 : v;
        },
    },
    heat_balance: {
        title: ['熱収支の内訳 (kW)', 'Heat balance breakdown (kW)'],
        unit: 'kW',
        keys:   ['sensible_heat', 'latent_heat', 'reaction_heat'],
        labels: [['顕熱', 'Sensible'], ['潜熱', 'Latent'], ['反応熱', 'Reaction']],
        colors: ['#d08a2e', '#c0554a', '#8a6bb0'],
        extract: (c, key) => c.result?.[key] || 0,
    },
    mass_balance: {
        title: ['物質収支の比較', 'Mass balance comparison'],
        unit: 'mol/s',
        keys:   ['outlet_0', 'outlet_1'],
        labels: [['留出液', 'Distillate'], ['缶出液', 'Bottoms']],
        colors: ['#4a7fc1', '#d08a2e'],
        // The API returns streams as outlet_streams[]; there is no distillate_flow key.
        extract: (c, key) => c.result?.outlet_streams?.[key === 'outlet_0' ? 0 : 1]?.flow_rate ?? 0,
    },
    absorption: {
        title: ['ガス吸収の比較', 'Absorption comparison'],
        unit: '',
        keys:   ['actual_stages', 'removal', 'absorption_factor'],
        labels: [['段数', 'Stages'], ['除去率 %', 'Removal %'], ['吸収因子', 'Absorption factor']],
        colors: ['#4a7fc1', '#4f9a5a', '#d08a2e'],
        extract: (c, key) => {
            if (key === 'removal') return (c.result?.removal ?? c.result?.removal_efficiency ?? 0) * 100;
            return c.result?.[key] || 0;
        },
    },
    extraction: {
        title: ['液液抽出の比較', 'Extraction comparison'],
        unit: '',
        keys:   ['stages', 'recovery', 'extraction_factor'],
        labels: [['段数', 'Stages'], ['抽出率 %', 'Recovery %'], ['抽出因子', 'Extraction factor']],
        colors: ['#4a7fc1', '#4f9a5a', '#d08a2e'],
        extract: (c, key) => {
            if (key === 'recovery') return (c.result?.recovery ?? 0) * 100;
            if (key === 'stages') return c.result?.actual_stages ?? c.result?.stages ?? 0;
            return c.result?.[key] || 0;
        },
    },
    property: {
        title: ['物性値の比較', 'Property comparison'],
        unit: '',
        keys:   ['value'],
        labels: [['値', 'Value']],
        colors: ['#8a6bb0'],
        extract: (c, key) => c.result?.value ?? c.result?.[key] ?? 0,
    },
};

// Update dashboard chart
function updateDashboardChart(cases, chartType = 'bar') {
    const ctx = document.getElementById('dashboard-chart').getContext('2d');
    if (dashboardChart) dashboardChart.destroy();

    // Determine dominant type
    const types = new Set(cases.map(c => c.type));
    const dominantType = types.size === 1 ? cases[0].type : null;
    const bd = dominantType ? DASHBOARD_BREAKDOWNS[dominantType] : null;

    const isStacked = chartType === 'stacked' || chartType === 'percent';
    const isPercent = chartType === 'percent';

    if (bd && bd.keys.length > 1) {
        // Multi-component breakdown chart
        const labels = cases.map(c => c.name.substring(0, 30));

        // Extract raw data per key
        const rawData = bd.keys.map(key => cases.map(c => bd.extract(c, key)));

        // For percent mode, normalize each case to 100%
        let chartData = rawData;
        if (isPercent) {
            const totals = cases.map((_, ci) => bd.keys.reduce((sum, _k, ki) => sum + Math.abs(rawData[ki][ci]), 0));
            chartData = rawData.map(row => row.map((v, ci) => totals[ci] > 0 ? (Math.abs(v) / totals[ci]) * 100 : 0));
        }

        const datasets = bd.keys.map((key, i) => ({
            label: tr(...bd.labels[i]),
            data: chartData[i],
            backgroundColor: bd.colors[i],
            borderColor: bd.colors[i],
            borderWidth: 1,
        }));

        const yTitle = isPercent ? '%' : (bd.unit || '');

        dashboardChart = new Chart(ctx, {
            type: 'bar',
            data: { labels, datasets },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: { color: chartTheme().text, font: { size: 10 } }
                    },
                    title: {
                        display: true,
                        text: tr(...bd.title) + (isPercent ? ' (%)' : ''),
                        color: chartTheme().title,
                    },
                    tooltip: {
                        callbacks: {
                            label: (ctx) => {
                                const v = ctx.raw;
                                return isPercent
                                    ? `${ctx.dataset.label}: ${v.toFixed(1)}%`
                                    : `${ctx.dataset.label}: ${v.toFixed(2)} ${bd.unit}`;
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        stacked: isStacked,
                        ticks: { color: chartTheme().text, font: { size: 9 } },
                        grid: { color: chartTheme().grid }
                    },
                    y: {
                        stacked: isStacked,
                        beginAtZero: true,
                        max: isPercent ? 100 : undefined,
                        ticks: {
                            color: chartTheme().text,
                            callback: (v) => isPercent ? v + '%' : v,
                        },
                        grid: { color: chartTheme().grid },
                        title: { display: !!yTitle, text: yTitle, color: chartTheme().text }
                    }
                }
            }
        });
    } else {
        // Single-value comparison (mixed types or single-key type)
        const labels = cases.map(c => c.name.substring(0, 25));
        const values = cases.map(c => {
            if (bd) return bd.extract(c, bd.keys[0]);
            const m = String(c.mainValue || '').match(/([\d.]+)/);
            return m ? parseFloat(m[1]) : 0;
        });

        dashboardChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels,
                datasets: [{
                    label: bd ? tr(...bd.labels[0]) : tr('値', 'Value'),
                    data: values,
                    backgroundColor: cases.map((_, i) => ['#4a7fc1', '#4f9a5a', '#d08a2e', '#8a6bb0', '#c0554a', '#7f8a90', '#b0759a', '#3f9aa3'][i % 8]),
                    borderWidth: 1,
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: { legend: { display: false } },
                scales: {
                    x: {
                        ticks: { color: chartTheme().text, font: { size: 9 } },
                        grid: { color: chartTheme().grid }
                    },
                    y: {
                        beginAtZero: true,
                        ticks: { color: chartTheme().text },
                        grid: { color: chartTheme().grid }
                    }
                }
            }
        });
    }

    // Update chart title in UI
    const titleEl = document.querySelector('.dashboard-chart-container .chart-title');
    if (titleEl && bd) titleEl.textContent = tr(...bd.title);
}

// Set dashboard chart type
function setDashboardChartType(type) {
    document.querySelectorAll('.chart-type-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.chartType === type);
    });
    const cases = loadDashboardCases().filter(c => selectedCases.has(c.id));
    updateDashboardChart(cases, type);
}

// Export dashboard chart as PNG
function exportDashboardPNG() {
    if (!dashboardChart) {
        toast(tr('保存するグラフがありません', 'No chart to save'), 'warning');
        return;
    }
    const url = dashboardChart.toBase64Image();
    const a = document.createElement('a');
    a.href = url;
    a.download = `chemeng_dashboard_chart_${new Date().toISOString().slice(0,10)}.png`;
    a.click();
    toast(tr('グラフを保存しました', 'Chart saved'), 'success');
}

// Initialize all chart-related handlers
function initAllCharts() {
    initPropertyChart();
    initTxyDiagram();
    initSensitivityChartButtons();
}
