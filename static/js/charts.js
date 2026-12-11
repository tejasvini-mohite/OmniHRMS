// Chart.js Visualization Helpers & Dashboard Renderers (Soft Light Theme)
let deptHeadcountChart = null;
let attritionRiskChart = null;
let aiQueryChart = null;

// Default Chart.js theme options for soft corporate light mode
Chart.defaults.color = '#64748b';
Chart.defaults.font.family = "'Plus Jakarta Sans', system-ui, sans-serif";

const ChartColors = [
    '#3b82f6', '#8b5cf6', '#ec4899', '#06b6d4',
    '#10b981', '#f59e0b', '#6366f1', '#14b8a6'
];

function renderDashboardCharts(deptData, riskData) {
    // 1. Department Headcount & Payroll Bar Chart
    const deptCtx = document.getElementById('deptHeadcountChart');
    if (deptCtx && deptData) {
        if (deptHeadcountChart) deptHeadcountChart.destroy();
        
        const labels = deptData.map(d => d.name);
        const headcounts = deptData.map(d => d.headcount);
        const payrolls = deptData.map(d => Math.round(d.total_payroll / 100000)); // in ₹ Lakhs

        deptHeadcountChart = new Chart(deptCtx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [
                    {
                        label: 'Headcount',
                        data: headcounts,
                        backgroundColor: 'rgba(59, 130, 246, 0.85)',
                        borderRadius: 6,
                        yAxisID: 'y'
                    },
                    {
                        label: 'Total Payroll (₹ Lakhs)',
                        data: payrolls,
                        backgroundColor: 'rgba(139, 92, 246, 0.85)',
                        borderRadius: 6,
                        yAxisID: 'y1'
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { position: 'top', labels: { boxWidth: 12, font: { weight: '600' } } },
                    tooltip: {
                        backgroundColor: '#ffffff',
                        titleColor: '#0f172a',
                        bodyColor: '#334155',
                        borderColor: '#e2e8f0',
                        borderWidth: 1,
                        padding: 10,
                        boxShadow: '0 4px 12px rgba(0,0,0,0.08)'
                    }
                },
                scales: {
                    x: { grid: { color: 'rgba(0, 0, 0, 0.04)' } },
                    y: {
                        type: 'linear',
                        display: true,
                        position: 'left',
                        grid: { color: 'rgba(0, 0, 0, 0.04)' },
                        title: { display: true, text: 'Headcount' }
                    },
                    y1: {
                        type: 'linear',
                        display: true,
                        position: 'right',
                        grid: { drawOnChartArea: false },
                        title: { display: true, text: 'Payroll (₹ Lakhs)' }
                    }
                }
            }
        });
    }

    // 2. Attrition Risk Doughnut Chart
    const riskCtx = document.getElementById('attritionRiskChart');
    if (riskCtx && riskData) {
        if (attritionRiskChart) attritionRiskChart.destroy();

        attritionRiskChart = new Chart(riskCtx, {
            type: 'doughnut',
            data: {
                labels: ['Low Risk (<25%)', 'Medium Risk (25-50%)', 'High Risk (50-70%)', 'Critical (>70%)'],
                datasets: [{
                    data: [
                        riskData.low_risk || 0,
                        riskData.medium_risk || 0,
                        riskData.high_risk || 0,
                        riskData.critical_risk || 0
                    ],
                    backgroundColor: ['#10b981', '#3b82f6', '#f59e0b', '#ef4444'],
                    borderWidth: 3,
                    borderColor: '#ffffff'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { position: 'bottom', labels: { boxWidth: 12, padding: 15, font: { weight: '600' } } },
                    tooltip: {
                        backgroundColor: '#ffffff',
                        titleColor: '#0f172a',
                        bodyColor: '#334155',
                        borderColor: '#e2e8f0',
                        borderWidth: 1,
                        padding: 8
                    }
                },
                cutout: '70%'
            }
        });
    }
}

// Dynamic AI Query Chart Renderer
function renderAIQueryChart(canvasId, chartType, columns, rows, title) {
    const ctx = document.getElementById(canvasId);
    if (!ctx) return;

    if (aiQueryChart) {
        aiQueryChart.destroy();
        aiQueryChart = null;
    }

    if (chartType === 'table' || !rows || rows.length === 0) {
        ctx.style.display = 'none';
        return;
    }
    ctx.style.display = 'block';

    const labelCol = columns[0];
    const valCol = columns.length > 1 ? columns[1] : columns[0];

    const labels = rows.map(r => String(r[labelCol] || ''));
    const values = rows.map(r => parseFloat(r[valCol]) || 0);

    const type = ['bar', 'line', 'pie', 'doughnut'].includes(chartType) ? chartType : 'bar';

    aiQueryChart = new Chart(ctx, {
        type: type,
        data: {
            labels: labels,
            datasets: [{
                label: valCol.replace(/_/g, ' '),
                data: values,
                backgroundColor: type === 'line' ? 'rgba(59, 130, 246, 0.2)' : ChartColors.slice(0, rows.length),
                borderColor: type === 'line' ? '#3b82f6' : '#ffffff',
                borderWidth: type === 'line' ? 2 : 1.5,
                borderRadius: type === 'bar' ? 6 : 0,
                fill: type === 'line'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                title: { display: Boolean(title), text: title, color: '#0f172a', font: { size: 14, weight: '700' } },
                legend: { display: ['pie', 'doughnut'].includes(type) },
                tooltip: {
                    backgroundColor: '#ffffff',
                    titleColor: '#0f172a',
                    bodyColor: '#334155',
                    borderColor: '#e2e8f0',
                    borderWidth: 1,
                    padding: 8
                }
            },
            scales: ['pie', 'doughnut'].includes(type) ? {} : {
                x: { grid: { color: 'rgba(0, 0, 0, 0.04)' } },
                y: { grid: { color: 'rgba(0, 0, 0, 0.04)' } }
            }
        }
    });
}
