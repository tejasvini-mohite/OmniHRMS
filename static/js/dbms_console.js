// DBMS Interactive Console & Database Administration Frontend

document.addEventListener('DOMContentLoaded', () => {
    initDBMSConsole();
});

function initDBMSConsole() {
    loadDatabaseOverview();
    loadBackupsList();
    loadAuditLogs();
}

async function loadDatabaseOverview() {
    try {
        const res = await fetch('/api/dbms/overview');
        const json = await res.json();
        if (!json.success) return;

        const data = json.data;
        document.getElementById('dbmsDbName').innerText = data.database_name;
        document.getElementById('dbmsDbSize').innerText = `${data.database_size_kb} KB`;
        document.getElementById('dbmsTableCount').innerText = data.total_tables;
        document.getElementById('dbmsTotalRecords').innerText = data.total_records.toLocaleString();

        // Render Table List in Schema Browser Sidebar
        const listEl = document.getElementById('dbmsTableList');
        listEl.innerHTML = '';
        data.table_stats.forEach(t => {
            listEl.innerHTML += `
                <button onclick="inspectTableSchema('${t.table_name}')" class="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-800 transition flex items-center justify-between text-xs text-slate-300 group">
                    <span class="font-mono flex items-center">
                        <i data-lucide="table" class="w-3.5 h-3.5 text-indigo-400 mr-2"></i>
                        ${t.table_name}
                    </span>
                    <span class="text-[10px] bg-slate-800 group-hover:bg-slate-700 px-2 py-0.5 rounded text-slate-400">${t.record_count}</span>
                </button>
            `;
        });
        lucide.createIcons();
    } catch (e) {
        console.error('Failed to load DB overview:', e);
    }
}

async function inspectTableSchema(tableName) {
    const container = document.getElementById('dbmsSchemaDetailsContainer');
    container.innerHTML = `<div class="p-8 text-center text-slate-400"><i data-lucide="loader" class="w-5 h-5 animate-spin mx-auto mb-2 text-indigo-400"></i> Loading schema for ${tableName}...</div>`;
    lucide.createIcons();

    try {
        const res = await fetch(`/api/dbms/table/${tableName}`);
        const json = await res.json();
        if (!json.success) throw new Error(json.error);

        const data = json.data;

        // Render Columns Table
        let colsHtml = '';
        data.columns.forEach(c => {
            colsHtml += `
                <tr class="border-b border-slate-800 hover:bg-slate-800/40 text-xs">
                    <td class="px-3 py-2 font-mono text-indigo-300">${c.name}</td>
                    <td class="px-3 py-2 font-mono text-slate-400">${c.type}</td>
                    <td class="px-3 py-2">${c.notnull ? '<span class="text-rose-400">YES</span>' : '<span class="text-slate-500">NO</span>'}</td>
                    <td class="px-3 py-2 font-mono text-slate-500">${c.dflt_value !== null ? c.dflt_value : '-'}</td>
                    <td class="px-3 py-2">${c.pk ? '<span class="text-amber-400 font-bold">PRIMARY KEY</span>' : '-'}</td>
                </tr>
            `;
        });

        // Render Sample Data
        let sampleHeadHtml = '<tr>';
        let sampleBodyHtml = '';
        if (data.sample_rows && data.sample_rows.length > 0) {
            const sampleCols = Object.keys(data.sample_rows[0]);
            sampleCols.forEach(col => {
                sampleHeadHtml += `<th class="px-3 py-2 text-left text-[11px] font-semibold text-slate-400 uppercase tracking-wider">${col}</th>`;
            });
            sampleHeadHtml += '</tr>';

            data.sample_rows.forEach(r => {
                sampleBodyHtml += '<tr class="border-b border-slate-800/50 text-xs font-mono text-slate-300">';
                sampleCols.forEach(col => {
                    let v = r[col];
                    if (v === null || v === undefined) v = '<span class="text-slate-600">NULL</span>';
                    else if (typeof v === 'string' && v.length > 30) v = v.substring(0, 30) + '...';
                    sampleBodyHtml += `<td class="px-3 py-1.5">${v}</td>`;
                });
                sampleBodyHtml += '</tr>';
            });
        }

        container.innerHTML = `
            <div class="space-y-4">
                <div class="flex items-center justify-between pb-2 border-b border-slate-800">
                    <h4 class="font-mono text-sm font-bold text-white flex items-center">
                        <i data-lucide="database" class="w-4 h-4 text-indigo-400 mr-2"></i>
                        Table: <span class="text-indigo-300 ml-1">${tableName}</span>
                    </h4>
                    <button onclick="setSqlEditorQuery('SELECT * FROM ${tableName} LIMIT 25;')" class="text-xs px-2.5 py-1 bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 rounded border border-indigo-500/30 transition">
                        Query in Terminal
                    </button>
                </div>

                <!-- Columns Spec -->
                <div>
                    <h5 class="text-xs uppercase font-semibold text-slate-400 mb-2">Column Specifications</h5>
                    <div class="overflow-x-auto rounded-lg border border-slate-800">
                        <table class="w-full text-left">
                            <thead class="bg-slate-900 text-slate-400 text-xs uppercase">
                                <tr>
                                    <th class="px-3 py-2">Column</th>
                                    <th class="px-3 py-2">Type</th>
                                    <th class="px-3 py-2">Not Null</th>
                                    <th class="px-3 py-2">Default</th>
                                    <th class="px-3 py-2">Key</th>
                                </tr>
                            </thead>
                            <tbody>${colsHtml}</tbody>
                        </table>
                    </div>
                </div>

                <!-- Sample Data -->
                <div>
                    <h5 class="text-xs uppercase font-semibold text-slate-400 mb-2">Sample Preview (Top 5 Rows)</h5>
                    <div class="overflow-x-auto rounded-lg border border-slate-800">
                        <table class="w-full text-left">
                            <thead class="bg-slate-900">${sampleHeadHtml}</thead>
                            <tbody>${sampleBodyHtml || '<tr><td class="p-3 text-xs text-slate-500">No records found.</td></tr>'}</tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;
        lucide.createIcons();
    } catch (e) {
        container.innerHTML = `<div class="p-4 text-rose-400 text-sm">Error: ${e.message}</div>`;
    }
}

function setSqlEditorQuery(query) {
    const editor = document.getElementById('sqlEditorInput');
    if (editor) {
        editor.value = query;
        executeConsoleSQL();
    }
}

async function executeConsoleSQL() {
    const editor = document.getElementById('sqlEditorInput');
    const sql = editor.value.trim();
    if (!sql) return;

    const btn = document.getElementById('runSqlBtn');
    const statusEl = document.getElementById('sqlExecStatus');
    const outputContainer = document.getElementById('sqlOutputContainer');

    btn.disabled = true;
    btn.innerHTML = `<i data-lucide="loader" class="w-4 h-4 animate-spin inline mr-1"></i> Running...`;
    statusEl.innerHTML = `<span class="text-indigo-400">Executing SQL query...</span>`;
    lucide.createIcons();

    try {
        const res = await fetch('/api/dbms/execute', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sql })
        });
        const data = await res.json();

        if (data.success) {
            outputContainer.classList.remove('hidden');
            statusEl.innerHTML = `<span class="text-emerald-400"><i data-lucide="check" class="w-3.5 h-3.5 inline mr-1"></i> Success in ${data.execution_time_ms} ms (${data.row_count} rows affected/returned)</span>`;

            if (data.is_select) {
                renderConsoleResultTable(data.columns, data.rows);
            } else {
                document.getElementById('consoleResultsHead').innerHTML = '';
                document.getElementById('consoleResultsBody').innerHTML = `
                    <tr><td class="p-4 text-center text-sm text-emerald-400 font-mono">Statement executed successfully. Affected rows: ${data.row_count}</td></tr>
                `;
            }

            // Refresh DB overview in case of write queries
            if (!data.is_select) {
                loadDatabaseOverview();
                loadAuditLogs();
            }
        } else {
            statusEl.innerHTML = `<span class="text-rose-400">Execution Error: ${data.error}</span>`;
        }
    } catch (e) {
        statusEl.innerHTML = `<span class="text-rose-400">Request Error: ${e.message}</span>`;
    } finally {
        btn.disabled = false;
        btn.innerHTML = `<i data-lucide="play" class="w-4 h-4 inline mr-1"></i> Run SQL`;
        lucide.createIcons();
    }
}

function renderConsoleResultTable(columns, rows) {
    const head = document.getElementById('consoleResultsHead');
    const body = document.getElementById('consoleResultsBody');
    head.innerHTML = '';
    body.innerHTML = '';

    if (!columns || columns.length === 0) return;

    let headHtml = '<tr>';
    columns.forEach(col => {
        headHtml += `<th class="px-3 py-2 text-left text-xs font-mono text-slate-300 uppercase">${col}</th>`;
    });
    headHtml += '</tr>';
    head.innerHTML = headHtml;

    rows.slice(0, 100).forEach(r => {
        let rowHtml = '<tr class="border-t border-slate-800 hover:bg-slate-800/40 text-xs font-mono text-slate-300">';
        columns.forEach(col => {
            let v = r[col];
            if (v === null || v === undefined) v = '<span class="text-slate-600">NULL</span>';
            rowHtml += `<td class="px-3 py-2">${v}</td>`;
        });
        rowHtml += '</tr>';
        body.innerHTML += rowHtml;
    });
}

// =========================================================================
// BACKUP & RESTORE
// =========================================================================
async function createDatabaseBackup() {
    try {
        const res = await fetch('/api/dbms/backup', { method: 'POST' });
        const json = await res.json();
        if (json.success) {
            alert(`Database backup created: ${json.data.backup_name} (${json.data.file_size_kb} KB)`);
            loadBackupsList();
            loadAuditLogs();
        } else {
            alert(`Backup failed: ${json.error}`);
        }
    } catch (e) {
        alert(`Backup error: ${e.message}`);
    }
}

async function loadBackupsList() {
    try {
        const res = await fetch('/api/dbms/backups');
        const json = await res.json();
        if (!json.success) return;

        const container = document.getElementById('dbmsBackupsList');
        if (!container) return;
        container.innerHTML = '';

        if (json.data.length === 0) {
            container.innerHTML = '<div class="text-xs text-slate-500">No backup snapshots yet.</div>';
            return;
        }

        json.data.forEach(b => {
            container.innerHTML += `
                <div class="flex items-center justify-between p-2.5 bg-slate-900/60 rounded-lg border border-slate-800 text-xs">
                    <div>
                        <span class="font-mono text-slate-200 block">${b.filename}</span>
                        <span class="text-[10px] text-slate-500">${b.created_at} • ${b.size_kb} KB</span>
                    </div>
                    <button onclick="restoreBackup('${b.filename}')" class="px-2.5 py-1 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 rounded border border-amber-500/30 text-xs transition">
                        Restore
                    </button>
                </div>
            `;
        });
    } catch (e) {
        console.error('Failed to list backups:', e);
    }
}

async function restoreBackup(filename) {
    if (!confirm(`Are you sure you want to restore database from backup "${filename}"? A safety backup will be taken before restoring.`)) {
        return;
    }

    try {
        const res = await fetch('/api/dbms/restore', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ backup_name: filename })
        });
        const json = await res.json();
        if (json.success) {
            alert(json.message);
            loadDatabaseOverview();
            loadAuditLogs();
            loadDashboardData();
        } else {
            alert(`Restore error: ${json.error}`);
        }
    } catch (e) {
        alert(`Restore failed: ${e.message}`);
    }
}

// =========================================================================
// AUDIT LOGS
// =========================================================================
async function loadAuditLogs() {
    try {
        const res = await fetch('/api/dbms/audit-logs?limit=50');
        const json = await res.json();
        if (!json.success) return;

        const body = document.getElementById('dbmsAuditLogsBody');
        if (!body) return;
        body.innerHTML = '';

        json.data.forEach(log => {
            body.innerHTML += `
                <tr class="border-b border-slate-800 text-xs hover:bg-slate-800/30">
                    <td class="px-3 py-2 text-slate-500 font-mono">${log.timestamp}</td>
                    <td class="px-3 py-2 font-semibold ${log.action === 'DELETE' ? 'text-rose-400' : log.action === 'INSERT' ? 'text-emerald-400' : 'text-indigo-300'}">${log.action}</td>
                    <td class="px-3 py-2 font-mono text-slate-400">${log.table_name || '-'}</td>
                    <td class="px-3 py-2 text-slate-300">${log.details || '-'}</td>
                    <td class="px-3 py-2 text-slate-400">${log.user_identity}</td>
                </tr>
            `;
        });
    } catch (e) {
        console.error('Failed to load audit logs:', e);
    }
}

async function resetAndReseedDatabase() {
    if (!confirm("WARNING: This will reset all current database records and re-seed the system with realistic default data. Continue?")) {
        return;
    }

    try {
        const res = await fetch('/api/dbms/reset-seed', { method: 'POST' });
        const json = await res.json();
        if (json.success) {
            alert(json.message);
            location.reload();
        } else {
            alert(`Reset error: ${json.error}`);
        }
    } catch (e) {
        alert(`Failed: ${e.message}`);
    }
}
