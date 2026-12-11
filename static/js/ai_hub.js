// AI Intelligence Hub Frontend Logic

// Initialize AI Hub listeners and prefill options
document.addEventListener('DOMContentLoaded', () => {
    initAIHub();
});

function initAIHub() {
    // Populate employee dropdowns for AI modules
    loadAIEmployeeDropdowns();
}

async function loadAIEmployeeDropdowns() {
    try {
        const res = await fetch('/api/employees?per_page=100');
        const json = await res.json();
        if (json.success) {
            const employees = json.data.employees;
            const dropdowns = ['aiReviewEmpSelect', 'aiSkillGapEmpSelect', 'aiAttritionEmpSelect'];
            
            dropdowns.forEach(id => {
                const el = document.getElementById(id);
                if (!el) return;
                el.innerHTML = '<option value="">-- Select an Employee --</option>';
                employees.forEach(emp => {
                    el.innerHTML += `<option value="${emp.id}">${emp.first_name} ${emp.last_name} (${emp.role_title} - ${emp.department_name})</option>`;
                });
            });
        }
    } catch (e) {
        console.error('Failed to load employee list for AI tools:', e);
    }
}

// =========================================================================
// 1. TEXT-TO-SQL
// =========================================================================
function setAIPrompt(text) {
    const input = document.getElementById('aiSqlPromptInput');
    if (input) {
        input.value = text;
        submitTextToSQL();
    }
}

async function submitTextToSQL() {
    const input = document.getElementById('aiSqlPromptInput');
    const prompt = input.value.trim();
    if (!prompt) return;

    const btn = document.getElementById('aiSqlSubmitBtn');
    const statusEl = document.getElementById('aiSqlStatus');
    const resultsContainer = document.getElementById('aiSqlResultsContainer');
    
    btn.disabled = true;
    btn.innerHTML = `<i data-lucide="loader" class="w-4 h-4 animate-spin inline mr-1"></i> Processing...`;
    statusEl.innerHTML = `<span class="text-indigo-400">Interpreting natural language & generating query...</span>`;
    lucide.createIcons();

    try {
        const res = await fetch('/api/ai/text-to-sql', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ prompt })
        });
        const data = await res.json();

        if (data.success) {
            resultsContainer.classList.remove('hidden');
            if (document.getElementById('aiGeneratedSql')) {
                document.getElementById('aiGeneratedSql').innerText = data.generated_sql;
            }
            document.getElementById('aiQuerySummary').innerText = data.summary;

            // Render Table
            renderQueryResultsTable(data.columns, data.rows);

            // Render Chart
            renderAIQueryChart('aiDynamicChartCanvas', data.chart_type, data.columns, data.rows, data.chart_title);

            statusEl.innerHTML = `<span class="text-emerald-400 font-semibold"><i data-lucide="check-circle" class="w-3.5 h-3.5 inline mr-1"></i> Answer generated successfully</span>`;
        } else {
            statusEl.innerHTML = `<span class="text-rose-400">Assistant notice: ${data.error}</span>`;
        }
    } catch (e) {
        statusEl.innerHTML = `<span class="text-rose-400">Request notice: ${e.message}</span>`;
    } finally {
        btn.disabled = false;
        btn.innerHTML = `<i data-lucide="sparkles" class="w-4 h-4 inline mr-1"></i> Ask Assistant`;
        lucide.createIcons();
    }
}

function renderQueryResultsTable(columns, rows) {
    const head = document.getElementById('aiResultsTableHead');
    const body = document.getElementById('aiResultsTableBody');
    head.innerHTML = '';
    body.innerHTML = '';

    if (!columns || columns.length === 0) return;

    // Header row
    let headerHtml = '<tr>';
    columns.forEach(col => {
        headerHtml += `<th class="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">${col.replace(/_/g, ' ')}</th>`;
    });
    headerHtml += '</tr>';
    head.innerHTML = headerHtml;

    // Data rows (up to 25)
    rows.slice(0, 25).forEach(row => {
        let rowHtml = '<tr class="border-t border-slate-200 hover:bg-blue-50/40 transition">';
        columns.forEach(col => {
            let val = row[col];
            if (val === null || val === undefined) val = '-';
            else if (typeof val === 'number' && (col.toLowerCase().includes('salary') || col.toLowerCase().includes('budget') || col.toLowerCase().includes('spend'))) {
                val = typeof formatINR === 'function' ? formatINR(val) : '₹ ' + val.toLocaleString('en-IN');
            }
            rowHtml += `<td class="px-4 py-2.5 text-xs text-slate-800 font-mono">${val}</td>`;
        });
        rowHtml += '</tr>';
        body.innerHTML += rowHtml;
    });
}

// =========================================================================
// 2. ATTRITION RISK ANALYZER
// =========================================================================
async function runAttritionAnalysis() {
    const empId = document.getElementById('aiAttritionEmpSelect').value;
    if (!empId) {
        alert('Please select an employee first.');
        return;
    }

    const container = document.getElementById('aiAttritionResults');
    container.innerHTML = `<div class="p-8 text-center text-slate-500"><i data-lucide="loader" class="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-600"></i> Calculating multi-factor risk signals...</div>`;
    container.classList.remove('hidden');
    lucide.createIcons();

    try {
        const res = await fetch(`/api/ai/attrition/${empId}`);
        const data = await res.json();
        if (!data.success) throw new Error(data.error);

        const r = data.data;
        const colorClasses = {
            red: 'text-rose-700 bg-rose-50 border-rose-200',
            amber: 'text-amber-700 bg-amber-50 border-amber-200',
            blue: 'text-blue-700 bg-blue-50 border-blue-200',
            emerald: 'text-emerald-700 bg-emerald-50 border-emerald-200'
        }[r.badge_color] || 'text-slate-800 bg-slate-50 border-slate-200';

        let factorsHtml = '';
        r.risk_factors.forEach(f => {
            factorsHtml += `
                <div class="p-3 bg-white rounded-xl border border-slate-200 shadow-2xs">
                    <div class="flex items-center justify-between mb-1">
                        <span class="font-bold text-slate-900 text-xs">${f.factor}</span>
                        <span class="text-[10px] px-2 py-0.5 rounded font-bold ${f.severity === 'Critical' ? 'bg-rose-100 text-rose-700 border border-rose-200' : 'bg-amber-100 text-amber-700 border border-amber-200'}">${f.severity}</span>
                    </div>
                    <p class="text-xs text-slate-600">${f.detail}</p>
                </div>
            `;
        });

        let actionsHtml = '';
        r.retention_actions.forEach(act => {
            actionsHtml += `
                <li class="flex items-start space-x-2 text-xs text-slate-700">
                    <i data-lucide="check-circle-2" class="w-4 h-4 text-emerald-600 mt-0.5 shrink-0"></i>
                    <span>${act}</span>
                </li>
            `;
        });

        container.innerHTML = `
            <div class="space-y-6">
                <!-- Header Score Card -->
                <div class="flex flex-col md:flex-row items-center justify-between p-5 rounded-2xl border shadow-xs ${colorClasses}">
                    <div class="mb-4 md:mb-0">
                        <h4 class="text-base font-bold text-slate-900">${r.name}</h4>
                        <p class="text-xs text-slate-500">${r.role} • ${r.department}</p>
                        <p class="text-xs text-slate-700 mt-1">Current CTC: <strong class="text-slate-900 font-mono">${formatINR(r.current_salary)}</strong> (Role Benchmark: ${formatINR(r.role_avg_salary)})</p>
                    </div>
                    <div class="text-center">
                        <div class="text-3xl font-extrabold tracking-tight font-mono">${r.risk_score}%</div>
                        <div class="text-[11px] font-bold uppercase tracking-wider mt-0.5">${r.risk_level} Retention Risk</div>
                    </div>
                </div>

                <!-- Factors & Actions Grid -->
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div class="space-y-3">
                        <h5 class="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center">
                            <i data-lucide="alert-triangle" class="w-4 h-4 text-amber-600 mr-1.5"></i> Detected Risk Signals
                        </h5>
                        <div class="space-y-2">
                            ${factorsHtml || '<p class="text-xs text-slate-500">No critical risk flags detected.</p>'}
                        </div>
                    </div>
                    <div class="space-y-3">
                        <h5 class="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center">
                            <i data-lucide="shield-check" class="w-4 h-4 text-emerald-600 mr-1.5"></i> Recommended Retention Roadmap
                        </h5>
                        <ul class="space-y-2 bg-slate-50 p-4 rounded-xl border border-slate-200">
                            ${actionsHtml}
                        </ul>
                    </div>
                </div>
            </div>
        `;
        lucide.createIcons();
    } catch (e) {
        container.innerHTML = `<div class="p-4 text-rose-400 text-sm">Failed to analyze attrition: ${e.message}</div>`;
    }
}

// Quick trigger for an employee from anywhere in the UI
function quickAnalyzeAttrition(empId) {
    switchTab('ai-hub');
    const select = document.getElementById('aiAttritionEmpSelect');
    if (select) {
        select.value = empId;
        runAttritionAnalysis();
    }
}

// =========================================================================
// 3. SMART PERFORMANCE REVIEW GENERATOR
// =========================================================================
async function generateAIReview() {
    const empId = document.getElementById('aiReviewEmpSelect').value;
    const period = document.getElementById('aiReviewPeriodSelect').value;
    if (!empId) {
        alert('Please select an employee first.');
        return;
    }

    const container = document.getElementById('aiReviewResults');
    container.innerHTML = `<div class="p-8 text-center text-slate-400"><i data-lucide="loader" class="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-400"></i> Synthesizing review...</div>`;
    container.classList.remove('hidden');
    lucide.createIcons();

    try {
        const res = await fetch('/api/ai/review', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ employee_id: empId, period: period })
        });
        const data = await res.json();
        if (!data.success) throw new Error(data.error);

        const rev = data.data;
        container.innerHTML = `
            <div class="p-5 rounded-xl bg-slate-900/70 border border-indigo-500/30 space-y-4">
                <div class="flex items-center justify-between border-b border-slate-800 pb-3">
                    <div>
                        <h4 class="text-base font-bold text-white">${rev.name || 'Performance Appraisal'}</h4>
                        <p class="text-xs text-slate-400">${rev.role} • ${rev.department} • Period: ${rev.review_period}</p>
                    </div>
                    <div class="text-right">
                        <span class="px-2.5 py-1 rounded bg-indigo-500/20 text-indigo-300 text-sm font-bold border border-indigo-500/30">
                            ★ ${rev.rating} / 5.0
                        </span>
                        <div class="text-[10px] text-slate-500 mt-1">${rev.source || 'AI Generated'}</div>
                    </div>
                </div>

                <div>
                    <h5 class="text-xs font-semibold text-indigo-400 uppercase tracking-wider mb-1">Executive Summary</h5>
                    <p class="text-sm text-slate-300 leading-relaxed">${rev.summary || rev.generated_text}</p>
                </div>

                ${rev.achievements ? `
                <div>
                    <h5 class="text-xs font-semibold text-emerald-400 uppercase tracking-wider mb-2">Key Achievements</h5>
                    <ul class="space-y-1 text-xs text-slate-300 list-disc list-inside">
                        ${rev.achievements.map(a => `<li>${a}</li>`).join('')}
                    </ul>
                </div>
                ` : ''}

                ${rev.improvement_areas ? `
                <div>
                    <h5 class="text-xs font-semibold text-amber-400 uppercase tracking-wider mb-2">Development & Growth Opportunities</h5>
                    <ul class="space-y-1 text-xs text-slate-300 list-disc list-inside">
                        ${rev.improvement_areas.map(i => `<li>${i}</li>`).join('')}
                    </ul>
                </div>
                ` : ''}
            </div>
        `;
        lucide.createIcons();
    } catch (e) {
        container.innerHTML = `<div class="p-4 text-rose-400 text-sm">Failed to generate review: ${e.message}</div>`;
    }
}

// =========================================================================
// 4. SKILL GAP ADVISOR
// =========================================================================
async function runSkillGapAnalysis() {
    const empId = document.getElementById('aiSkillGapEmpSelect').value;
    if (!empId) {
        alert('Please select an employee first.');
        return;
    }

    const container = document.getElementById('aiSkillGapResults');
    container.innerHTML = `<div class="p-8 text-center text-slate-400"><i data-lucide="loader" class="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-400"></i> Calculating skill matrix & roadmap...</div>`;
    container.classList.remove('hidden');
    lucide.createIcons();

    try {
        const res = await fetch(`/api/ai/skill-gap/${empId}`);
        const data = await res.json();
        if (!data.success) throw new Error(data.error);

        const s = data.data;
        container.innerHTML = `
            <div class="space-y-5">
                <div class="flex flex-col sm:flex-row items-center justify-between p-4 bg-slate-900/60 rounded-xl border border-slate-800">
                    <div>
                        <span class="text-xs text-indigo-400 font-semibold uppercase">Career Progression Pathway</span>
                        <h4 class="text-base font-bold text-white mt-0.5">${s.employee_name}: ${s.current_role} ➔ <span class="text-indigo-300">${s.target_role}</span></h4>
                        <p class="text-xs text-slate-400">Target Role Compensation: <strong class="text-slate-200">${s.target_salary_band}</strong></p>
                    </div>
                    <div class="mt-3 sm:mt-0 text-center">
                        <div class="text-3xl font-extrabold text-indigo-400">${s.match_percentage}%</div>
                        <div class="text-[11px] text-slate-400">Skill Alignment</div>
                    </div>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div class="p-4 bg-slate-900/40 rounded-lg border border-slate-800">
                        <h5 class="text-xs font-semibold text-emerald-400 uppercase tracking-wider mb-2">Mastered & Matched Competencies</h5>
                        <div class="flex flex-wrap gap-1.5">
                            ${s.matched_requirements.map(sk => `<span class="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 rounded text-xs border border-emerald-500/30">${sk}</span>`).join('') || '<span class="text-xs text-slate-500">None detected</span>'}
                        </div>
                    </div>
                    <div class="p-4 bg-slate-900/40 rounded-lg border border-slate-800">
                        <h5 class="text-xs font-semibold text-rose-400 uppercase tracking-wider mb-2">Target Role Competency Gaps</h5>
                        <div class="flex flex-wrap gap-1.5">
                            ${s.missing_skills.map(sk => `<span class="px-2 py-0.5 bg-rose-500/20 text-rose-300 rounded text-xs border border-rose-500/30">${sk}</span>`).join('') || '<span class="text-xs text-emerald-400">All competencies mastered! Ready for promotion.</span>'}
                        </div>
                    </div>
                </div>

                <div>
                    <h5 class="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">6-Month Upskilling Roadmap</h5>
                    <div class="space-y-2">
                        ${s.upskilling_roadmap.map(step => `
                            <div class="p-3 bg-slate-900/60 rounded-lg border border-slate-800 flex items-start space-x-3">
                                <i data-lucide="book-open" class="w-4 h-4 text-indigo-400 mt-0.5 shrink-0"></i>
                                <div>
                                    <div class="text-xs font-semibold text-indigo-300">${step.milestone}</div>
                                    <div class="text-xs text-slate-400 mt-0.5">${step.action}</div>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            </div>
        `;
        lucide.createIcons();
    } catch (e) {
        container.innerHTML = `<div class="p-4 text-rose-400 text-sm">Failed to evaluate skill gaps: ${e.message}</div>`;
    }
}

// =========================================================================
// 5. RESUME & BIO SMART PARSER
// =========================================================================
let parsedCandidateData = null;

async function parseResumeText() {
    const text = document.getElementById('aiResumeInput').value.trim();
    if (!text) {
        alert('Please paste a resume or candidate bio first.');
        return;
    }

    const container = document.getElementById('aiResumeResults');
    container.innerHTML = `<div class="p-8 text-center text-slate-400"><i data-lucide="loader" class="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-400"></i> Parsing resume entities & skills...</div>`;
    container.classList.remove('hidden');
    lucide.createIcons();

    try {
        const res = await fetch('/api/ai/parse-resume', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text })
        });
        const data = await res.json();
        if (!data.success) throw new Error(data.error);

        parsedCandidateData = data.data;
        const c = parsedCandidateData;

        container.innerHTML = `
            <div class="p-5 bg-slate-900/60 rounded-xl border border-indigo-500/30 space-y-4">
                <div class="flex items-center justify-between border-b border-slate-800 pb-3">
                    <div>
                        <h4 class="text-base font-bold text-white">${c.first_name} ${c.last_name}</h4>
                        <p class="text-xs text-slate-400">${c.email} • ${c.phone}</p>
                    </div>
                    <span class="px-2.5 py-1 rounded bg-emerald-500/20 text-emerald-300 text-xs font-semibold">
                        Match Confidence: ${c.confidence_score}
                    </span>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div>
                        <span class="text-slate-400">Suggested Department:</span>
                        <div class="text-slate-200 font-semibold">${c.suggested_department}</div>
                    </div>
                    <div>
                        <span class="text-slate-400">Suggested Role:</span>
                        <div class="text-slate-200 font-semibold">${c.suggested_role}</div>
                    </div>
                    <div>
                        <span class="text-slate-400">Estimated Market Salary:</span>
                        <div class="text-emerald-400 font-bold">$${c.estimated_salary.toLocaleString()} / year</div>
                    </div>
                </div>

                <div>
                    <span class="text-xs text-slate-400 block mb-1.5">Extracted Tech Stack & Skills:</span>
                    <div class="flex flex-wrap gap-1.5">
                        ${c.skills.map(sk => `<span class="px-2 py-0.5 bg-indigo-500/20 text-indigo-300 rounded text-xs border border-indigo-500/30">${sk}</span>`).join('')}
                    </div>
                </div>

                <div class="pt-2 flex justify-end">
                    <button onclick="onboardParsedCandidate()" class="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg shadow-lg flex items-center space-x-1.5 transition">
                        <i data-lucide="user-plus" class="w-4 h-4"></i>
                        <span>1-Click Onboard Candidate to Database</span>
                    </button>
                </div>
            </div>
        `;
        lucide.createIcons();
    } catch (e) {
        container.innerHTML = `<div class="p-4 text-rose-400 text-sm">Parsing failed: ${e.message}</div>`;
    }
}

function onboardParsedCandidate() {
    if (!parsedCandidateData) return;
    openEmployeeModal();
    // Prefill form
    document.getElementById('empFirstName').value = parsedCandidateData.first_name;
    document.getElementById('empLastName').value = parsedCandidateData.last_name;
    document.getElementById('empEmail').value = parsedCandidateData.email;
    document.getElementById('empPhone').value = parsedCandidateData.phone;
    document.getElementById('empSalary').value = parsedCandidateData.estimated_salary;
    document.getElementById('empSkills').value = parsedCandidateData.skills.join(', ');
    document.getElementById('empBio').value = parsedCandidateData.bio;
    document.getElementById('empDepartment').value = parsedCandidateData.suggested_department_id;
    
    // Update role select after department selection
    filterRolesByDepartment(parsedCandidateData.suggested_department_id, parsedCandidateData.suggested_role_id);
}
