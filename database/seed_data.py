import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import json
import random
from datetime import datetime, timedelta
import sqlite3
from database.db_manager import db

DEPARTMENTS = [
    {"name": "Engineering & Technology", "code": "TECH", "budget": 18500000.0, "location": "Bengaluru (Outer Ring Rd)", "description": "Core software architecture, cloud platforms, and AI engineering."},
    {"name": "Human Resources & Talent", "code": "HR", "budget": 6500000.0, "location": "Mumbai (BKC Hub)", "description": "Talent acquisition, employee experience, and HR operations."},
    {"name": "Product & Design", "code": "PRD", "budget": 8500000.0, "location": "Bengaluru (Koramangala)", "description": "UI/UX design, product strategy, and user journeys."},
    {"name": "Enterprise Sales & Growth", "code": "SLS", "budget": 12000000.0, "location": "Delhi NCR (Cyber City)", "description": "B2B client acquisitions, enterprise deals, and corporate revenue."},
    {"name": "Finance & Operations", "code": "FIN", "budget": 7500000.0, "location": "Pune (Hinjewadi Phase 1)", "description": "Corporate payroll, compliance, auditing, and facilities."}
]

ROLES = [
    # Tech
    {"title": "VP of Engineering", "dept_code": "TECH", "min_sal": 2500000, "max_sal": 3500000, "level": "Executive", "description": "Technical leadership, architecture, and technology roadmap."},
    {"title": "Senior Full-Stack Engineer", "dept_code": "TECH", "min_sal": 1400000, "max_sal": 2000000, "level": "Senior", "description": "React, Python, microservices, and database systems."},
    {"title": "Backend Python Developer", "dept_code": "TECH", "min_sal": 700000, "max_sal": 1100000, "level": "Mid", "description": "FastAPI, PostgreSQL, caching, and background workers."},

    # HR
    {"title": "HR & People Operations Lead", "dept_code": "HR", "min_sal": 1200000, "max_sal": 1800000, "level": "Lead", "description": "HR strategy, employee relations, compliance, and culture."},
    
    # Product
    {"title": "Lead Product Designer (UI/UX)", "dept_code": "PRD", "min_sal": 1200000, "max_sal": 1700000, "level": "Lead", "description": "Design systems, user testing, wireframing, and Figma."},

    # Sales
    {"title": "Enterprise Sales Director", "dept_code": "SLS", "min_sal": 1500000, "max_sal": 2400000, "level": "Lead", "description": "Enterprise B2B client acquisition and team management."}
]

# Exactly 6 realistic Indian corporate employees
INITIAL_INDIAN_EMPLOYEES = [
    {
        "first_name": "Aarav",
        "last_name": "Sharma",
        "email": "aarav.sharma@company.in",
        "phone": "+91 98201 54321",
        "hire_date": "2021-04-15",
        "dept_code": "TECH",
        "role_title": "VP of Engineering",
        "salary": 2850000.0, # ₹28.5 LPA
        "status": "Active",
        "location_city": "Bengaluru",
        "pan_number": "ABCPS1234F",
        "uan_number": "100982341256",
        "photo_url": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=250&auto=format&fit=crop&q=80",
        "skills": ["System Architecture", "Python", "Cloud Platforms", "Microservices", "Team Leadership"],
        "bio": "12+ years of software architecture experience scaling enterprise systems across Indian tech unicorns.",
        "rating": 4.9,
        "attrition_risk": 8.0
    },
    {
        "first_name": "Priya",
        "last_name": "Patel",
        "email": "priya.patel@company.in",
        "phone": "+91 98334 12890",
        "hire_date": "2021-08-01",
        "dept_code": "HR",
        "role_title": "HR & People Operations Lead",
        "salary": 1420000.0, # ₹14.2 LPA
        "status": "Active",
        "location_city": "Mumbai",
        "pan_number": "BKVPP5678G",
        "uan_number": "100985672341",
        "photo_url": "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=250&auto=format&fit=crop&q=80",
        "skills": ["Talent Acquisition", "Compensation & Benefits", "HR Analytics", "Employee Relations"],
        "bio": "People operations leader dedicated to cultivating high-trust workplace culture and transparent appraisal systems.",
        "rating": 4.8,
        "attrition_risk": 11.5
    },
    {
        "first_name": "Rohan",
        "last_name": "Verma",
        "email": "rohan.verma@company.in",
        "phone": "+91 97654 89012",
        "hire_date": "2022-02-10",
        "dept_code": "TECH",
        "role_title": "Senior Full-Stack Engineer",
        "salary": 1680000.0, # ₹16.8 LPA
        "status": "Active",
        "location_city": "Pune",
        "pan_number": "CDNPV9012K",
        "uan_number": "100981239845",
        "photo_url": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=250&auto=format&fit=crop&q=80",
        "skills": ["React", "Python", "PostgreSQL", "Docker", "REST APIs", "Tailwind CSS"],
        "bio": "Passionate full-stack developer specializing in responsive SPAs, real-time dashboards, and database performance.",
        "rating": 4.7,
        "attrition_risk": 19.0
    },
    {
        "first_name": "Sneha",
        "last_name": "Iyer",
        "email": "sneha.iyer@company.in",
        "phone": "+91 98450 67123",
        "hire_date": "2022-09-15",
        "dept_code": "PRD",
        "role_title": "Lead Product Designer (UI/UX)",
        "salary": 1350000.0, # ₹13.5 LPA
        "status": "Active",
        "location_city": "Bengaluru",
        "pan_number": "EFPSI3456L",
        "uan_number": "100984561234",
        "photo_url": "https://images.unsplash.com/photo-1580489944761-15a19d654956?w=250&auto=format&fit=crop&q=80",
        "skills": ["Figma", "UI/UX", "Design Systems", "User Research", "Wireframing"],
        "bio": "Crafts accessible, high-conversion user interfaces and component libraries for web and mobile platforms.",
        "rating": 4.8,
        "attrition_risk": 14.0
    },
    {
        "first_name": "Vikram",
        "last_name": "Malhotra",
        "email": "vikram.malhotra@company.in",
        "phone": "+91 98112 34567",
        "hire_date": "2023-01-20",
        "dept_code": "SLS",
        "role_title": "Enterprise Sales Director",
        "salary": 1800000.0, # ₹18.0 LPA
        "status": "Active",
        "location_city": "Delhi NCR",
        "pan_number": "GHJPM7890M",
        "uan_number": "100987893456",
        "photo_url": "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=250&auto=format&fit=crop&q=80",
        "skills": ["B2B Enterprise Sales", "Contract Negotiation", "Key Account Management", "CRM"],
        "bio": "Drives North India enterprise customer acquisition with proven track record in high-ticket SaaS contracts.",
        "rating": 4.5,
        "attrition_risk": 22.0
    },
    {
        "first_name": "Ananya",
        "last_name": "Deshmukh",
        "email": "ananya.deshmukh@company.in",
        "phone": "+91 94031 23890",
        "hire_date": "2023-07-01",
        "dept_code": "TECH",
        "role_title": "Backend Python Developer",
        "salary": 820000.0, # ₹8.2 LPA
        "status": "Active",
        "location_city": "Hyderabad",
        "pan_number": "IJKPD1234N",
        "uan_number": "100983457890",
        "photo_url": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=250&auto=format&fit=crop&q=80",
        "skills": ["Python", "FastAPI", "SQLite", "SQLAlchemy", "Git", "Unit Testing"],
        "bio": "Enthusiastic backend engineer building resilient RESTful microservices, ETL pipelines, and API integrations.",
        "rating": 4.3,
        "attrition_risk": 28.0
    }
]

def seed_database(force_clean=False):
    """Re-initialize and populate database with exactly 6 realistic Indian corporate employees."""
    db.init_db()

    conn = sqlite3.connect(db.db_path)
    conn.execute("PRAGMA foreign_keys = OFF;")
    cursor = conn.cursor()

    if force_clean:
        for tbl in ["employees", "departments", "roles", "users", "leave_balances", "attendance_records", "performance_reviews", "leave_requests", "payroll_records", "audit_logs"]:
            cursor.execute(f"DROP TABLE IF EXISTS {tbl};")
        conn.commit()
        conn.close()
        db.init_db()
        conn = sqlite3.connect(db.db_path)
        conn.execute("PRAGMA foreign_keys = ON;")
        cursor = conn.cursor()
    else:
        cursor.execute("SELECT COUNT(*) FROM employees;")
        if cursor.fetchone()[0] > 0:
            print("[Seed Info] Database already populated.")
            conn.close()
            return

    print("[Seed] Inserting Indian corporate departments...")
    dept_id_map = {}
    for d in DEPARTMENTS:
        cursor.execute(
            """INSERT INTO departments (name, code, budget, location, description)
               VALUES (?, ?, ?, ?, ?)""",
            (d["name"], d["code"], d["budget"], d["location"], d["description"])
        )
        dept_id_map[d["code"]] = cursor.lastrowid

    print("[Seed] Inserting job roles...")
    role_id_map = {}
    for r in ROLES:
        dept_id = dept_id_map[r["dept_code"]]
        cursor.execute(
            """INSERT INTO roles (title, department_id, min_salary, max_salary, job_level, description)
               VALUES (?, ?, ?, ?, ?, ?)""",
            (r["title"], dept_id, r["min_sal"], r["max_sal"], r["level"], r["description"])
        )
        role_id_map[r["title"]] = cursor.lastrowid

    print("[Seed] Inserting exactly 6 Indian employees...")
    emp_id_map = []
    for emp in INITIAL_INDIAN_EMPLOYEES:
        dept_id = dept_id_map[emp["dept_code"]]
        role_id = role_id_map[emp["role_title"]]
        
        cursor.execute(
            """INSERT INTO employees (
                first_name, last_name, email, phone, hire_date, department_id, role_id,
                salary, manager_id, status, location_city, pan_number, uan_number, photo_url,
                skills, bio, performance_rating, attrition_risk
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                emp["first_name"], emp["last_name"], emp["email"], emp["phone"],
                emp["hire_date"], dept_id, role_id, emp["salary"], 1 if emp["first_name"] != "Aarav" else None,
                emp["status"], emp["location_city"], emp["pan_number"], emp["uan_number"], emp["photo_url"],
                json.dumps(emp["skills"]), emp["bio"], emp["rating"], emp["attrition_risk"]
            )
        )
        emp_id = cursor.lastrowid
        emp_id_map.append(emp_id)

        # Seed leave balances (CL: 12, SL: 10, EL: 15)
        cl_used = random.choice([1, 2, 3])
        sl_used = random.choice([0, 1])
        el_used = random.choice([2, 4])
        cursor.execute(
            """INSERT INTO leave_balances (employee_id, casual_leave_total, casual_leave_used, sick_leave_total, sick_leave_used, earned_leave_total, earned_leave_used)
               VALUES (?, 12, ?, 10, ?, 15, ?)""",
            (emp_id, cl_used, sl_used, el_used)
        )

    # Seed User Accounts for Authentication
    print("[Seed] Inserting corporate login credentials...")
    cursor.execute(
        """INSERT INTO users (name, email, password_hash, role, department_id, avatar)
           VALUES (?, ?, ?, ?, ?, ?)""",
        ("Priya Patel", "admin@company.in", "admin123", "HR Admin", dept_id_map["HR"], "PP")
    )
    cursor.execute(
        """INSERT INTO users (name, email, password_hash, role, department_id, avatar)
           VALUES (?, ?, ?, ?, ?, ?)""",
        ("Aarav Sharma", "aarav@company.in", "aarav123", "Manager", dept_id_map["TECH"], "AS")
    )

    # Attendance for last 15 days
    print("[Seed] Generating attendance records for the 6 employees...")
    today = datetime.now().date()
    for emp_id in emp_id_map:
        for offset in range(15):
            d = today - timedelta(days=offset)
            if d.weekday() >= 5: # weekend
                continue
            status = "Remote" if offset % 3 == 0 else "Present"
            ot = 1.5 if offset == 2 and emp_id == 3 else 0.0
            cursor.execute(
                """INSERT OR IGNORE INTO attendance_records (employee_id, date, status, check_in, check_out, overtime_hours)
                   VALUES (?, ?, ?, '09:15:00', '18:30:00', ?)""",
                (emp_id, str(d), status, ot)
            )

    # Performance reviews
    print("[Seed] Generating performance reviews...")
    sample_reviews = [
        (1, "Annual 2025", 4.9, "Spearheaded cloud modernization across tech stack.", "Continue mentoring tech leads."),
        (2, "Annual 2025", 4.8, "Automated hiring onboarding cycle reducing TAT by 35%.", "Drive leadership training programs."),
        (3, "Q1 2026", 4.7, "Delivered core employee dashboard features flawlessly.", "Explore cloud architecture certification.")
    ]
    for emp_id, period, rating, ach, imp in sample_reviews:
        ai_summary = f"Consistent high performer in {period}. Rating: {rating}/5.0. Recommended for merit recognition."
        cursor.execute(
            """INSERT INTO performance_reviews (employee_id, reviewer_id, review_period, rating, achievements, improvement_areas, ai_generated_summary)
               VALUES (?, 1, ?, ?, ?, ?, ?)""",
            (emp_id, period, rating, ach, imp, ai_summary)
        )

    # Leave requests
    print("[Seed] Generating leave requests...")
    cursor.execute(
        """INSERT INTO leave_requests (employee_id, leave_type, start_date, end_date, days_count, reason, status, decided_by, decision_notes)
           VALUES (?, 'Casual Leave (CL)', ?, ?, 2, 'Family wedding travel', 'Approved', 2, 'Approved as per leave policy')""",
        (3, str(today + timedelta(days=4)), str(today + timedelta(days=5)))
    )

    # Payroll records
    print("[Seed] Generating monthly Indian payroll records...")
    current_year = today.year
    current_month = today.month
    for emp_id in emp_id_map:
        cursor.execute("SELECT salary FROM employees WHERE id = ?", (emp_id,))
        annual = cursor.fetchone()[0]
        monthly_gross = round(annual / 12.0, 2)
        base = round(monthly_gross * 0.75, 2) # Basic + HRA
        bonus = 5000.0 if emp_id == 5 else 0.0 # sales bonus
        pf = round(monthly_gross * 0.06, 2)
        pt = 200.0
        tds = round(monthly_gross * 0.08, 2)
        deductions = round(pf + pt + tds, 2)
        net = round(monthly_gross + bonus - deductions, 2)

        cursor.execute(
            """INSERT INTO payroll_records (
                employee_id, pay_period_month, pay_period_year, base_salary, bonus, deductions, net_salary, payment_status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 'Paid')""",
            (emp_id, current_month, current_year, monthly_gross, bonus, deductions, net)
        )

    conn.commit()
    conn.close()
    db.log_audit(action="SEED_DATABASE", details="Seeded exactly 6 realistic Indian corporate employees with INR salary and Indian leave structures.")
    print(f"[Seed Success] Successfully seeded {len(INITIAL_INDIAN_EMPLOYEES)} Indian corporate employees!")

if __name__ == "__main__":
    seed_database(force_clean=True)
