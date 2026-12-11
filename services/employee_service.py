import json
from datetime import datetime
from database.db_manager import db

class EmployeeService:
    @staticmethod
    def get_dashboard_metrics():
        """Retrieve aggregated metrics for executive dashboard."""
        with db.get_connection() as conn:
            cursor = conn.cursor()

            # Total & Active Counts
            cursor.execute("""
                SELECT 
                    COUNT(*) as total_employees,
                    SUM(CASE WHEN status = 'Active' THEN 1 ELSE 0 END) as active_employees,
                    SUM(CASE WHEN status = 'Probation' THEN 1 ELSE 0 END) as probation_employees,
                    SUM(CASE WHEN status = 'On Leave' THEN 1 ELSE 0 END) as on_leave_employees,
                    AVG(salary) as average_salary,
                    AVG(performance_rating) as avg_rating,
                    AVG(attrition_risk) as avg_attrition_risk
                FROM employees;
            """)
            emp_stats = cursor.fetchone()

            # Department Headcount & Total Salary
            cursor.execute("""
                SELECT 
                    d.id, d.name, d.code, d.budget,
                    COUNT(e.id) as headcount,
                    COALESCE(SUM(e.salary), 0) as total_payroll,
                    COALESCE(AVG(e.salary), 0) as avg_salary
                FROM departments d
                LEFT JOIN employees e ON d.id = e.department_id
                GROUP BY d.id
                ORDER BY headcount DESC;
            """)
            dept_breakdown = cursor.fetchall()

            # Attrition Risk Tiers
            cursor.execute("""
                SELECT 
                    SUM(CASE WHEN attrition_risk < 25 THEN 1 ELSE 0 END) as low_risk,
                    SUM(CASE WHEN attrition_risk >= 25 AND attrition_risk < 50 THEN 1 ELSE 0 END) as medium_risk,
                    SUM(CASE WHEN attrition_risk >= 50 AND attrition_risk < 70 THEN 1 ELSE 0 END) as high_risk,
                    SUM(CASE WHEN attrition_risk >= 70 THEN 1 ELSE 0 END) as critical_risk
                FROM employees;
            """)
            risk_breakdown = cursor.fetchone()

            # Today's Attendance Overview
            today_str = datetime.now().strftime("%Y-%m-%d")
            cursor.execute("""
                SELECT 
                    status, COUNT(*) as count 
                FROM attendance_records 
                WHERE date = (SELECT MAX(date) FROM attendance_records)
                GROUP BY status;
            """)
            today_attendance = {row["status"]: row["count"] for row in cursor.fetchall()}

            # High Risk Flight Watchlist (Top 5)
            cursor.execute("""
                SELECT e.id, e.first_name, e.last_name, e.email, e.salary, e.attrition_risk,
                       d.name as department_name, r.title as role_title
                FROM employees e
                JOIN departments d ON e.department_id = d.id
                JOIN roles r ON e.role_id = r.id
                ORDER BY e.attrition_risk DESC
                LIMIT 5;
            """)
            high_risk_watchlist = cursor.fetchall()

            # Recent Hires (Last 5)
            cursor.execute("""
                SELECT e.id, e.first_name, e.last_name, e.hire_date, e.salary,
                       d.name as department_name, r.title as role_title
                FROM employees e
                JOIN departments d ON e.department_id = d.id
                JOIN roles r ON e.role_id = r.id
                ORDER BY e.hire_date DESC
                LIMIT 5;
            """)
            recent_hires = cursor.fetchall()

        return {
            "stats": {
                "total_employees": emp_stats["total_employees"] or 0,
                "active_employees": emp_stats["active_employees"] or 0,
                "probation_employees": emp_stats["probation_employees"] or 0,
                "on_leave_employees": emp_stats["on_leave_employees"] or 0,
                "average_salary": round(emp_stats["average_salary"] or 0, 2),
                "avg_rating": round(emp_stats["avg_rating"] or 0, 2),
                "avg_attrition_risk": round(emp_stats["avg_attrition_risk"] or 0, 1)
            },
            "dept_breakdown": dept_breakdown,
            "risk_breakdown": risk_breakdown,
            "today_attendance": today_attendance,
            "high_risk_watchlist": high_risk_watchlist,
            "recent_hires": recent_hires
        }

    @staticmethod
    def list_employees(search=None, department_id=None, status=None, sort_by="id", sort_order="ASC", page=1, per_page=12):
        """Search and paginate employees with detailed joined fields."""
        query = """
            SELECT 
                e.id, e.first_name, e.last_name, e.email, e.phone, e.hire_date,
                e.department_id, e.role_id, e.salary, e.manager_id, e.status,
                e.location_city, e.pan_number, e.uan_number, e.photo_url,
                e.skills, e.bio, e.performance_rating, e.attrition_risk,
                d.name as department_name, d.code as department_code,
                r.title as role_title, r.job_level,
                m.first_name || ' ' || m.last_name as manager_name
            FROM employees e
            LEFT JOIN departments d ON e.department_id = d.id
            LEFT JOIN roles r ON e.role_id = r.id
            LEFT JOIN employees m ON e.manager_id = m.id
            WHERE 1=1
        """
        params = []

        if search:
            search_like = f"%{search.strip()}%"
            query += """ AND (
                e.first_name LIKE ? OR 
                e.last_name LIKE ? OR 
                e.email LIKE ? OR 
                r.title LIKE ? OR 
                e.skills LIKE ?
            )"""
            params.extend([search_like, search_like, search_like, search_like, search_like])

        if department_id:
            query += " AND e.department_id = ?"
            params.append(department_id)

        if status:
            query += " AND e.status = ?"
            params.append(status)

        # Count total matches before pagination
        count_query = f"SELECT COUNT(*) as total FROM ({query}) AS t"
        with db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(count_query, params)
            total_records = cursor.fetchone()["total"]

        # Safe sorting whitelist
        allowed_sorts = {
            "id": "e.id",
            "name": "e.first_name",
            "salary": "e.salary",
            "hire_date": "e.hire_date",
            "performance_rating": "e.performance_rating",
            "attrition_risk": "e.attrition_risk"
        }
        sort_column = allowed_sorts.get(sort_by, "e.id")
        order_dir = "DESC" if str(sort_order).upper() == "DESC" else "ASC"
        query += f" ORDER BY {sort_column} {order_dir}"

        # Pagination
        offset = (max(1, page) - 1) * per_page
        query += " LIMIT ? OFFSET ?"
        params.extend([per_page, offset])

        with db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(query, params)
            rows = cursor.fetchall()

        # Parse skills JSON
        for r in rows:
            if r.get("skills"):
                try:
                    r["skills_list"] = json.loads(r["skills"]) if isinstance(r["skills"], str) else r["skills"]
                except Exception:
                    r["skills_list"] = [s.strip() for s in r["skills"].split(",") if s.strip()]
            else:
                r["skills_list"] = []

        return {
            "employees": rows,
            "total_records": total_records,
            "page": page,
            "per_page": per_page,
            "total_pages": (total_records + per_page - 1) // per_page
        }

    @staticmethod
    def get_employee_by_id(emp_id):
        """Fetch deep employee profile including attendance stats and reviews."""
        with db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("""
                SELECT 
                    e.*,
                    d.name as department_name, d.code as department_code,
                    r.title as role_title, r.job_level, r.min_salary, r.max_salary,
                    m.first_name || ' ' || m.last_name as manager_name
                FROM employees e
                LEFT JOIN departments d ON e.department_id = d.id
                LEFT JOIN roles r ON e.role_id = r.id
                LEFT JOIN employees m ON e.manager_id = m.id
                WHERE e.id = ?;
            """, (emp_id,))
            emp = cursor.fetchone()
            if not emp:
                return None

            # Parse skills JSON
            try:
                emp["skills_list"] = json.loads(emp["skills"]) if emp.get("skills") else []
            except Exception:
                emp["skills_list"] = []

            # Reviews
            cursor.execute("""
                SELECT pr.*, m.first_name || ' ' || m.last_name as reviewer_name
                FROM performance_reviews pr
                LEFT JOIN employees m ON pr.reviewer_id = m.id
                WHERE pr.employee_id = ?
                ORDER BY pr.created_at DESC;
            """, (emp_id,))
            emp["reviews"] = cursor.fetchall()

            # Recent Attendance Summary (Last 30 records)
            cursor.execute("""
                SELECT date, status, check_in, check_out, overtime_hours
                FROM attendance_records
                WHERE employee_id = ?
                ORDER BY date DESC
                LIMIT 30;
            """, (emp_id,))
            emp["attendance_history"] = cursor.fetchall()

            # Leave Requests
            cursor.execute("""
                SELECT * FROM leave_requests
                WHERE employee_id = ?
                ORDER BY created_at DESC;
            """, (emp_id,))
            emp["leave_requests"] = cursor.fetchall()

            # Recent Payroll Records
            cursor.execute("""
                SELECT * FROM payroll_records
                WHERE employee_id = ?
                ORDER BY pay_period_year DESC, pay_period_month DESC
                LIMIT 12;
            """, (emp_id,))
            emp["payroll_history"] = cursor.fetchall()

            return emp

    @staticmethod
    def create_employee(data):
        """Insert new employee and log audit trail."""
        required = ["first_name", "last_name", "email", "department_id", "role_id", "salary"]
        for field in required:
            if not data.get(field):
                raise ValueError(f"Field '{field}' is required.")

        skills = data.get("skills", [])
        if isinstance(skills, list):
            skills_str = json.dumps(skills)
        else:
            skills_str = json.dumps([s.strip() for s in str(skills).split(",") if s.strip()])

        with db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(
                """INSERT INTO employees (
                    first_name, last_name, email, phone, hire_date, department_id, role_id,
                    salary, manager_id, status, location_city, pan_number, uan_number, photo_url,
                    skills, bio, performance_rating, attrition_risk
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (
                    data["first_name"].strip(),
                    data["last_name"].strip(),
                    data["email"].strip().lower(),
                    data.get("phone", "+91 98000 00000"),
                    data.get("hire_date") or datetime.now().strftime("%Y-%m-%d"),
                    int(data["department_id"]),
                    int(data["role_id"]),
                    float(data["salary"]),
                    int(data["manager_id"]) if data.get("manager_id") else None,
                    data.get("status", "Active"),
                    data.get("location_city", "Bengaluru"),
                    data.get("pan_number", "ABCPS1234F"),
                    data.get("uan_number", "100987654321"),
                    data.get("photo_url", "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=250&auto=format&fit=crop&q=80"),
                    skills_str,
                    data.get("bio", ""),
                    float(data.get("performance_rating", 4.0)),
                    float(data.get("attrition_risk", 12.0))
                )
            )
            new_id = cursor.lastrowid

            # Initialize leave balances
            cursor.execute("""
                INSERT OR IGNORE INTO leave_balances (employee_id, casual_leave_total, casual_leave_used, sick_leave_total, sick_leave_used, earned_leave_total, earned_leave_used)
                VALUES (?, 12, 0, 10, 0, 15, 0);
            """, (new_id,))

            conn.commit()

        db.log_audit(
            action="INSERT",
            table_name="employees",
            record_id=new_id,
            details=f"Created employee {data['first_name']} {data['last_name']} ({data['email']})"
        )
        return EmployeeService.get_employee_by_id(new_id)

    @staticmethod
    def update_employee(emp_id, data):
        """Update existing employee record."""
        current = EmployeeService.get_employee_by_id(emp_id)
        if not current:
            raise ValueError(f"Employee ID {emp_id} does not exist.")

        skills = data.get("skills", current["skills_list"])
        if isinstance(skills, list):
            skills_str = json.dumps(skills)
        else:
            skills_str = json.dumps([s.strip() for s in str(skills).split(",") if s.strip()])

        with db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(
                """UPDATE employees SET
                    first_name = ?, last_name = ?, email = ?, phone = ?, hire_date = ?,
                    department_id = ?, role_id = ?, salary = ?, manager_id = ?,
                    status = ?, location_city = ?, pan_number = ?, uan_number = ?, photo_url = ?,
                    skills = ?, bio = ?, performance_rating = ?,
                    attrition_risk = ?, updated_at = CURRENT_TIMESTAMP
                   WHERE id = ?""",
                (
                    data.get("first_name", current["first_name"]).strip(),
                    data.get("last_name", current["last_name"]).strip(),
                    data.get("email", current["email"]).strip().lower(),
                    data.get("phone", current["phone"]),
                    data.get("hire_date", current["hire_date"]),
                    int(data.get("department_id", current["department_id"])),
                    int(data.get("role_id", current["role_id"])),
                    float(data.get("salary", current["salary"])),
                    int(data["manager_id"]) if data.get("manager_id") else None,
                    data.get("status", current["status"]),
                    data.get("location_city", current.get("location_city", "Bengaluru")),
                    data.get("pan_number", current.get("pan_number", "ABCPS1234F")),
                    data.get("uan_number", current.get("uan_number", "100987654321")),
                    data.get("photo_url", current.get("photo_url")),
                    skills_str,
                    data.get("bio", current["bio"]),
                    float(data.get("performance_rating", current["performance_rating"])),
                    float(data.get("attrition_risk", current["attrition_risk"])),
                    emp_id
                )
            )
            conn.commit()

        db.log_audit(
            action="UPDATE",
            table_name="employees",
            record_id=emp_id,
            details=f"Updated details for employee ID {emp_id}"
        )
        return EmployeeService.get_employee_by_id(emp_id)

    @staticmethod
    def delete_employee(emp_id):
        """Delete an employee and log audit event."""
        with db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT first_name, last_name, email FROM employees WHERE id = ?", (emp_id,))
            emp = cursor.fetchone()
            if not emp:
                raise ValueError(f"Employee ID {emp_id} does not exist.")

            cursor.execute("DELETE FROM employees WHERE id = ?", (emp_id,))
            conn.commit()

        db.log_audit(
            action="DELETE",
            table_name="employees",
            record_id=emp_id,
            details=f"Deleted employee {emp['first_name']} {emp['last_name']} ({emp['email']})"
        )
        return True
