# OmniWork — Employee Management System (EMS) & Relational DBMS with Advanced AI

An enterprise-grade, fully functional **Employee Management System** and relational **Database Management System (DBMS)** with a built-in **Advanced AI Suite**.

Built with a modular Python backend (Flask + SQLite), a modern glassmorphic dashboard (HTML5, Tailwind CSS, Lucide Icons, Chart.js), and a dual-mode AI engine (Built-in Heuristic NLP + Google Gemini API plug-and-play).

---

## 🚀 Key Features

### 1. Relational Database Management System (DBMS)
- **Engine**: SQLite 3 with Foreign Keys (`PRAGMA foreign_keys = ON;`), relational integrity, and indexed query optimizations.
- **Interactive SQL Scratchpad**: Execute raw SQL queries directly in the UI with execution time measurement, query plan analysis, and error tracing.
- **Live Schema Explorer**: Inspect all 8 database tables, columns, primary keys, nullability, default values, and sample data.
- **Snapshot Backups & 1-Click Restore**: Create timestamped lock-safe `.sqlite.bak` snapshots and restore instantly from previous points in time.
- **Automated Relational Audit Trail**: Comprehensive logging of `INSERT`, `UPDATE`, `DELETE`, and administrative SQL events with user attribution.
- **1-Click Database Reset & Re-Seed**: Revert or populate the system with realistic corporate demo records anytime.

### 2. Comprehensive Employee Operations
- **Interactive Staff Directory**: Real-time multi-field search (by name, email, role, skills), department filter, employment status filter, and pagination.
- **360° Profile Inspector**: Detailed employee modal displaying contact info, compensation, skills badges, performance history, recent attendance logs, and payroll records.
- **Onboarding & Modification**: Seamless CRUD workflow with input validation and automated audit logging.
- **Departments & Roles**: Budget vs. actual payroll expenditure tracking, headcount metrics, and organizational hierarchy.
- **Attendance & Leaves**: Daily check-in/out tracking, overtime calculation, remote work monitoring, and a leave approval workflow (Approve/Reject).
- **Payroll Automation**: Monthly salary calculation, bonus/deduction allocations, and 1-click execution of monthly payroll runs.

### 3. Advanced AI Intelligence Suite (Dual-Engine)
The system operates **100% out of the box** using a built-in neural/heuristic NLP engine, and seamlessly unlocks Google Gemini generative capabilities when an API key is provided in Settings:

1. **Natural Language to SQL (Text-to-SQL) & Analytics**:
   - Query your relational database in plain English (e.g. *"Show average salary by department"*, *"Who are the top 5 highest paid engineers?"*, *"Employees with high flight risk"*, *"Who logged the most overtime?"*).
   - Automatically translates prompts to safe SQL, executes the query, generates natural language interpretations, and dynamically selects the best chart type (Bar, Doughnut, Table).
2. **Predictive Attrition & Flight Risk Analyzer**:
   - Evaluates multi-factor risk signals: salary percentile vs. peer benchmark, tenure stagnation, overtime fatigue, and performance score.
   - Computes numerical flight risk scores (0–100%), severity tiers (Low, Moderate, High, Critical), and provides actionable HR retention roadmaps.
3. **Smart Performance Appraisal & 360 Review Generator**:
   - Gathers employee KPIs, project accomplishments, attendance rates, and tenure into an executive appraisal summary with developmental feedback.
4. **Skill Gap & Career Path Advisor**:
   - Analyzes employee competencies against target promotional roles, calculates alignment percentages, and crafts a 6-month upskilling roadmap.
5. **Resume & Bio Smart Parser with 1-Click Onboarding**:
   - Paste an applicant's resume or bio to automatically extract name, contact details, detected skills, suggested department, and estimated salary band—then onboard them into the database with a single click.

---

## 📁 Project Directory Structure

```
employee-management-system/
├── app.py                      # Flask Application Server & REST API
├── config.py                   # App configuration & Gemini settings
├── requirements.txt            # Dependencies (Flask, pandas, python-dotenv)
├── run.bat                     # Windows 1-click launcher
├── test_system.py              # Automated unit and integration test suite
├── database/
│   ├── __init__.py
│   ├── ems.db                  # Relational SQLite database
│   ├── schema.sql              # Relational schema (8 tables, constraints, indexes)
│   ├── db_manager.py           # Connection management, SQL runner, backup/restore, audit logs
│   └── seed_data.py            # 48+ realistic employees, 7 departments, 24 roles, attendance, payroll
├── services/
│   ├── __init__.py
│   ├── ai_service.py           # Text-to-SQL, Attrition Predictor, Review Generator, Skill Gap, Resume Parser
│   ├── employee_service.py     # Employee CRUD, search, pagination, and dashboard metrics
│   ├── department_service.py   # Department analytics and organizational tree
│   └── payroll_service.py      # Attendance, leave workflows, and payroll cycles
├── static/
│   ├── css/
│   │   └── style.css           # Glassmorphism, animations, badges, print styles
│   └── js/
│       ├── app.js              # State management, navigation, CRUD modals
│       ├── ai_hub.js           # AI playground & interactive tools
│       ├── dbms_console.js     # SQL scratchpad, schema tree, backups, audit logs
│       └── charts.js           # Chart.js visualizations
└── templates/
    └── index.html              # Modern responsive SPA dashboard
```

---

## ⚡ Quick Start Instructions

### Option 1: One-Click Launcher (Windows)
Double-click `run.bat` in the project directory.

### Option 2: Command Line
1. Open PowerShell or Command Prompt in the project folder:
   ```powershell
   cd C:\Users\tejas\.gemini\antigravity\scratch\employee-management-system
   ```
2. Run the application:
   ```powershell
   python app.py
   ```
3. Open your browser and navigate to:
   ```
   http://127.0.0.1:5000
   ```

---

## 🧪 Running Automated Tests

Run the complete 12-test automated suite to verify database integrity, API routes, and AI modules:
```powershell
python test_system.py
```

---

## 🔑 Google Gemini API Configuration (Optional)

The built-in engine provides instant offline NLP and heuristics. To connect Google Gemini for enhanced multi-turn reasoning:
1. Open the **Settings** tab in the web dashboard.
2. Paste your Google Gemini API key into the input field.
3. Click **Save API Key**. The system immediately connects and verifies the status!
