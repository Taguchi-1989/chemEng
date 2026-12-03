// ==================== Form Submission Handlers ====================

// ==================== Client-Side Validation ====================
let formDirty = false;
let isCalculating = false;

const CALC_MESSAGES = {
    property: ['物性値を計算中...', 'Calculating property...'],
    distillation: ['蒸留塔を設計中...', 'Designing column...'],
    mass_balance: ['物質収支を計算中...', 'Calculating mass balance...'],
    heat_balance: ['熱収支を計算中...', 'Calculating heat balance...'],
    extraction: ['液液抽出を計算中...', 'Calculating extraction...'],
    absorption: ['ガス吸収を計算中...', 'Calculating absorption...'],
    lcoh: ['水素製造原価を計算中...', 'Calculating LCOH...'],
};

function startCalculation(form, calcType) {
    if (isCalculating) {
        toast(tr('前の計算が終わるまでお待ちください', 'Wait for the current calculation to finish'), 'warning');
        return false;
    }
    isCalculating = true;
    const btn = form.querySelector('.submit-btn[type="submit"]');
    if (btn) btn.disabled = true;
    const msg = CALC_MESSAGES[calcType] ? tr(...CALC_MESSAGES[calcType]) : t('msg.calculating');
    showLoading(msg);
    formDirty = false;
    return true;
}

function endCalculation(form) {
    isCalculating = false;
    const btn = form.querySelector('.submit-btn[type="submit"]');
    if (btn) btn.disabled = false;
}

function validateRequired(form, name, label) {
    const input = form.querySelector(`[name="${name}"]`);
    if (!input) return true;
    const val = input.value.trim();
    if (!val) {
        markInvalid(input, tr(`${label}を入力してください`, `Enter ${label}`));
        return false;
    }
    clearInvalid(input);
    return true;
}

function validateNumber(form, name, label, min, max) {
    const input = form.querySelector(`[name="${name}"]`);
    if (!input) return true;
    const val = input.value.trim();
    if (!val) return true; // skip empty optional
    const num = parseFloat(val);
    if (isNaN(num)) {
        markInvalid(input, tr(`${label}: 数値を入力してください`, `${label}: enter a number`));
        return false;
    }
    if (min !== undefined && num < min) {
        markInvalid(input, tr(`${label}: ${min} 以上にしてください`, `${label}: must be at least ${min}`));
        return false;
    }
    if (max !== undefined && num > max) {
        markInvalid(input, tr(`${label}: ${max} 以下にしてください`, `${label}: must be at most ${max}`));
        return false;
    }
    clearInvalid(input);
    return true;
}

function validateComposition(form, name, label) {
    const input = form.querySelector(`[name="${name}"]`);
    if (!input) return true;
    const num = parseFloat(input.value);
    if (isNaN(num) || num < 0 || num > 1) {
        markInvalid(input, tr(`${label}: 0〜1 の範囲で入力してください`, `${label}: must be between 0 and 1`));
        return false;
    }
    clearInvalid(input);
    return true;
}

function markInvalid(input, msg) {
    input.classList.add('invalid');
    input.classList.remove('valid');
    let errEl = input.parentElement.querySelector('.field-error');
    if (!errEl) {
        errEl = document.createElement('div');
        errEl.className = 'field-error';
        input.parentElement.appendChild(errEl);
    }
    errEl.textContent = msg;
    errEl.classList.add('visible');
}

function clearInvalid(input) {
    input.classList.remove('invalid');
    let errEl = input.parentElement.querySelector('.field-error');
    if (errEl) errEl.classList.remove('visible');
}

// Empty field -> fallback. A typed 0 stays 0: `parseFloat(x) || d` would turn
// 0 °C, a free electricity price or a 0 % discount rate into the default.
function numOr(fd, name, fallback) {
    const raw = fd.get(name);
    if (raw == null || String(raw).trim() === '') return fallback;
    const v = parseFloat(raw);
    return Number.isFinite(v) ? v : fallback;
}

function handleApiError(data) {
    toast(formatApiErrors(data.errors, data.warnings), 'error');
    hideLoading();
}

function handleConnectionError(err) {
    toast(err.message || tr('サーバーに接続できません', 'Cannot reach the server'), 'error');
    hideLoading();
}

// ==================== Property Form ====================
function initPropertyForm() {
    document.getElementById('property-form').onsubmit = async e => {
        e.preventDefault();
        const form = e.target;
        const valid = [
            validateRequired(form, 'substance', tr('物質名', 'Substance')),
            validateRequired(form, 'property', tr('物性', 'Property')),
        ].every(Boolean);
        if (!valid) return;
        if (!startCalculation(form, 'property')) return;
        const fd = new FormData(form);
        const tempU = activeUnits['prop-temp'] || 'K';
        const pressU = activeUnits['prop-press'] || 'Pa';
        const params = {
            substance: fd.get('substance'),
            property: fd.get('property'),
            temperature: UNITS.temperature[tempU].toBase(numOr(fd, 'temperature', UNITS.temperature[tempU].fromBase(298.15))),
            pressure: UNITS.pressure[pressU].toBase(numOr(fd, 'pressure', UNITS.pressure[pressU].fromBase(101325)))
        };
        try {
            const res = await apiFetch(`${API_BASE}/calculate/property_estimation`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ parameters: params })
            });
            const data = await res.json();
            if (data.success) {
                const out = data.outputs;
                const p = PROPERTIES[params.property] || { name: params.property, unit: '', factor: 1 };
                document.getElementById('prop-result-substance').textContent = out.substance || params.substance;
                document.getElementById('prop-name').textContent = tr(t('p.' + params.property), p.name);
                document.getElementById('prop-value').textContent = out.value != null ? formatReportValue(out.value * p.factor) : '-';
                document.getElementById('prop-unit').textContent = p.unit;
                document.getElementById('prop-temp-result').textContent = params.temperature.toFixed(2);
                document.getElementById('prop-press-result').textContent = (params.pressure / 1000).toFixed(1);
                if (out.calculation_steps?.length) document.getElementById('prop-steps').innerHTML = renderSteps(out.calculation_steps);
                lastResult = { params, outputs: out };
                document.getElementById('chart-tmin').value = Math.max(250, params.temperature - 50);
                document.getElementById('chart-tmax').value = Math.min(500, params.temperature + 50);
                saveHistory('property', params, out);
                showResult('property');
                toast(t('msg.complete'));
            } else {
                handleApiError(data);
            }
        } catch (err) {
            handleConnectionError(err);
        } finally {
            endCalculation(form);
        }
    };
}

// ==================== Distillation Form ====================
function initDistillationForm() {
    document.getElementById('distillation-form').onsubmit = async e => {
        e.preventDefault();
        const form = e.target;
        const valid = [
            validateRequired(form, 'light_component', tr('低沸点成分', 'Light component')),
            validateRequired(form, 'heavy_component', tr('高沸点成分', 'Heavy component')),
            validateNumber(form, 'feed_flow_rate', tr('原料流量', 'Feed flow'), 0.001),
            validateComposition(form, 'feed_composition', tr('原料組成', 'Feed composition')),
            validateComposition(form, 'distillate_purity', tr('留出液純度', 'Distillate purity')),
            validateComposition(form, 'bottoms_purity', tr('缶出液純度', 'Bottoms purity')),
            validateNumber(form, 'reflux_ratio_factor', 'R/Rmin', 1.01, 10),
        ].every(Boolean);
        if (!valid) return;
        if (!startCalculation(form, 'distillation')) return;
        const fd = new FormData(form);
        const params = {
            light_component: fd.get('light_component'),
            heavy_component: fd.get('heavy_component'),
            feed_flow_rate: parseFloat(fd.get('feed_flow_rate')),
            feed_composition: parseFloat(fd.get('feed_composition')),
            distillate_purity: parseFloat(fd.get('distillate_purity')),
            bottoms_purity: parseFloat(fd.get('bottoms_purity')),
            reflux_ratio_factor: parseFloat(fd.get('reflux_ratio_factor'))
        };
        try {
            const res = await apiFetch(`${API_BASE}/calculate/distillation`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ parameters: params })
            });
            const data = await res.json();
            if (data.success) {
                const out = data.outputs;
                document.getElementById('dist-system').textContent = `${params.light_component} / ${params.heavy_component}`;
                document.getElementById('dist-stages').textContent = out.actual_stages ?? '-';
                document.getElementById('dist-feed-stage').textContent = out.feed_stage;
                document.getElementById('dist-reflux').textContent = (out.actual_reflux_ratio ?? 0).toFixed(2);
                document.getElementById('dist-diam').textContent = (out.column_diameter ?? 0).toFixed(2);
                const fmt = kw => kw != null ? (Math.abs(kw) >= 1000 ? `${(kw/1000).toFixed(2)} MW` : `${kw.toFixed(0)} kW`) : '-';
                document.getElementById('dist-qc').textContent = fmt(out.condenser_duty);
                document.getElementById('dist-qr').textContent = fmt(out.reboiler_duty);
                document.getElementById('dist-feed-label').textContent = `F = ${params.feed_flow_rate}`;
                document.getElementById('dist-d-label').textContent = `D = ${(out.distillate_flow_rate ?? 0).toFixed(1)}`;
                document.getElementById('dist-b-label').textContent = `B = ${(out.bottoms_flow_rate ?? 0).toFixed(1)}`;
                const trays = document.getElementById('dist-trays');
                trays.innerHTML = '';
                const num = Math.max(0, (out.actual_stages ?? 1) - 1);
                const spacing = num > 0 ? 260 / (num + 1) : 130;
                for (let i = 1; i <= num; i++) {
                    const y = 70 + i * spacing;
                    trays.innerHTML += `<line x1="120" y1="${y}" x2="200" y2="${y}" stroke="var(--glass-border)" stroke-width="1"/>`;
                }
                const feedY = Math.min(330, 70 + (out.feed_stage ?? 1) * spacing);
                document.getElementById('dist-feed-dot').setAttribute('cy', feedY);
                const warn = document.getElementById('dist-warnings');
                if (data.warnings?.length) {
                    warn.classList.remove('hidden');
                    document.getElementById('dist-warn-list').innerHTML = data.warnings.map(w => `<li>${escapeHtml(w)}</li>`).join('');
                } else warn.classList.add('hidden');
                if (out.calculation_steps?.length) document.getElementById('dist-steps').innerHTML = renderSteps(out.calculation_steps);
                saveHistory('distillation', params, out);
                showResult('distillation');
                toast(t('msg.complete'));
            } else {
                handleApiError(data);
            }
        } catch (err) {
            handleConnectionError(err);
        } finally {
            endCalculation(form);
        }
    };
}

// ==================== Mass Balance Form ====================
function initMassBalanceForm() {
    document.getElementById('mass_balance-form').onsubmit = async e => {
        e.preventDefault();
        const form = e.target;
        const valid = [
            validateRequired(form, 'components', tr('成分', 'Components')),
            validateNumber(form, 'feed_flow_rate', tr('原料流量', 'Feed flow'), 0.001),
            validateComposition(form, 'feed_composition', tr('原料組成', 'Feed composition')),
            validateComposition(form, 'distillate_composition', tr('留出液組成', 'Distillate composition')),
            validateComposition(form, 'bottoms_composition', tr('缶出液組成', 'Bottoms composition')),
        ].every(Boolean);
        if (!valid) return;
        if (!startCalculation(form, 'mass_balance')) return;
        const fd = new FormData(form);
        const comps = fd.get('components').split(',').map(c => c.trim()).filter(c => c.length > 0);
        if (comps.length < 2) {
            markInvalid(form.querySelector('[name="components"]'), tr('成分を2つ以上入力してください', 'Enter at least two components'));
            endCalculation(form);
            return;
        }
        const feedComp = parseFloat(fd.get('feed_composition'));
        const distComp = parseFloat(fd.get('distillate_composition'));
        const bottComp = parseFloat(fd.get('bottoms_composition'));
        const params = {
            components: comps,
            inlet_streams: [{ name: 'Feed', flow_rate: parseFloat(fd.get('feed_flow_rate')), composition: { [comps[0]]: feedComp, [comps[1]]: 1 - feedComp }}],
            outlet_streams: [
                { name: 'Distillate', composition: { [comps[0]]: distComp, [comps[1]]: 1 - distComp }},
                { name: 'Bottoms', composition: { [comps[0]]: bottComp, [comps[1]]: 1 - bottComp }}
            ]
        };
        try {
            const res = await apiFetch(`${API_BASE}/calculate/mass_balance`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ parameters: params })
            });
            const data = await res.json();
            if (data.success) {
                const out = data.outputs;
                document.getElementById('mb-comps').textContent = comps.join(' / ');
                document.getElementById('mb-in-label').textContent = `${(out.inlet_total?.flow_rate ?? 0).toFixed(1)} mol/s`;
                document.getElementById('mb-closure-svg').textContent = `${tr('閉合率', 'Closure')} ${(out.closure ?? 0).toFixed(1)}%`;
                const outs = out.outlet_streams || [];
                if (outs[0]) document.getElementById('mb-out1-label').textContent = `${(outs[0].flow_rate ?? 0).toFixed(1)} mol/s`;
                if (outs[1]) document.getElementById('mb-out2-label').textContent = `${(outs[1].flow_rate ?? 0).toFixed(1)} mol/s`;
                document.getElementById('mb-closure').textContent = (out.closure ?? 0).toFixed(2);
                if (out.calculation_steps?.length) document.getElementById('mb-steps').innerHTML = renderSteps(out.calculation_steps);
                saveHistory('mass_balance', {
                    components: comps,
                    feed_flow_rate: params.inlet_streams[0].flow_rate,
                    feed_composition: feedComp,
                    distillate_composition: distComp,
                    bottoms_composition: bottComp
                }, out);
                showResult('mass_balance');
                toast(t('msg.complete'));
            } else {
                handleApiError(data);
            }
        } catch (err) {
            handleConnectionError(err);
        } finally {
            endCalculation(form);
        }
    };
}

// ==================== Heat Balance Form ====================
function initHeatBalanceForm() {
    document.getElementById('heat_balance-form').onsubmit = async e => {
        e.preventDefault();
        const form = e.target;
        const valid = [
            validateRequired(form, 'substance', tr('物質名', 'Substance')),
            validateNumber(form, 'flow_rate', tr('流量', 'Flow rate'), 0.001),
            validateNumber(form, 'inlet_temperature', tr('入口温度', 'Inlet temperature'), 1, 10000),
            validateNumber(form, 'outlet_temperature', tr('出口温度', 'Outlet temperature'), 1, 10000),
        ].every(Boolean);
        if (!valid) return;
        if (!startCalculation(form, 'heat_balance')) return;
        const fd = new FormData(form);
        const params = {
            substance: fd.get('substance'),
            flow_rate: parseFloat(fd.get('flow_rate')),
            inlet_temperature: parseFloat(fd.get('inlet_temperature')),
            outlet_temperature: parseFloat(fd.get('outlet_temperature')),
            pressure: numOr(fd, 'pressure', 101325),
            efficiency: numOr(fd, 'efficiency', 1.0),
            phase_change: true
        };
        try {
            const res = await apiFetch(`${API_BASE}/calculate/heat_balance`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ parameters: params })
            });
            const data = await res.json();
            if (data.success) {
                const out = data.outputs;
                const phaseJa = { liquid: '液相', vapor: '気相', unknown: '不明' };
                document.getElementById('hb-sub').textContent = `${params.substance} (${params.flow_rate} mol/s)`;
                document.getElementById('hb-sens').textContent = (out.sensible_heat ?? 0).toFixed(1);
                document.getElementById('hb-lat').textContent = (out.latent_heat ?? 0).toFixed(1);
                document.getElementById('hb-total').textContent = (out.total_heat_duty ?? 0).toFixed(1);
                document.getElementById('hb-actual').textContent = (out.actual_heat_duty ?? 0).toFixed(1);
                document.getElementById('hb-t-in').textContent = `T = ${params.inlet_temperature} K`;
                document.getElementById('hb-t-out').textContent = `T = ${params.outlet_temperature} K`;
                const q = out.total_heat_duty ?? 0;
                document.getElementById('hb-q-label').textContent = Math.abs(q) >= 1000 ? `Q = ${(q/1000).toFixed(2)} MW` : `Q = ${q.toFixed(0)} kW`;
                const phase = out.phase_info || {};
                const phaseName = ph => ph ? tr(phaseJa[ph] || ph, ph) : '-';
                document.getElementById('hb-phase-in').textContent = phaseName(phase.inlet_phase);
                document.getElementById('hb-phase-out').textContent = phaseName(phase.outlet_phase);
                document.getElementById('hb-bp').textContent = phase.boiling_point ? `${phase.boiling_point.toFixed(1)} K` : '-';
                document.getElementById('hb-pc').textContent = phase.has_phase_change ? tr('あり', 'Yes') : tr('なし', 'No');
                const warn = document.getElementById('hb-warnings');
                if (data.warnings?.length) {
                    warn.classList.remove('hidden');
                    document.getElementById('hb-warn-list').innerHTML = data.warnings.map(w => `<li>${escapeHtml(w)}</li>`).join('');
                } else warn.classList.add('hidden');
                if (out.calculation_steps?.length) document.getElementById('hb-steps').innerHTML = renderSteps(out.calculation_steps);
                saveHistory('heat_balance', params, out);
                showResult('heat_balance');
                toast(t('msg.complete'));
            } else {
                handleApiError(data);
            }
        } catch (err) {
            handleConnectionError(err);
        } finally {
            endCalculation(form);
        }
    };
}

// ==================== Extraction Form ====================
function initExtractionForm() {
    document.getElementById('extraction-form').onsubmit = async e => {
        e.preventDefault();
        const form = e.target;
        const valid = [
            validateRequired(form, 'solute', tr('溶質', 'Solute')),
            validateRequired(form, 'carrier', tr('原溶媒', 'Carrier')),
            validateRequired(form, 'solvent', tr('抽剤', 'Solvent')),
            validateNumber(form, 'feed_flow_rate', tr('原料流量', 'Feed flow'), 0.001),
            validateComposition(form, 'feed_composition', tr('原料組成', 'Feed composition')),
            validateNumber(form, 'solvent_flow_rate', tr('抽剤流量', 'Solvent flow'), 0.001),
        ].every(Boolean);
        if (!valid) return;
        if (!startCalculation(form, 'extraction')) return;
        formDirty = false;
        const fd = new FormData(form);
        const stagesVal = fd.get('stages');
        const params = {
            solute: fd.get('solute'),
            carrier: fd.get('carrier'),
            solvent: fd.get('solvent'),
            feed_flow_rate: parseFloat(fd.get('feed_flow_rate')),
            feed_composition: parseFloat(fd.get('feed_composition')),
            solvent_flow_rate: parseFloat(fd.get('solvent_flow_rate')),
            temperature: numOr(fd, 'temperature', 298.15),
            recovery: numOr(fd, 'recovery', 0.9)
        };
        if (stagesVal && stagesVal.trim() !== '') {
            params.stages = parseInt(stagesVal);
        }
        try {
            const res = await apiFetch(`${API_BASE}/calculate/extraction`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ parameters: params })
            });
            const data = await res.json();
            if (data.success) {
                const out = data.outputs;
                document.getElementById('ext-system').textContent = tr(`${params.solute} (原溶媒 ${params.carrier} / 抽剤 ${params.solvent})`, `${params.solute} from ${params.carrier} into ${params.solvent}`);
                document.getElementById('ext-result-recovery').textContent = out.recovery != null ? (out.recovery * 100).toFixed(1) : '-';
                document.getElementById('ext-result-stages').textContent = out.actual_stages ?? '-';
                document.getElementById('ext-factor').textContent = (out.extraction_factor ?? 0).toFixed(3);
                document.getElementById('ext-m').textContent = (out.distribution_coefficient ?? 0).toFixed(3);
                document.getElementById('ext-feed-label').textContent = `${params.feed_flow_rate} kmol/h`;
                document.getElementById('ext-solv-label').textContent = `${params.solvent_flow_rate} kmol/h`;
                document.getElementById('ext-raff-label').textContent = `${(out.raffinate_flow_rate ?? 0).toFixed(1)} kmol/h`;
                document.getElementById('ext-extract-label').textContent = `${(out.extract_flow_rate ?? 0).toFixed(1)} kmol/h`;
                const stagesSvg = document.getElementById('ext-stages-svg');
                stagesSvg.innerHTML = '';
                const nStages = Math.max(0, out.actual_stages ?? 0);
                const stageHeight = 200 / Math.max(1, Math.min(nStages, 10));
                for (let i = 0; i < Math.min(nStages, 10); i++) {
                    const y = 50 + i * stageHeight + stageHeight / 2;
                    stagesSvg.innerHTML += `<line x1="185" y1="${y}" x2="295" y2="${y}" stroke="var(--glass-border)" stroke-width="1" stroke-dasharray="4,4"/>`;
                    stagesSvg.innerHTML += `<text x="300" y="${y+4}" font-size="9" fill="var(--text-dim)">${i+1}</text>`;
                }
                if (nStages > 10) {
                    stagesSvg.innerHTML += `<text x="240" y="270" text-anchor="middle" font-size="9" fill="var(--text-muted)">${tr(`全${nStages}段`, `${nStages} stages in total`)}</text>`;
                }
                document.getElementById('ext-tbl-feed').textContent = params.feed_flow_rate.toFixed(1);
                document.getElementById('ext-tbl-xf').textContent = params.feed_composition.toFixed(4);
                document.getElementById('ext-tbl-solv').textContent = params.solvent_flow_rate.toFixed(1);
                document.getElementById('ext-tbl-ys').textContent = '0.0000';
                document.getElementById('ext-tbl-raff').textContent = (out.raffinate_flow_rate ?? 0).toFixed(2);
                document.getElementById('ext-tbl-xr').textContent = (out.raffinate_composition ?? 0).toFixed(6);
                document.getElementById('ext-tbl-extract').textContent = (out.extract_flow_rate ?? 0).toFixed(2);
                document.getElementById('ext-tbl-ye').textContent = (out.extract_composition ?? 0).toFixed(6);
                const warn = document.getElementById('ext-warnings');
                if (data.warnings?.length) {
                    warn.classList.remove('hidden');
                    document.getElementById('ext-warn-list').innerHTML = data.warnings.map(w => `<li>${escapeHtml(w)}</li>`).join('');
                } else warn.classList.add('hidden');
                if (out.calculation_steps?.length) document.getElementById('ext-steps').innerHTML = renderSteps(out.calculation_steps);
                saveHistory('extraction', params, out);
                showResult('extraction');
                toast(t('msg.complete'));
            } else {
                handleApiError(data);
            }
        } catch (err) {
            handleConnectionError(err);
        } finally {
            endCalculation(form);
        }
    };
}

// ==================== Absorption Form ====================
function initAbsorptionForm() {
    document.getElementById('absorption-form').onsubmit = async e => {
        e.preventDefault();
        const form = e.target;
        const valid = [
            validateRequired(form, 'gas_component', tr('吸収成分', 'Absorbed component')),
            validateRequired(form, 'carrier_gas', tr('同伴ガス', 'Carrier gas')),
            validateRequired(form, 'solvent', tr('吸収液', 'Solvent')),
            validateNumber(form, 'gas_flow_rate', tr('ガス流量', 'Gas flow'), 0.001),
            validateComposition(form, 'inlet_gas_composition', tr('入口ガス組成', 'Inlet composition')),
        ].every(Boolean);
        if (!valid) return;
        if (!startCalculation(form, 'absorption')) return;
        const fd = new FormData(form);
        const liquidFlowVal = fd.get('liquid_flow_rate');
        const params = {
            gas_component: fd.get('gas_component'),
            carrier_gas: fd.get('carrier_gas'),
            solvent: fd.get('solvent'),
            gas_flow_rate: parseFloat(fd.get('gas_flow_rate')),
            inlet_gas_composition: parseFloat(fd.get('inlet_gas_composition')),
            temperature: numOr(fd, 'temperature', 298.15),
            pressure: numOr(fd, 'pressure', 101325),
            removal_efficiency: numOr(fd, 'removal_efficiency', 0.9)
        };
        if (liquidFlowVal && liquidFlowVal.trim() !== '') {
            params.liquid_flow_rate = parseFloat(liquidFlowVal);
        }
        try {
            const res = await apiFetch(`${API_BASE}/calculate/absorption`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ parameters: params })
            });
            const data = await res.json();
            if (data.success) {
                const out = data.outputs;
                document.getElementById('abs-system').textContent = tr(`${params.gas_component} → ${params.solvent} (同伴ガス ${params.carrier_gas})`, `${params.gas_component} into ${params.solvent}`);
                document.getElementById('abs-removal').textContent = out.removal_efficiency != null ? (out.removal_efficiency * 100).toFixed(1) : '-';
                document.getElementById('abs-stages').textContent = out.actual_stages ?? '-';
                document.getElementById('abs-factor').textContent = (out.absorption_factor ?? 0).toFixed(3);
                document.getElementById('abs-lg').textContent = (out.liquid_gas_ratio ?? 0).toFixed(3);
                document.getElementById('abs-gas-in-label').textContent = `${params.gas_flow_rate} kmol/h`;
                document.getElementById('abs-gas-out-label').textContent = `${(out.outlet_gas_flow ?? 0).toFixed(1)} kmol/h`;
                document.getElementById('abs-liq-out-label').textContent = `${(out.outlet_liquid_flow ?? 0).toFixed(1)} kmol/h`;
                const stagesSvg = document.getElementById('abs-stages-svg');
                stagesSvg.innerHTML = '';
                const nStages = Math.max(0, out.actual_stages ?? 0);
                const stageHeight = 220 / Math.max(1, Math.min(nStages, 10));
                for (let i = 0; i < Math.min(nStages, 10); i++) {
                    const y = 50 + i * stageHeight + stageHeight / 2;
                    stagesSvg.innerHTML += `<line x1="155" y1="${y}" x2="265" y2="${y}" stroke="var(--glass-border)" stroke-width="1" stroke-dasharray="4,4"/>`;
                    stagesSvg.innerHTML += `<text x="275" y="${y+4}" font-size="9" fill="var(--text-dim)">${i+1}</text>`;
                }
                if (nStages > 10) {
                    stagesSvg.innerHTML += `<text x="210" y="285" text-anchor="middle" font-size="9" fill="var(--text-muted)">${tr(`全${nStages}段`, `${nStages} stages in total`)}</text>`;
                }
                document.getElementById('abs-tbl-gin').textContent = params.gas_flow_rate.toFixed(1);
                document.getElementById('abs-tbl-yin').textContent = params.inlet_gas_composition.toFixed(4);
                document.getElementById('abs-tbl-gout').textContent = (out.outlet_gas_flow ?? 0).toFixed(2);
                document.getElementById('abs-tbl-yout').textContent = formatReportValue(out.outlet_gas_composition ?? 0);
                const L_in = Math.max(0, (out.outlet_liquid_flow ?? 0) - (out.absorbed_amount ?? 0));
                document.getElementById('abs-tbl-lin').textContent = L_in.toFixed(1);
                document.getElementById('abs-tbl-xin').textContent = '0.0000';
                document.getElementById('abs-tbl-lout').textContent = (out.outlet_liquid_flow ?? 0).toFixed(2);
                document.getElementById('abs-tbl-xout').textContent = (out.outlet_liquid_composition ?? 0).toFixed(6);
                document.getElementById('abs-absorbed').textContent = (out.absorbed_amount ?? 0).toFixed(3);
                const warn = document.getElementById('abs-warnings');
                if (data.warnings?.length) {
                    warn.classList.remove('hidden');
                    document.getElementById('abs-warn-list').innerHTML = data.warnings.map(w => `<li>${escapeHtml(w)}</li>`).join('');
                } else warn.classList.add('hidden');
                if (out.calculation_steps?.length) document.getElementById('abs-steps').innerHTML = renderSteps(out.calculation_steps);
                saveHistory('absorption', params, out);
                showResult('absorption');
                toast(t('msg.complete'));
            } else {
                handleApiError(data);
            }
        } catch (err) {
            handleConnectionError(err);
        } finally {
            endCalculation(form);
        }
    };
}

// ==================== LCOH Form ====================
let lcohSensitivityData = null;
let currentSensChart = 'electricity';

function initLcohForm() {
    document.getElementById('lcoh-method').onchange = function() {
        const method = this.value;
        const isElec = method.includes('electrolysis');
        document.getElementById('lcoh-elec-group').classList.toggle('hidden', !isElec);
        document.getElementById('lcoh-gas-group').classList.toggle('hidden', isElec);
    };

    document.getElementById('lcoh-form').onsubmit = async e => {
        e.preventDefault();
        const form = e.target;
        const valid = [
            validateNumber(form, 'capacity', tr('設備容量', 'Capacity'), 0.1, 10000),
            validateNumber(form, 'operating_hours', tr('年間稼働時間', 'Operating hours'), 100, 8760),
        ].every(Boolean);
        if (!valid) return;
        if (!startCalculation(form, 'lcoh')) return;
        const fd = new FormData(form);
        const method = fd.get('production_method');
        const params = {
            production_method: method,
            capacity: parseFloat(fd.get('capacity')),
            operating_hours: parseFloat(fd.get('operating_hours')),
            opex_percent: numOr(fd, 'opex_percent', 2.0),
            discount_rate: numOr(fd, 'discount_rate', 6.0),  // percent; the API divides by 100
            project_lifetime: Math.round(numOr(fd, 'project_lifetime', 20)),
            carbon_price: numOr(fd, 'carbon_price', 0),
            maintenance_days: numOr(fd, 'maintenance_days', 0),
            labor_cost: numOr(fd, 'labor_cost', 0),
            maintenance_cost: numOr(fd, 'maintenance_cost', 0),
            capex_subsidy_percent: numOr(fd, 'capex_subsidy_percent', 0),
            capex_subsidy_amount: numOr(fd, 'capex_subsidy_amount', 0),
            subsidies: numOr(fd, 'subsidies', 0)
        };
        const capexVal = fd.get('capex_per_kw');
        if (capexVal && capexVal.trim() !== '') {
            params.capex_per_kw = parseFloat(capexVal);
        }
        if (method.includes('electrolysis')) {
            params.electricity_price = numOr(fd, 'electricity_price', 50);
        } else {
            params.natural_gas_price = numOr(fd, 'natural_gas_price', 30);
        }

        try {
            const res = await apiFetch(`${API_BASE}/calculate/lcoh`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ parameters: params })
            });
            const data = await res.json();
            if (data.success) {
                const out = data.outputs;
                lcohSensitivityData = out.sensitivity_data;
                const methodName = t('m.' + method);
                document.getElementById('lcoh-method-label').textContent = methodName.startsWith('m.') ? method : methodName;
                document.getElementById('lcoh-value').textContent = (out.lcoh ?? 0).toFixed(2);
                document.getElementById('lcoh-production').textContent = ((out.annual_h2_production ?? 0) / 1000).toFixed(1);
                document.getElementById('lcoh-capex').textContent = ((out.total_capex ?? 0) / 1000000).toFixed(2);
                document.getElementById('lcoh-efficiency').textContent = (out.energy_efficiency ?? 0).toFixed(1);
                document.getElementById('lcoh-carbon').textContent = (out.carbon_intensity ?? 0).toFixed(2);
                const bd = out.lcoh_breakdown || {};
                const labor = bd.labor || 0;
                const maintenance = bd.maintenance || 0;
                const water = bd.water || 0;
                const revenue = bd.revenue_offset || 0;
                const totalPositive = (bd.capex || 0) + (bd.energy || 0) + (bd.opex || 0) + labor + maintenance + (bd.stack_replacement || 0) + (bd.carbon || 0) + water;
                const pct = (v) => totalPositive > 0 ? ((v / totalPositive) * 100).toFixed(1) + '%' : '-';
                document.getElementById('lcoh-tbl-capex').textContent = (bd.capex || 0).toFixed(3);
                document.getElementById('lcoh-tbl-capex-pct').textContent = pct(bd.capex || 0);
                document.getElementById('lcoh-tbl-energy').textContent = (bd.energy || 0).toFixed(3);
                document.getElementById('lcoh-tbl-energy-pct').textContent = pct(bd.energy || 0);
                document.getElementById('lcoh-tbl-opex').textContent = (bd.opex || 0).toFixed(3);
                document.getElementById('lcoh-tbl-opex-pct').textContent = pct(bd.opex || 0);
                document.getElementById('lcoh-tbl-labor').textContent = labor.toFixed(3);
                document.getElementById('lcoh-tbl-labor-pct').textContent = pct(labor);
                document.getElementById('lcoh-tbl-maint').textContent = maintenance.toFixed(3);
                document.getElementById('lcoh-tbl-maint-pct').textContent = pct(maintenance);
                document.getElementById('lcoh-tbl-stack').textContent = (bd.stack_replacement || 0).toFixed(3);
                document.getElementById('lcoh-tbl-stack-pct').textContent = pct(bd.stack_replacement || 0);
                document.getElementById('lcoh-tbl-water').textContent = water.toFixed(3);
                document.getElementById('lcoh-tbl-water-pct').textContent = pct(water);
                document.getElementById('lcoh-tbl-carbon').textContent = (bd.carbon || 0).toFixed(3);
                document.getElementById('lcoh-tbl-carbon-pct').textContent = pct(bd.carbon || 0);
                document.getElementById('lcoh-tbl-revenue').textContent = revenue.toFixed(3);
                document.getElementById('lcoh-tbl-revenue-pct').textContent = pct(revenue);
                drawLcohBreakdownChart(bd, totalPositive);
                currentSensChart = method.includes('electrolysis') ? 'electricity' : 'gas';
                drawLcohSensitivityChart();
                if (out.calculation_steps?.length) document.getElementById('lcoh-steps').innerHTML = renderSteps(out.calculation_steps);
                saveHistory('lcoh', params, out);
                showResult('lcoh');
                toast(t('msg.complete'));
            } else {
                handleApiError(data);
            }
        } catch (err) {
            handleConnectionError(err);
        } finally {
            endCalculation(form);
        }
    };
}

// ==================== Auto-generate Tooltips from SKILL_PARAMS ====================
function initTooltips() {
    const formMap = {
        property_estimation: 'property-form',
        distillation: 'distillation-form',
        mass_balance: 'mass_balance-form',
        heat_balance: 'heat_balance-form',
        extraction: 'extraction-form',
        absorption: 'absorption-form',
        lcoh: 'lcoh-form',
    };

    Object.entries(SKILL_PARAMS).forEach(([skill, params]) => {
        const formId = formMap[skill];
        const form = document.getElementById(formId);
        if (!form) return;

        params.forEach(param => {
            const input = form.querySelector(`[name="${param.name}"]`);
            if (!input) return;

            // Find the label (parent or sibling)
            const label = input.closest('label') || input.parentElement.querySelector('label');
            const container = label || input.parentElement;

            // Build tooltip text
            let tip = tr(param.ja, param.en);
            if (param.unit) tip += ` [${param.unit}]`;
            if (param.range) tip += tr(`　範囲 ${param.range}`, `, range ${param.range}`);
            if (param.default !== undefined) tip += tr(`　既定値 ${param.default}`, `, default ${param.default}`);

            // Create tooltip trigger
            const trigger = document.createElement('span');
            trigger.className = 'tooltip-trigger';
            trigger.setAttribute('tabindex', '0');
            trigger.setAttribute('aria-label', tip);
            trigger.textContent = '?';

            const content = document.createElement('span');
            content.className = 'tooltip-content';
            content.textContent = tip;
            trigger.appendChild(content);

            container.appendChild(trigger);
        });
    });
}

// Initialize all form handlers
function initAllForms() {
    initPropertyForm();
    initDistillationForm();
    initMassBalanceForm();
    initHeatBalanceForm();
    initExtractionForm();
    initAbsorptionForm();
    initLcohForm();
    initTooltips();

    // Track form dirty state for unsaved changes warning
    document.querySelectorAll('.form-section input, .form-section select').forEach(el => {
        el.addEventListener('input', () => { formDirty = true; });
    });
    window.addEventListener('beforeunload', e => {
        if (formDirty) {
            e.preventDefault();
            e.returnValue = '';
        }
    });
}
