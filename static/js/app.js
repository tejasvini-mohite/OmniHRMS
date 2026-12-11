// OmniHRMS India - Corporate HR Application Logic

let currentTab = 'dashboard';
let currentEmpPage = 1;
let departmentsCache = [];
let rolesCache = [];
let currentUser = null;
let isPunchedIn = false;

document.addEventListener('DOMContentLoaded', () => {
    initApp();
    startClock();
});

function startClock() {
    function update() {
        const el = document.getElementById('liveClockDisplay');
        if (el) {
            const now = new Date();
            el.innerText = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' IST';
        }
    }
    update();
    setInterval(update, 1000);
}

// Format numbers into Indian Rupee format (e.g. ₹ 14,20,000)
function formatINR(val) {
    if (val === null || val === undefined) return '₹ 0';
    const num = Math.round(val);
    return '₹ ' + num.toLocaleString('en-IN');
}

function formatLakhs(val) {
    if (!val) return '₹ 0';
    const l = (val / 100000).toFixed(1);
    return `₹ ${l} L`;
}

async function initApp() {
    setupNavigation();
    await checkAuthSession();
    await loadInitialData();
    loadDashboardData();
    lucide.createIcons();
}

// =========================================================================
// AUTHENTICATION LOGIC
// =========================================================================
async function checkAuthSession() {
    try {
        const res = await fetch('/api/auth/me');
        const json = await res.json();
        if (json.success && json.authenticated) {
            currentUser = json.user;
            applyLoggedInUserUI(currentUser);
            document.getElementById('loginOverlay').classList.add('hidden');
        } else {
            document.getElementById('loginOverlay').classList.remove('hidden');
        }
    } catch (e) {
        document.getElementById('loginOverlay').classList.remove('hidden');
    }
}

let currentEmployeeView = 'cards';

function setEmployeeView(view) {
    currentEmployeeView = view;
    const cardsContainer = document.getElementById('employeesCardsGrid');
    const tableContainer = document.getElementById('employeesTableView');
    const cardsBtn = document.getElementById('viewToggleCardsBtn');
    const tableBtn = document.getElementById('viewToggleTableBtn');

    if (view === 'cards') {
        if (cardsContainer) cardsContainer.classList.remove('hidden');
        if (tableContainer) tableContainer.classList.add('hidden');
        if (cardsBtn) cardsBtn.className = 'px-2.5 py-1 rounded-lg text-xs font-bold bg-blue-600 text-white shadow transition flex items-center space-x-1';
        if (tableBtn) tableBtn.className = 'px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-400 hover:text-white transition flex items-center space-x-1';
    } else {
        if (cardsContainer) cardsContainer.classList.add('hidden');
        if (tableContainer) tableContainer.classList.remove('hidden');
        if (tableBtn) tableBtn.className = 'px-2.5 py-1 rounded-lg text-xs font-bold bg-blue-600 text-white shadow transition flex items-center space-x-1';
        if (cardsBtn) cardsBtn.className = 'px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-400 hover:text-white transition flex items-center space-x-1';
    }
}

function setAvatarPreset(url) {
    const input = document.getElementById('empPhotoUrl');
    if (input) input.value = url;
}

function applyLoggedInUserUI(user) {
    document.getElementById('currentUserName').innerText = user.name;
    document.getElementById('welcomeUserName').innerText = user.name.split(' ')[0];
    document.getElementById('currentUserRole').innerText = user.role;
    
    const photoEl = document.getElementById('userHeaderPhoto');
    if (photoEl) {
        if (user.email === 'admin@company.in' || user.name.includes('Priya')) {
            photoEl.src = 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=100&auto=format&fit=crop&q=80';
        } else if (user.email === 'aarav@company.in' || user.name.includes('Aarav')) {
            photoEl.src = 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&auto=format&fit=crop&q=80';
        } else if (user.photo_url) {
            photoEl.src = user.photo_url;
        }
    }
}

function fillLoginForm(email, pass) {
    document.getElementById('loginEmail').value = email;
    document.getElementById('loginPassword').value = pass;
    document.getElementById('loginStatusMsg').innerText = '';
}

async function handleLoginSubmit(e) {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value.trim();
    const statusMsg = document.getElementById('loginStatusMsg');
    const submitBtn = document.getElementById('loginSubmitBtn');

    submitBtn.disabled = true;
    submitBtn.innerText = 'Authenticating...';
    statusMsg.innerText = '';

    try {
        const res = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        const json = await res.json();

        if (json.success) {
            currentUser = json.user;
            applyLoggedInUserUI(currentUser);
            document.getElementById('loginOverlay').classList.add('hidden');
            loadDashboardData();
            loadEmployees();
        } else {
            statusMsg.innerText = json.error || 'Authentication failed.';
        }
    } catch (err) {
        statusMsg.innerText = 'Network error. Please try again.';
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = `<span>Sign In to HR Portal</span><i data-lucide="arrow-right" class="w-4 h-4"></i>`;
        lucide.createIcons();
    }
}

async function handleLogout() {
    try {
        await fetch('/api/auth/logout', { method: 'POST' });
        document.getElementById('loginOverlay').classList.remove('hidden');
        currentUser = null;
    } catch (e) {
        document.getElementById('loginOverlay').classList.remove('hidden');
    }
}

// =========================================================================
// NAVIGATION & TABS
// =========================================================================
function setupNavigation() {
    const navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const tab = item.getAttribute('data-tab');
            switchTab(tab);
        });
    });
}

function switchTab(tabId) {
    currentTab = tabId;
    
    document.querySelectorAll('.nav-item').forEach(item => {
        if (item.getAttribute('data-tab') === tabId) item.classList.add('active');
        else item.classList.remove('active');
    });

    document.querySelectorAll('.tab-content').forEach(section => {
        section.classList.add('hidden');
    });

    const activeSection = document.getElementById(`tab-${tabId}`);
    if (activeSection) activeSection.classList.remove('hidden');

    if (tabId === 'dashboard') loadDashboardData();
    else if (tabId === 'employees') loadEmployees();
    else if (tabId === 'departments') loadDepartments();
    else if (tabId === 'attendance') loadAttendance();
    else if (tabId === 'payroll') loadPayroll();
    else if (tabId === 'settings') loadSettings();

    lucide.createIcons();
}

async function loadInitialData() {
    try {
        const [deptRes, roleRes] = await Promise.all([
            fetch('/api/departments'),
            fetch('/api/roles')
        ]);
        const deptJson = await deptRes.json();
        const roleJson = await roleRes.json();

        if (deptJson.success) departmentsCache = deptJson.data;
        if (roleJson.success) rolesCache = roleJson.data;

        populateFilterDropdowns();
    } catch (e) {
        console.error('Failed to load lookups:', e);
    }
}

function populateFilterDropdowns() {
    const deptSelect = document.getElementById('empFilterDept');
    const formDeptSelect = document.getElementById('empDepartment');
    
    if (deptSelect) {
        deptSelect.innerHTML = '<option value="">All Departments</option>';
        departmentsCache.forEach(d => {
            deptSelect.innerHTML += `<option value="${d.id}">${d.name}</option>`;
        });
    }

    if (formDeptSelect) {
        formDeptSelect.innerHTML = '<option value="">Select Department</option>';
        departmentsCache.forEach(d => {
            formDeptSelect.innerHTML += `<option value="${d.id}">${d.name}</option>`;
        });
        filterRolesByDepartment(departmentsCache[0]?.id);
    }
}

// =========================================================================
// DASHBOARD
// =========================================================================
async function loadDashboardData() {
    try {
        const res = await fetch('/api/dashboard/metrics');
        const json = await res.json();
        if (!json.success) return;

        const { stats, dept_breakdown, risk_breakdown } = json.data;

        // KPI Cards
        document.getElementById('metricTotalHeadcount').innerText = stats.total_employees;
        document.getElementById('metricAvgSalary').innerText = formatLakhs(stats.average_salary);
        document.getElementById('metricAvgRating').innerText = `★ ${stats.avg_rating}`;

        // Render Headcount & Attrition Charts
        renderDashboardCharts(dept_breakdown, risk_breakdown);

        // Load employees preview for quick action table
        const empRes = await fetch('/api/employees?per_page=6');
        const empJson = await empRes.json();
        if (empJson.success) {
            const body = document.getElementById('dashboardQuickStaffBody');
            body.innerHTML = '';
            empJson.data.employees.forEach(emp => {
                const photo = emp.photo_url || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80';
                body.innerHTML += `
                    <tr class="border-b border-slate-100 hover:bg-blue-50/30 transition">
                        <td class="px-4 py-3 font-medium text-slate-900 flex items-center space-x-2.5">
                            <img src="${photo}" alt="${emp.first_name}" class="w-8 h-8 rounded-full avatar-3d object-cover shrink-0">
                            <div>
                                <div class="font-bold text-slate-900 text-xs">${emp.first_name} ${emp.last_name}</div>
                                <div class="text-[10px] text-slate-500">${emp.email}</div>
                            </div>
                        </td>
                        <td class="px-4 py-3 text-slate-700">${emp.role_title}</td>
                        <td class="px-4 py-3 text-slate-500">${emp.department_name}</td>
                        <td class="px-4 py-3 text-slate-600">${emp.location_city || 'Bengaluru'}</td>
                        <td class="px-4 py-3 font-mono font-bold text-emerald-600">${formatINR(emp.salary)}</td>
                        <td class="px-4 py-3 text-right space-x-1">
                            <button onclick="viewSalarySlip(${emp.id})" class="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg text-[11px] font-semibold border border-blue-200 btn-3d transition">
                                Pay Slip
                            </button>
                        </td>
                    </tr>
                `;
            });
        }
        lucide.createIcons();
    } catch (e) {
        console.error('Failed to load dashboard:', e);
    }
}

// =========================================================================
// EMPLOYEES DIRECTORY (3D Cards + Table)
// =========================================================================
async function loadEmployees(page = 1) {
    currentEmpPage = page;
    const search = document.getElementById('empSearchInput')?.value || '';
    const deptId = document.getElementById('empFilterDept')?.value || '';
    const status = document.getElementById('empFilterStatus')?.value || '';

    const url = `/api/employees?page=${page}&per_page=12&search=${encodeURIComponent(search)}&department_id=${deptId}&status=${status}`;

    try {
        const res = await fetch(url);
        const json = await res.json();
        if (!json.success) return;

        const { employees, total_records, total_pages } = json.data;
        document.getElementById('empTotalCount').innerText = `${total_records} Members`;

        const cardsGrid = document.getElementById('employeesCardsGrid');
        const tbody = document.getElementById('employeesTableBody');
        if (cardsGrid) cardsGrid.innerHTML = '';
        if (tbody) tbody.innerHTML = '';

        if (employees.length === 0) {
            if (cardsGrid) cardsGrid.innerHTML = '<div class="col-span-3 p-10 text-center text-slate-500 glass-panel rounded-2xl">No employees found matching criteria.</div>';
            if (tbody) tbody.innerHTML = '<tr><td colspan="6" class="p-8 text-center text-slate-500">No employees found.</td></tr>';
            return;
        }

        employees.forEach(emp => {
            const photo = emp.photo_url || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80';
            const skillsBadges = (emp.skills_list || []).slice(0, 3).map(s => 
                `<span class="px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md text-[10px] border border-slate-200 shadow-2xs">${s}</span>`
            ).join(' ');

            // 1. Render 3D Card
            if (cardsGrid) {
                cardsGrid.innerHTML += `
                    <div class="employee-profile-card-3d relative flex flex-col justify-between overflow-hidden">
                        <div>
                            <div class="flex items-start justify-between">
                                <div class="relative">
                                    <img src="${photo}" alt="${emp.first_name}" class="w-14 h-14 rounded-2xl avatar-3d object-cover">
                                    <span class="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full ${emp.status === 'Active' ? 'bg-emerald-500' : 'bg-amber-500'} border-2 border-white shadow"></span>
                                </div>
                                <div class="text-right">
                                    <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold border badge-3d ${emp.status === 'Active' ? 'badge-active' : 'badge-probation'}">${emp.status}</span>
                                    <div class="text-[10px] text-slate-500 mt-1.5 flex items-center justify-end space-x-1">
                                        <i data-lucide="map-pin" class="w-3 h-3 text-blue-600"></i>
                                        <span>${emp.location_city || 'Bengaluru'}</span>
                                    </div>
                                </div>
                            </div>

                            <div class="mt-3.5">
                                <h3 class="text-base font-extrabold text-slate-900 tracking-tight">${emp.first_name} ${emp.last_name}</h3>
                                <div class="text-xs font-semibold text-blue-600 mt-0.5">${emp.role_title}</div>
                                <div class="text-[11px] text-slate-500 mt-0.5 flex items-center space-x-1">
                                    <i data-lucide="building" class="w-3 h-3 text-slate-400"></i>
                                    <span>${emp.department_name}</span>
                                </div>
                            </div>

                            <!-- CTC Highlight Box -->
                            <div class="mt-3 p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between shadow-2xs">
                                <span class="text-[11px] text-slate-500 font-medium">Annual CTC:</span>
                                <span class="text-sm font-mono font-extrabold text-emerald-600">${formatINR(emp.salary)} <span class="text-[10px] text-slate-400 font-normal">/yr</span></span>
                            </div>

                            <!-- Skills Chips -->
                            <div class="mt-3 flex flex-wrap gap-1.5">
                                ${skillsBadges}
                            </div>
                        </div>

                        <!-- 3D Actions -->
                        <div class="mt-4 pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2">
                            <button onclick="viewSalarySlip(${emp.id})" class="flex-1 py-1.5 rounded-xl text-xs font-bold bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 btn-3d transition flex items-center justify-center space-x-1.5">
                                <i data-lucide="receipt" class="w-3.5 h-3.5"></i>
                                <span>Salary Slip</span>
                            </button>
                            <button onclick="editEmployee(${emp.id})" class="p-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200 btn-3d transition" title="Edit Employee">
                                <i data-lucide="edit-3" class="w-3.5 h-3.5"></i>
                            </button>
                        </div>
                    </div>
                `;
            }

            // 2. Render Table Row (with photo thumbnail)
            if (tbody) {
                tbody.innerHTML += `
                    <tr class="border-b border-slate-100 hover:bg-blue-50/30 transition text-xs">
                        <td class="px-4 py-3">
                            <div class="flex items-center space-x-2.5">
                                <img src="${photo}" alt="${emp.first_name}" class="w-9 h-9 rounded-xl avatar-3d object-cover shrink-0">
                                <div>
                                    <div class="font-bold text-slate-900 text-sm">${emp.first_name} ${emp.last_name}</div>
                                    <div class="text-[11px] text-slate-500">${emp.email} • ${emp.phone || ''}</div>
                                </div>
                            </div>
                        </td>
                        <td class="px-4 py-3">
                            <div class="font-medium text-slate-800">${emp.role_title}</div>
                            <div class="text-[11px] text-slate-500">${emp.department_name}</div>
                        </td>
                        <td class="px-4 py-3 text-slate-600">
                            <div class="flex items-center space-x-1">
                                <i data-lucide="map-pin" class="w-3.5 h-3.5 text-blue-600"></i>
                                <span>${emp.location_city || 'Bengaluru'}</span>
                            </div>
                        </td>
                        <td class="px-4 py-3 font-mono font-bold text-emerald-600 text-sm">
                            ${formatINR(emp.salary)} <span class="text-[10px] text-slate-500 font-normal">/yr</span>
                        </td>
                        <td class="px-4 py-3">
                            <span class="px-2 py-0.5 rounded-full text-[11px] font-semibold border ${emp.status === 'Active' ? 'badge-active' : 'badge-probation'}">${emp.status}</span>
                        </td>
                        <td class="px-4 py-3 text-right space-x-1">
                            <button onclick="viewSalarySlip(${emp.id})" title="View Salary Slip" class="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-lg text-xs font-semibold border border-emerald-200 btn-3d transition">
                                Salary Slip
                            </button>
                            <button onclick="editEmployee(${emp.id})" title="Edit" class="p-1.5 bg-slate-50 hover:bg-slate-100 text-slate-600 rounded-lg border border-slate-200 btn-3d transition">
                                <i data-lucide="edit-3" class="w-3.5 h-3.5"></i>
                            </button>
                        </td>
                    </tr>
                `;
            }
        });

        document.getElementById('empPageInfo').innerText = `Page ${page} of ${total_pages || 1}`;
        document.getElementById('empPrevBtn').disabled = page <= 1;
        document.getElementById('empNextBtn').disabled = page >= total_pages;

        lucide.createIcons();
    } catch (e) {
        console.error('Failed to load employees:', e);
    }
}

function prevEmpPage() {
    if (currentEmpPage > 1) loadEmployees(currentEmpPage - 1);
}

function nextEmpPage() {
    loadEmployees(currentEmpPage + 1);
}

// =========================================================================
// REALISTIC INDIAN SALARY SLIP MODAL
// =========================================================================
async function viewSalarySlip(empId) {
    try {
        const res = await fetch(`/api/payroll/slip/${empId}`);
        const json = await res.json();
        if (!json.success) throw new Error(json.error);

        const s = json.data;
        const c = s.employee;

        let earningsHtml = '';
        s.earnings.forEach(e => {
            earningsHtml += `
                <tr class="border-b border-slate-200">
                    <td class="py-2 text-slate-700">${e.component}</td>
                    <td class="py-2 text-right font-mono font-medium text-slate-900">${formatINR(e.amount)}</td>
                </tr>
            `;
        });

        let deductionsHtml = '';
        s.deductions.forEach(d => {
            deductionsHtml += `
                <tr class="border-b border-slate-200">
                    <td class="py-2 text-slate-700">${d.component}</td>
                    <td class="py-2 text-right font-mono font-medium text-rose-600">${formatINR(d.amount)}</td>
                </tr>
            `;
        });

        document.getElementById('salarySlipContent').innerHTML = `
            <div class="space-y-6 text-xs">
                <!-- Header -->
                <div class="border-b-2 border-slate-900 pb-4 flex justify-between items-start">
                    <div>
                        <h3 class="text-lg font-extrabold text-slate-900 tracking-tight">${s.company_name}</h3>
                        <p class="text-slate-500 text-[11px] max-w-sm mt-0.5">${s.company_address}</p>
                    </div>
                    <div class="text-right">
                        <span class="px-3 py-1 bg-slate-100 rounded-full text-xs font-bold text-slate-800 border border-slate-300">
                            PAYSLIP: ${s.pay_period.toUpperCase()}
                        </span>
                        <div class="text-[10px] text-slate-400 mt-1">Generated: ${s.generated_on}</div>
                    </div>
                </div>

                <!-- Employee Metadata Grid with 3D Photo -->
                <div class="bg-slate-50 p-4 rounded-2xl border border-slate-200 flex flex-col md:flex-row items-center gap-4">
                    <img src="${c.photo_url || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&auto=format&fit=crop&q=80'}" alt="${c.name}" class="w-16 h-16 rounded-2xl border-2 border-slate-300 object-cover shadow-sm shrink-0">
                    <div class="flex-1 grid grid-cols-2 sm:grid-cols-4 gap-3 w-full">
                        <div>
                            <span class="text-slate-400 block text-[10px] uppercase font-bold">Employee Name</span>
                            <span class="font-bold text-slate-900">${c.name}</span>
                        </div>
                        <div>
                            <span class="text-slate-400 block text-[10px] uppercase font-bold">Designation</span>
                            <span class="font-semibold text-slate-800">${c.role}</span>
                        </div>
                        <div>
                            <span class="text-slate-400 block text-[10px] uppercase font-bold">Department</span>
                            <span class="font-semibold text-slate-800">${c.department}</span>
                        </div>
                        <div>
                            <span class="text-slate-400 block text-[10px] uppercase font-bold">Work City</span>
                            <span class="font-semibold text-slate-800">${c.location}</span>
                        </div>
                        <div>
                            <span class="text-slate-400 block text-[10px] uppercase font-bold">PAN Number</span>
                            <span class="font-mono font-semibold text-slate-800">${c.pan}</span>
                        </div>
                        <div>
                            <span class="text-slate-400 block text-[10px] uppercase font-bold">UAN / PF Number</span>
                            <span class="font-mono font-semibold text-slate-800">${c.uan}</span>
                        </div>
                        <div>
                            <span class="text-slate-400 block text-[10px] uppercase font-bold">Bank Account</span>
                            <span class="font-mono font-semibold text-slate-800">${c.bank_account}</span>
                        </div>
                        <div>
                            <span class="text-slate-400 block text-[10px] uppercase font-bold">Paid Days</span>
                            <span class="font-semibold text-emerald-600">${c.paid_days} Days</span>
                        </div>
                    </div>
                </div>

                <!-- Earnings & Deductions Tables -->
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <!-- Earnings -->
                    <div class="border border-slate-200 rounded-2xl p-4">
                        <div class="font-bold text-slate-900 border-b border-slate-200 pb-2 mb-2 flex justify-between">
                            <span>EARNINGS</span>
                            <span>AMOUNT (INR)</span>
                        </div>
                        <table class="w-full text-left">
                            <tbody>${earningsHtml}</tbody>
                        </table>
                        <div class="pt-3 flex justify-between font-bold text-slate-900 border-t border-slate-200 mt-2">
                            <span>Gross Earnings:</span>
                            <span class="font-mono">${formatINR(s.total_earnings)}</span>
                        </div>
                    </div>

                    <!-- Deductions -->
                    <div class="border border-slate-200 rounded-2xl p-4">
                        <div class="font-bold text-slate-900 border-b border-slate-200 pb-2 mb-2 flex justify-between">
                            <span>DEDUCTIONS</span>
                            <span>AMOUNT (INR)</span>
                        </div>
                        <table class="w-full text-left">
                            <tbody>${deductionsHtml}</tbody>
                        </table>
                        <div class="pt-3 flex justify-between font-bold text-rose-600 border-t border-slate-200 mt-2">
                            <span>Total Deductions:</span>
                            <span class="font-mono">${formatINR(s.total_deductions)}</span>
                        </div>
                    </div>
                </div>

                <!-- Net Take-Home Highlight Box -->
                <div class="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 flex flex-col sm:flex-row items-center justify-between gap-2">
                    <div>
                        <span class="text-xs uppercase font-bold text-emerald-800">Net Take-Home Salary</span>
                        <div class="text-[11px] text-slate-600 mt-0.5">Amount in Words: <strong class="text-slate-900">${s.net_pay_in_words}</strong></div>
                    </div>
                    <div class="text-2xl font-extrabold font-mono text-emerald-700">${formatINR(s.net_pay)}</div>
                </div>
            </div>
        `;
        document.getElementById('salarySlipModal').classList.remove('hidden');
        lucide.createIcons();
    } catch (e) {
        alert('Failed to generate salary slip: ' + e.message);
    }
}

function closeSalarySlipModal() {
    document.getElementById('salarySlipModal').classList.add('hidden');
}

// =========================================================================
// APPLY LEAVE MODAL & LOGIC
// =========================================================================
async function openApplyLeaveModal() {
    const select = document.getElementById('leaveApplicantSelect');
    select.innerHTML = '';
    
    // Fetch current employees
    const res = await fetch('/api/employees?per_page=50');
    const json = await res.json();
    if (json.success) {
        json.data.employees.forEach(e => {
            select.innerHTML += `<option value="${e.id}">${e.first_name} ${e.last_name} (${e.role_title})</option>`;
        });
    }

    // Set today date defaults
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('leaveStartDate').value = today;
    document.getElementById('leaveEndDate').value = today;

    document.getElementById('applyLeaveModal').classList.remove('hidden');
    lucide.createIcons();
}

function closeApplyLeaveModal() {
    document.getElementById('applyLeaveModal').classList.add('hidden');
}

async function handleApplyLeaveSubmit(e) {
    e.preventDefault();
    const empId = document.getElementById('leaveApplicantSelect').value;
    const leaveType = document.getElementById('leaveTypeSelect').value;
    const startDate = document.getElementById('leaveStartDate').value;
    const endDate = document.getElementById('leaveEndDate').value;
    const reason = document.getElementById('leaveReason').value.trim();

    try {
        const res = await fetch('/api/leaves/apply', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                employee_id: empId,
                leave_type: leaveType,
                start_date: startDate,
                end_date: endDate,
                days_count: 1,
                reason: reason
            })
        });
        const json = await res.json();
        if (json.success) {
            alert(json.message);
            closeApplyLeaveModal();
            loadAttendance();
        } else {
            alert(`Error: ${json.error}`);
        }
    } catch (err) {
        alert('Request failed: ' + err.message);
    }
}

// Quick Punch In/Out
async function toggleQuickPunch() {
    const btn = document.getElementById('quickPunchBtn');
    const txt = document.getElementById('quickPunchText');
    const punchType = isPunchedIn ? 'Out' : 'In';

    try {
        const res = await fetch('/api/attendance/punch', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ punch_type: punchType })
        });
        const json = await res.json();
        if (json.success) {
            isPunchedIn = !isPunchedIn;
            txt.innerText = isPunchedIn ? 'Punch Out' : 'Punch In';
            btn.classList.toggle('bg-rose-600/20', isPunchedIn);
            btn.classList.toggle('text-rose-300', isPunchedIn);
            alert(json.message);
            loadAttendance();
        }
    } catch (e) {
        alert('Punch error: ' + e.message);
    }
}

// =========================================================================
// ATTENDANCE & PAYROLL TABS
// =========================================================================
async function loadAttendance() {
    try {
        const [attRes, leaveRes] = await Promise.all([
            fetch('/api/attendance'),
            fetch('/api/leaves')
        ]);
        const attJson = await attRes.json();
        const leaveJson = await leaveRes.json();

        if (attJson.success) {
            const tbody = document.getElementById('attendanceTableBody');
            tbody.innerHTML = '';
            attJson.data.records.slice(0, 15).forEach(r => {
                tbody.innerHTML += `
                    <tr class="border-b border-slate-100 hover:bg-slate-50 transition">
                        <td class="px-4 py-2.5 font-medium text-slate-900">${r.first_name} ${r.last_name}</td>
                        <td class="px-4 py-2.5 font-mono text-slate-500">${r.date}</td>
                        <td class="px-4 py-2.5">
                            <span class="px-2 py-0.5 rounded text-[11px] font-semibold ${r.status === 'Present' ? 'badge-active' : 'badge-leave'}">${r.status}</span>
                        </td>
                        <td class="px-4 py-2.5 font-mono text-slate-600">${r.check_in || '-'}</td>
                        <td class="px-4 py-2.5 font-mono text-slate-600">${r.check_out || '-'}</td>
                    </tr>
                `;
            });
        }

        if (leaveJson.success) {
            const lbody = document.getElementById('leavesTableBody');
            lbody.innerHTML = '';
            leaveJson.data.forEach(l => {
                lbody.innerHTML += `
                    <tr class="border-b border-slate-100 hover:bg-slate-50 transition">
                        <td class="px-4 py-2.5 font-medium text-slate-900">${l.first_name} ${l.last_name}</td>
                        <td class="px-4 py-2.5 text-blue-600 font-medium">${l.leave_type}</td>
                        <td class="px-4 py-2.5 font-mono text-slate-600">${l.start_date} to ${l.end_date}</td>
                        <td class="px-4 py-2.5">
                            <span class="px-2 py-0.5 rounded text-[11px] font-semibold ${l.status === 'Approved' ? 'badge-active' : 'badge-probation'}">${l.status}</span>
                        </td>
                        <td class="px-4 py-2.5 text-right text-slate-500">${l.decision_notes || 'Approved'}</td>
                    </tr>
                `;
            });
        }
        lucide.createIcons();
    } catch (e) {
        console.error('Failed to load attendance:', e);
    }
}

async function loadPayroll() {
    try {
        const res = await fetch('/api/payroll');
        const json = await res.json();
        if (!json.success) return;

        const tbody = document.getElementById('payrollTableBody');
        tbody.innerHTML = '';
        json.data.records.forEach(p => {
            tbody.innerHTML += `
                <tr class="border-b border-slate-100 hover:bg-slate-50 text-xs transition">
                    <td class="px-4 py-3 font-bold text-slate-900">${p.first_name} ${p.last_name}</td>
                    <td class="px-4 py-3 text-slate-500">${p.department_name}</td>
                    <td class="px-4 py-3 font-mono font-bold text-slate-800">${formatINR(p.annual_ctc)}</td>
                    <td class="px-4 py-3 font-mono text-slate-600">${formatINR(p.base_salary)}</td>
                    <td class="px-4 py-3 font-mono text-rose-600">-${formatINR(p.deductions)}</td>
                    <td class="px-4 py-3 font-mono font-extrabold text-emerald-600">${formatINR(p.net_salary)}</td>
                    <td class="px-4 py-3 text-right">
                        <button onclick="viewSalarySlip(${p.employee_id})" class="px-3 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg font-semibold border border-blue-200 btn-3d transition">
                            View Payslip
                        </button>
                    </td>
                </tr>
            `;
        });
        lucide.createIcons();
    } catch (e) {
        console.error('Failed to load payroll:', e);
    }
}

async function triggerPayrollRun() {
    const now = new Date();
    if (!confirm(`Run and disburse monthly Indian payroll for ${now.toLocaleString('en-IN', { month: 'long' })} ${now.getFullYear()}?`)) return;

    try {
        const res = await fetch('/api/payroll/run', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ month: now.getMonth() + 1, year: now.getFullYear() })
        });
        const json = await res.json();
        if (json.success) {
            alert(json.message);
            loadPayroll();
        }
    } catch (e) {
        alert('Payroll run error: ' + e.message);
    }
}

// =========================================================================
// DEPARTMENTS
// =========================================================================
async function loadDepartments() {
    try {
        const res = await fetch('/api/departments');
        const json = await res.json();
        if (!json.success) return;

        const grid = document.getElementById('departmentsGrid');
        grid.innerHTML = '';
        json.data.forEach(d => {
            grid.innerHTML += `
                <div class="glass-card rounded-3xl p-5 border border-slate-200 flex flex-col justify-between shadow-xs">
                    <div>
                        <div class="flex items-center justify-between">
                            <span class="text-xs font-bold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">${d.code}</span>
                            <span class="text-xs text-slate-500">${d.location}</span>
                        </div>
                        <h4 class="text-lg font-bold text-slate-900 mt-2">${d.name}</h4>
                        <p class="text-xs text-slate-500 mt-1 line-clamp-2">${d.description || ''}</p>
                    </div>
                    <div class="mt-4 pt-4 border-t border-slate-100 space-y-2 text-xs">
                        <div class="flex justify-between text-slate-500">
                            <span>Headcount:</span>
                            <strong class="text-slate-800">${d.employee_count} Members</strong>
                        </div>
                        <div class="flex justify-between text-slate-500">
                            <span>Allocated Budget:</span>
                            <strong class="text-slate-800 font-mono">${formatINR(d.budget)}</strong>
                        </div>
                        <div class="flex justify-between text-slate-500">
                            <span>Annual CTC Burn:</span>
                            <strong class="text-emerald-600 font-mono">${formatINR(d.current_payroll_spend)}</strong>
                        </div>
                    </div>
                </div>
            `;
        });
        lucide.createIcons();
    } catch (e) {
        console.error('Failed to load departments:', e);
    }
}

// =========================================================================
// EMPLOYEE ADD / EDIT MODAL
// =========================================================================
function openEmployeeModal(editId = null) {
    document.getElementById('employeeModalTitle').innerText = editId ? 'Update Employee Record' : 'Onboard New Employee';
    document.getElementById('empEditId').value = editId || '';
    
    if (!editId) {
        document.getElementById('empFirstName').value = '';
        document.getElementById('empLastName').value = '';
        document.getElementById('empEmail').value = '';
        document.getElementById('empPhone').value = '';
        document.getElementById('empSalary').value = '';
        document.getElementById('empSkills').value = '';
        document.getElementById('empPan').value = '';
        document.getElementById('empUan').value = '';
        if (document.getElementById('empPhotoUrl')) document.getElementById('empPhotoUrl').value = '';
        document.getElementById('empDepartment').value = departmentsCache[0]?.id || '';
        filterRolesByDepartment(departmentsCache[0]?.id);
    }

    document.getElementById('employeeModal').classList.remove('hidden');
    lucide.createIcons();
}

function closeEmployeeModal() {
    document.getElementById('employeeModal').classList.add('hidden');
}

function filterRolesByDepartment(deptId, selectedRoleId = null) {
    const roleSelect = document.getElementById('empRole');
    if (!roleSelect) return;
    roleSelect.innerHTML = '';
    
    const filtered = rolesCache.filter(r => r.department_id == deptId);
    filtered.forEach(r => {
        const isSel = selectedRoleId && r.id == selectedRoleId ? 'selected' : '';
        roleSelect.innerHTML += `<option value="${r.id}" ${isSel}>${r.title} (${formatLakhs(r.min_salary)} - ${formatLakhs(r.max_salary)})</option>`;
    });
}

document.getElementById('empDepartment')?.addEventListener('change', (e) => {
    filterRolesByDepartment(e.target.value);
});

async function editEmployee(empId) {
    try {
        const res = await fetch(`/api/employees/${empId}`);
        const json = await res.json();
        if (!json.success) return;

        const emp = json.data;
        openEmployeeModal(emp.id);

        document.getElementById('empFirstName').value = emp.first_name;
        document.getElementById('empLastName').value = emp.last_name;
        document.getElementById('empEmail').value = emp.email;
        document.getElementById('empPhone').value = emp.phone || '';
        document.getElementById('empSalary').value = emp.salary;
        document.getElementById('empLocationCity').value = emp.location_city || 'Bengaluru';
        document.getElementById('empPan').value = emp.pan_number || '';
        document.getElementById('empUan').value = emp.uan_number || '';
        if (document.getElementById('empPhotoUrl')) document.getElementById('empPhotoUrl').value = emp.photo_url || '';
        document.getElementById('empSkills').value = (emp.skills_list || []).join(', ');
        document.getElementById('empDepartment').value = emp.department_id;
        
        filterRolesByDepartment(emp.department_id, emp.role_id);
    } catch (e) {
        alert('Failed to load details: ' + e.message);
    }
}

async function saveEmployeeForm(e) {
    e.preventDefault();
    const editId = document.getElementById('empEditId').value;
    const isEdit = Boolean(editId);

    const data = {
        first_name: document.getElementById('empFirstName').value.trim(),
        last_name: document.getElementById('empLastName').value.trim(),
        email: document.getElementById('empEmail').value.trim(),
        phone: document.getElementById('empPhone').value.trim(),
        department_id: parseInt(document.getElementById('empDepartment').value),
        role_id: parseInt(document.getElementById('empRole').value),
        salary: parseFloat(document.getElementById('empSalary').value),
        location_city: document.getElementById('empLocationCity').value,
        pan_number: document.getElementById('empPan').value.trim().toUpperCase(),
        uan_number: document.getElementById('empUan').value.trim(),
        photo_url: (document.getElementById('empPhotoUrl')?.value || '').trim() || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=250&auto=format&fit=crop&q=80',
        skills: document.getElementById('empSkills').value.split(',').map(s => s.trim()).filter(Boolean)
    };

    try {
        const url = isEdit ? `/api/employees/${editId}` : '/api/employees';
        const method = isEdit ? 'PUT' : 'POST';

        const res = await fetch(url, {
            method: method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        const json = await res.json();

        if (json.success) {
            alert(json.message);
            closeEmployeeModal();
            loadEmployees(currentEmpPage);
            loadDashboardData();
            loadAIEmployeeDropdowns();
        } else {
            alert(`Error: ${json.error}`);
        }
    } catch (e) {
        alert(`Request failed: ${e.message}`);
    }
}

// =========================================================================
// SETTINGS
// =========================================================================
async function loadSettings() {
    try {
        const res = await fetch('/api/settings');
        const json = await res.json();
        if (!json.success) return;

        const s = json.data;
        document.getElementById('settingsGeminiStatus').innerHTML = s.gemini_configured ?
            '<span class="text-emerald-400 font-semibold"><i data-lucide="check-circle" class="w-4 h-4 inline mr-1"></i> Active (Connected to Google Gemini)</span>' :
            '<span class="text-amber-400 font-semibold"><i data-lucide="info" class="w-4 h-4 inline mr-1"></i> Running Offline Heuristic NLP Engine</span>';
        lucide.createIcons();
    } catch (e) {
        console.error('Failed to load settings:', e);
    }
}

async function saveGeminiKey() {
    const key = document.getElementById('settingsGeminiKeyInput').value.trim();
    try {
        const res = await fetch('/api/settings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ gemini_api_key: key })
        });
        const json = await res.json();
        if (json.success) {
            alert(json.message);
            loadSettings();
        }
    } catch (e) {
        alert(`Failed: ${e.message}`);
    }
}
