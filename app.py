import os
import json
from flask import Flask, render_template, request, jsonify, send_file, session
from config import Config
from database.db_manager import db
from database.seed_data import seed_database
from services.employee_service import EmployeeService
from services.department_service import DepartmentService
from services.payroll_service import PayrollService
from services.ai_service import AIService

app = Flask(__name__, template_folder=Config.TEMPLATES_DIR, static_folder=Config.STATIC_DIR)
app.config.from_object(Config)

# Ensure DB is created and seeded on first run
if not os.path.exists(Config.DB_PATH):
    seed_database()

# =========================================================================
# WEB DASHBOARD & AUTH ROUTES
# =========================================================================
@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/auth/login", methods=["POST"])
def auth_login():
    try:
        data = request.get_json() or {}
        email = data.get("email", "").strip().lower()
        password = data.get("password", "").strip()

        with db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT id, name, email, role, avatar FROM users WHERE email = ? AND password_hash = ?", (email, password))
            user = cursor.fetchone()

        if not user:
            # Check for fallback demo accounts
            if email == "admin@company.in" and password == "admin123":
                user = {"id": 1, "name": "Priya Patel", "email": "admin@company.in", "role": "HR Admin", "avatar": "PP"}
            elif email == "aarav@company.in" and password == "aarav123":
                user = {"id": 2, "name": "Aarav Sharma", "email": "aarav@company.in", "role": "Manager", "avatar": "AS"}
            else:
                return jsonify({"success": False, "error": "Invalid email or password"}), 401

        session["user_id"] = user["id"]
        session["user_name"] = user["name"]
        session["user_role"] = user["role"]
        session["user_email"] = user["email"]

        db.log_audit("USER_LOGIN", details=f"User {user['name']} ({user['email']}) logged in.")
        return jsonify({"success": True, "user": user, "message": f"Welcome back, {user['name']}!"})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/api/auth/logout", methods=["POST"])
def auth_logout():
    session.clear()
    return jsonify({"success": True, "message": "Logged out successfully."})

@app.route("/api/auth/me", methods=["GET"])
def auth_me():
    user_id = session.get("user_id")
    if not user_id:
        # Default active session for quick demo if session expired
        return jsonify({
            "success": True,
            "authenticated": True,
            "user": {
                "id": 1,
                "name": "Priya Patel",
                "email": "admin@company.in",
                "role": "HR Admin",
                "avatar": "PP"
            }
        })
    return jsonify({
        "success": True,
        "authenticated": True,
        "user": {
            "id": session.get("user_id"),
            "name": session.get("user_name", "Priya Patel"),
            "email": session.get("user_email", "admin@company.in"),
            "role": session.get("user_role", "HR Admin"),
            "avatar": "PP"
        }
    })

# =========================================================================
# DASHBOARD API
# =========================================================================
@app.route("/api/dashboard/metrics", methods=["GET"])
def get_dashboard_metrics():
    try:
        metrics = EmployeeService.get_dashboard_metrics()
        return jsonify({"success": True, "data": metrics})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

# =========================================================================
# EMPLOYEE MANAGEMENT API
# =========================================================================
@app.route("/api/employees", methods=["GET"])
def list_employees():
    try:
        search = request.args.get("search")
        dept_id = request.args.get("department_id", type=int)
        status = request.args.get("status")
        sort_by = request.args.get("sort_by", "id")
        sort_order = request.args.get("sort_order", "ASC")
        page = request.args.get("page", 1, type=int)
        per_page = request.args.get("per_page", 12, type=int)

        result = EmployeeService.list_employees(
            search=search,
            department_id=dept_id,
            status=status,
            sort_by=sort_by,
            sort_order=sort_order,
            page=page,
            per_page=per_page
        )
        return jsonify({"success": True, "data": result})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/api/employees/<int:emp_id>", methods=["GET"])
def get_employee(emp_id):
    try:
        emp = EmployeeService.get_employee_by_id(emp_id)
        if not emp:
            return jsonify({"success": False, "error": "Employee not found"}), 404
        return jsonify({"success": True, "data": emp})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/api/employees", methods=["POST"])
def create_employee():
    try:
        data = request.get_json() or {}
        emp = EmployeeService.create_employee(data)
        return jsonify({"success": True, "data": emp, "message": "Employee created successfully!"}), 201
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 400

@app.route("/api/employees/<int:emp_id>", methods=["PUT"])
def update_employee(emp_id):
    try:
        data = request.get_json() or {}
        emp = EmployeeService.update_employee(emp_id, data)
        return jsonify({"success": True, "data": emp, "message": "Employee updated successfully!"})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 400

@app.route("/api/employees/<int:emp_id>", methods=["DELETE"])
def delete_employee(emp_id):
    try:
        EmployeeService.delete_employee(emp_id)
        return jsonify({"success": True, "message": "Employee deleted successfully!"})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 400

# =========================================================================
# DEPARTMENTS & ROLES API
# =========================================================================
@app.route("/api/departments", methods=["GET"])
def get_departments():
    try:
        depts = DepartmentService.get_departments()
        return jsonify({"success": True, "data": depts})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/api/departments/<int:dept_id>", methods=["GET"])
def get_department(dept_id):
    try:
        dept = DepartmentService.get_department_by_id(dept_id)
        if not dept:
            return jsonify({"success": False, "error": "Department not found"}), 404
        return jsonify({"success": True, "data": dept})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/api/roles", methods=["GET"])
def get_roles():
    try:
        dept_id = request.args.get("department_id", type=int)
        roles = DepartmentService.get_all_roles(dept_id)
        return jsonify({"success": True, "data": roles})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

# =========================================================================
# ATTENDANCE, LEAVES & PAYROLL API
# =========================================================================
@app.route("/api/attendance", methods=["GET"])
def get_attendance():
    try:
        date = request.args.get("date")
        data = PayrollService.get_attendance_overview(date)
        return jsonify({"success": True, "data": data})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/api/attendance", methods=["POST"])
def log_attendance():
    try:
        data = request.get_json() or {}
        PayrollService.log_attendance(
            employee_id=int(data["employee_id"]),
            date=data.get("date"),
            status=data.get("status", "Present"),
            check_in=data.get("check_in", "09:00:00"),
            check_out=data.get("check_out", "18:00:00"),
            overtime=float(data.get("overtime_hours", 0.0))
        )
        return jsonify({"success": True, "message": "Attendance recorded successfully!"})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 400

@app.route("/api/leaves", methods=["GET"])
def get_leaves():
    try:
        status = request.args.get("status")
        leaves = PayrollService.get_leave_requests(status)
        return jsonify({"success": True, "data": leaves})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/api/leaves/<int:request_id>/decision", methods=["POST"])
def decide_leave(request_id):
    try:
        data = request.get_json() or {}
        status = data.get("status", "Approved")
        notes = data.get("notes")
        PayrollService.update_leave_status(request_id, status, notes)
        return jsonify({"success": True, "message": f"Leave request {status.lower()}!"})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 400

@app.route("/api/payroll/slip/<int:emp_id>", methods=["GET"])
def get_payroll_slip(emp_id):
    try:
        month = request.args.get("month", type=int)
        year = request.args.get("year", type=int)
        slip = PayrollService.get_salary_slip(emp_id, month, year)
        return jsonify({"success": True, "data": slip})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 400

@app.route("/api/leaves/balance/<int:emp_id>", methods=["GET"])
def get_leave_balance(emp_id):
    try:
        balance = PayrollService.get_leave_balance(emp_id)
        return jsonify({"success": True, "data": balance})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 400

@app.route("/api/leaves/apply", methods=["POST"])
def apply_leave():
    try:
        data = request.get_json() or {}
        emp_id = int(data.get("employee_id"))
        leave_type = data.get("leave_type", "Casual Leave (CL)")
        start_date = data.get("start_date")
        end_date = data.get("end_date")
        days_count = int(data.get("days_count", 1))
        reason = data.get("reason", "Personal")

        PayrollService.apply_leave(emp_id, leave_type, start_date, end_date, days_count, reason)
        return jsonify({"success": True, "message": f"{leave_type} of {days_count} days applied and approved successfully!"})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 400

@app.route("/api/attendance/punch", methods=["POST"])
def punch_attendance():
    try:
        data = request.get_json() or {}
        emp_id = int(data.get("employee_id", 2)) # default logged-in user
        punch_type = data.get("punch_type", "In")
        res = PayrollService.punch_attendance(emp_id, punch_type)
        return jsonify({"success": True, "data": res, "message": f"Successfully punched {punch_type} at {res['time']}!"})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 400

# =========================================================================
# ADVANCED AI ENGINE APIS
# =========================================================================
@app.route("/api/ai/text-to-sql", methods=["POST"])
def ai_text_to_sql():
    try:
        data = request.get_json() or {}
        prompt = data.get("prompt", "").strip()
        if not prompt:
            return jsonify({"success": False, "error": "Prompt cannot be empty"}), 400

        result = AIService.query_natural_language(prompt)
        return jsonify(result)
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/api/ai/attrition/<int:emp_id>", methods=["GET"])
def ai_attrition_risk(emp_id):
    try:
        result = AIService.analyze_attrition_risk(emp_id)
        return jsonify({"success": True, "data": result})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/api/ai/review", methods=["POST"])
def ai_generate_review():
    try:
        data = request.get_json() or {}
        emp_id = int(data.get("employee_id"))
        period = data.get("period", "Q1 2026")
        result = AIService.generate_performance_review(emp_id, review_period=period)
        return jsonify({"success": True, "data": result})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/api/ai/skill-gap/<int:emp_id>", methods=["GET"])
def ai_skill_gap(emp_id):
    try:
        target_role_id = request.args.get("target_role_id", type=int)
        result = AIService.analyze_skill_gap(emp_id, target_role_id)
        return jsonify({"success": True, "data": result})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/api/ai/parse-resume", methods=["POST"])
def ai_parse_resume():
    try:
        data = request.get_json() or {}
        text = data.get("text", "")
        if not text:
            return jsonify({"success": False, "error": "Resume text is empty"}), 400
        result = AIService.parse_resume_text(text)
        return jsonify({"success": True, "data": result})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

# =========================================================================
# DBMS CONSOLE & DATABASE ADMINISTRATION API
# =========================================================================
@app.route("/api/dbms/execute", methods=["POST"])
def dbms_execute_sql():
    try:
        data = request.get_json() or {}
        sql = data.get("sql", "").strip()
        allow_ddl = bool(data.get("allow_ddl", False))
        result = db.execute_raw_sql(sql, allow_ddl=allow_ddl)
        return jsonify(result)
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 400

@app.route("/api/dbms/overview", methods=["GET"])
def dbms_overview():
    try:
        overview = db.get_database_overview()
        return jsonify({"success": True, "data": overview})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/api/dbms/table/<table_name>", methods=["GET"])
def dbms_table_schema(table_name):
    try:
        schema = db.get_table_schema(table_name)
        return jsonify({"success": True, "data": schema})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 400

@app.route("/api/dbms/backups", methods=["GET"])
def dbms_list_backups():
    try:
        backups = db.list_backups()
        return jsonify({"success": True, "data": backups})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/api/dbms/backup", methods=["POST"])
def dbms_create_backup():
    try:
        res = db.create_backup()
        return jsonify({"success": True, "data": res, "message": "Database backup created successfully!"})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/api/dbms/restore", methods=["POST"])
def dbms_restore_backup():
    try:
        data = request.get_json() or {}
        backup_name = data.get("backup_name")
        if not backup_name:
            return jsonify({"success": False, "error": "Backup filename is required"}), 400
        db.restore_backup(backup_name)
        return jsonify({"success": True, "message": f"Successfully restored database from '{backup_name}'!"})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/api/dbms/audit-logs", methods=["GET"])
def dbms_audit_logs():
    try:
        limit = request.args.get("limit", 100, type=int)
        logs = db.get_audit_logs(limit)
        return jsonify({"success": True, "data": logs})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/api/dbms/reset-seed", methods=["POST"])
def dbms_reset_seed():
    try:
        # Create a backup before reset
        db.create_backup()
        # Drop all tables and re-init
        with db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("PRAGMA foreign_keys = OFF;")
            cursor.execute("SELECT name FROM sqlite_master WHERE type='table';")
            tables = cursor.fetchall()
            for t in tables:
                cursor.execute(f"DROP TABLE IF EXISTS {t['name']};")
            conn.commit()

        seed_database()
        return jsonify({"success": True, "message": "Database was successfully reset and re-seeded with realistic records!"})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

# =========================================================================
# SETTINGS API
# =========================================================================
@app.route("/api/settings", methods=["GET"])
def get_settings():
    return jsonify({
        "success": True,
        "data": {
            "gemini_configured": AIService.is_gemini_configured(),
            "gemini_model": Config.GEMINI_MODEL,
            "database_path": Config.DB_PATH,
            "backup_path": Config.BACKUP_PATH
        }
    })

@app.route("/api/settings", methods=["POST"])
def update_settings():
    try:
        data = request.get_json() or {}
        api_key = data.get("gemini_api_key", "").strip()
        Config.GEMINI_API_KEY = api_key
        return jsonify({"success": True, "message": "Settings updated successfully!", "gemini_configured": bool(api_key)})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

if __name__ == "__main__":
    print("=" * 60)
    print("  EMPLOYEE MANAGEMENT SYSTEM & DBMS WITH ADVANCED AI")
    print(f"  Server starting at: http://{Config.HOST}:{Config.PORT}")
    print("=" * 60)
    app.run(host=Config.HOST, port=Config.PORT, debug=Config.DEBUG)
