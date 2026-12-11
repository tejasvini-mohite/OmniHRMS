-- ==========================================================
-- OmniHR India - Relational Database Schema
-- SQLite 3 Compatible with Foreign Keys Enabled
-- ==========================================================

PRAGMA foreign_keys = ON;

-- 1. Users / Authentication Table
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT CHECK(role IN ('HR Admin', 'Manager', 'Employee')) DEFAULT 'HR Admin',
    department_id INTEGER,
    avatar TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Departments Table
CREATE TABLE IF NOT EXISTS departments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    code TEXT NOT NULL UNIQUE,
    budget REAL NOT NULL DEFAULT 0.0, -- In INR (₹)
    location TEXT NOT NULL,           -- e.g. Bengaluru, Mumbai, Pune, Delhi NCR, Hyderabad
    manager_id INTEGER,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Roles Table
CREATE TABLE IF NOT EXISTS roles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    department_id INTEGER NOT NULL,
    min_salary REAL NOT NULL, -- Annual INR (₹)
    max_salary REAL NOT NULL,
    job_level TEXT CHECK(job_level IN ('Junior', 'Mid', 'Senior', 'Lead', 'Executive')) DEFAULT 'Mid',
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE CASCADE
);

-- 4. Employees Table
CREATE TABLE IF NOT EXISTS employees (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    phone TEXT,
    hire_date DATE NOT NULL,
    department_id INTEGER NOT NULL,
    role_id INTEGER NOT NULL,
    salary REAL NOT NULL, -- Annual CTC in INR (₹)
    manager_id INTEGER,
    status TEXT CHECK(status IN ('Active', 'On Leave', 'Probation', 'Terminated')) DEFAULT 'Active',
    location_city TEXT DEFAULT 'Bengaluru',
    pan_number TEXT,
    uan_number TEXT,
    photo_url TEXT,
    skills TEXT, -- JSON array e.g. ["Python", "React"]
    bio TEXT,
    performance_rating REAL DEFAULT 4.0, -- 1.0 to 5.0
    attrition_risk REAL DEFAULT 12.0,    -- 0.0 to 100.0%
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (department_id) REFERENCES departments(id),
    FOREIGN KEY (role_id) REFERENCES roles(id),
    FOREIGN KEY (manager_id) REFERENCES employees(id) ON DELETE SET NULL
);

-- 5. Leave Balances Table
CREATE TABLE IF NOT EXISTS leave_balances (
    employee_id INTEGER PRIMARY KEY,
    casual_leave_total INTEGER DEFAULT 12,
    casual_leave_used INTEGER DEFAULT 0,
    sick_leave_total INTEGER DEFAULT 10,
    sick_leave_used INTEGER DEFAULT 0,
    earned_leave_total INTEGER DEFAULT 15,
    earned_leave_used INTEGER DEFAULT 0,
    FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
);

-- 6. Attendance Records
CREATE TABLE IF NOT EXISTS attendance_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_id INTEGER NOT NULL,
    date DATE NOT NULL,
    status TEXT CHECK(status IN ('Present', 'Remote', 'Absent', 'On Leave')) DEFAULT 'Present',
    check_in TIME,
    check_out TIME,
    overtime_hours REAL DEFAULT 0.0,
    notes TEXT,
    FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
    UNIQUE(employee_id, date)
);

-- 7. Performance Reviews
CREATE TABLE IF NOT EXISTS performance_reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_id INTEGER NOT NULL,
    reviewer_id INTEGER,
    review_period TEXT NOT NULL, -- e.g. "Q1 2026", "Annual 2025"
    rating REAL NOT NULL CHECK(rating >= 1.0 AND rating <= 5.0),
    achievements TEXT,
    improvement_areas TEXT,
    ai_generated_summary TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
    FOREIGN KEY (reviewer_id) REFERENCES employees(id) ON DELETE SET NULL
);

-- 8. Leave Requests
CREATE TABLE IF NOT EXISTS leave_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_id INTEGER NOT NULL,
    leave_type TEXT CHECK(leave_type IN ('Casual Leave (CL)', 'Sick Leave (SL)', 'Earned Leave (EL)', 'Maternity/Paternity')) DEFAULT 'Casual Leave (CL)',
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    days_count INTEGER DEFAULT 1,
    reason TEXT,
    status TEXT CHECK(status IN ('Pending', 'Approved', 'Rejected')) DEFAULT 'Pending',
    decision_notes TEXT,
    decided_by INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
    FOREIGN KEY (decided_by) REFERENCES employees(id) ON DELETE SET NULL
);

-- 9. Payroll Records
CREATE TABLE IF NOT EXISTS payroll_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_id INTEGER NOT NULL,
    pay_period_month INTEGER NOT NULL CHECK(pay_period_month BETWEEN 1 AND 12),
    pay_period_year INTEGER NOT NULL,
    base_salary REAL NOT NULL,       -- Basic + HRA + Special
    bonus REAL DEFAULT 0.0,
    deductions REAL DEFAULT 0.0,     -- PF + PT + TDS
    net_salary REAL NOT NULL,
    payment_status TEXT CHECK(payment_status IN ('Paid', 'Pending', 'Processing')) DEFAULT 'Paid',
    processed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
    UNIQUE(employee_id, pay_period_month, pay_period_year)
);

-- 10. Audit Logs
CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    action TEXT NOT NULL,
    table_name TEXT,
    record_id INTEGER,
    user_identity TEXT DEFAULT 'Admin',
    details TEXT
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_emp_dept ON employees(department_id);
CREATE INDEX IF NOT EXISTS idx_emp_role ON employees(role_id);
CREATE INDEX IF NOT EXISTS idx_emp_status ON employees(status);
CREATE INDEX IF NOT EXISTS idx_attendance_emp_date ON attendance_records(employee_id, date);
CREATE INDEX IF NOT EXISTS idx_payroll_emp_period ON payroll_records(employee_id, pay_period_year, pay_period_month);
