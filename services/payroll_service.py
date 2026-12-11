from datetime import datetime
from database.db_manager import db

def num_to_indian_words(num):
    """Convert integer amount to Indian Rupee Words (Lakhs, Thousands, Hundreds)."""
    units = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"]
    teens = ["Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"]
    tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"]

    def two_digits(n):
        if n < 10: return units[n]
        if n < 20: return teens[n - 10]
        return tens[n // 10] + (" " + units[n % 10] if n % 10 != 0 else "")

    def three_digits(n):
        res = ""
        if n >= 100:
            res += units[n // 100] + " Hundred "
            n %= 100
        if n > 0:
            res += two_digits(n)
        return res.strip()

    num = int(round(num))
    if num == 0: return "Zero Rupees Only"

    parts = []
    # Crores
    crore = num // 10000000
    if crore > 0:
        parts.append(two_digits(crore) + " Crore")
        num %= 10000000

    # Lakhs
    lakh = num // 100000
    if lakh > 0:
        parts.append(two_digits(lakh) + " Lakh")
        num %= 100000

    # Thousands
    thousand = num // 1000
    if thousand > 0:
        parts.append(two_digits(thousand) + " Thousand")
        num %= 1000

    # Hundreds & Remainder
    if num > 0:
        parts.append(three_digits(num))

    return " ".join(parts).strip() + " Rupees Only"

class PayrollService:
    @staticmethod
    def get_salary_slip(emp_id, month=None, year=None):
        """Generate comprehensive Indian CTC salary slip with earnings and statutory deductions."""
        now = datetime.now()
        month = month or now.month
        year = year or now.year

        with db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("""
                SELECT 
                    e.*,
                    d.name as department_name, d.location as department_location,
                    r.title as role_title
                FROM employees e
                JOIN departments d ON e.department_id = d.id
                JOIN roles r ON e.role_id = r.id
                WHERE e.id = ?;
            """, (emp_id,))
            emp = cursor.fetchone()

        if not emp:
            raise ValueError("Employee not found")

        annual_ctc = emp["salary"]
        monthly_gross = round(annual_ctc / 12.0, 2)

        # Standard Indian Salary Components
        basic = round(monthly_gross * 0.50, 2)
        hra = round(monthly_gross * 0.25, 2)
        special_allowance = round(monthly_gross * 0.20, 2)
        conveyance = round(monthly_gross - (basic + hra + special_allowance), 2)
        total_earnings = round(basic + hra + special_allowance + conveyance, 2)

        # Deductions
        epf = round(basic * 0.12, 2)
        prof_tax = 200.00
        # Realistic TDS estimation
        if annual_ctc > 1500000:
            tds = round(monthly_gross * 0.10, 2)
        elif annual_ctc > 1000000:
            tds = round(monthly_gross * 0.05, 2)
        else:
            tds = 0.00

        total_deductions = round(epf + prof_tax + tds, 2)
        net_pay = round(total_earnings - total_deductions, 2)
        net_words = num_to_indian_words(net_pay)

        month_names = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
        month_name = month_names[month - 1]

        return {
            "company_name": "OmniHR Technologies India Pvt. Ltd.",
            "company_address": "Level 6, Tech Park, Outer Ring Road, Bengaluru, Karnataka - 560103",
            "pay_period": f"{month_name} {year}",
            "generated_on": now.strftime("%d-%b-%Y"),
            "employee": {
                "id": emp["id"],
                "name": f"{emp['first_name']} {emp['last_name']}",
                "email": emp["email"],
                "role": emp["role_title"],
                "department": emp["department_name"],
                "location": emp["location_city"] or "Bengaluru",
                "hire_date": emp["hire_date"],
                "pan": emp["pan_number"] or "ABCPS9876D",
                "uan": emp["uan_number"] or "100987654321",
                "photo_url": emp.get("photo_url") or "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&auto=format&fit=crop&q=80",
                "bank_account": "HDFC - XXXX-XXXX-4821",
                "working_days": 22,
                "paid_days": 22
            },
            "earnings": [
                {"component": "Basic Salary", "amount": basic},
                {"component": "House Rent Allowance (HRA)", "amount": hra},
                {"component": "Special Allowance", "amount": special_allowance},
                {"component": "Statutory Bonus & Conveyance", "amount": conveyance}
            ],
            "deductions": [
                {"component": "Employee Provident Fund (EPF)", "amount": epf},
                {"component": "Professional Tax (PT)", "amount": prof_tax},
                {"component": "Tax Deducted at Source (TDS)", "amount": tds}
            ],
            "total_earnings": total_earnings,
            "total_deductions": total_deductions,
            "net_pay": net_pay,
            "net_pay_in_words": net_words,
            "annual_ctc": annual_ctc
        }

    @staticmethod
    def get_leave_balance(emp_id):
        """Fetch leave balance counts for employee."""
        with db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT * FROM leave_balances WHERE employee_id = ?;", (emp_id,))
            balance = cursor.fetchone()
            if not balance:
                # Insert default balances if missing
                cursor.execute("""
                    INSERT INTO leave_balances (employee_id, casual_leave_total, casual_leave_used, sick_leave_total, sick_leave_used, earned_leave_total, earned_leave_used)
                    VALUES (?, 12, 0, 10, 0, 15, 0);
                """, (emp_id,))
                conn.commit()
                cursor.execute("SELECT * FROM leave_balances WHERE employee_id = ?;", (emp_id,))
                balance = cursor.fetchone()

            return {
                "casual_leave": {
                    "total": balance["casual_leave_total"],
                    "used": balance["casual_leave_used"],
                    "remaining": balance["casual_leave_total"] - balance["casual_leave_used"]
                },
                "sick_leave": {
                    "total": balance["sick_leave_total"],
                    "used": balance["sick_leave_used"],
                    "remaining": balance["sick_leave_total"] - balance["sick_leave_used"]
                },
                "earned_leave": {
                    "total": balance["earned_leave_total"],
                    "used": balance["earned_leave_used"],
                    "remaining": balance["earned_leave_total"] - balance["earned_leave_used"]
                }
            }

    @staticmethod
    def apply_leave(emp_id, leave_type, start_date, end_date, days_count=1, reason="Personal"):
        """Apply for leave and deduct from appropriate balance."""
        with db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("""
                INSERT INTO leave_requests (employee_id, leave_type, start_date, end_date, days_count, reason, status)
                VALUES (?, ?, ?, ?, ?, ?, 'Approved');
            """, (emp_id, leave_type, start_date, end_date, days_count, reason))

            # Deduct balance
            if "Casual" in leave_type:
                cursor.execute("UPDATE leave_balances SET casual_leave_used = casual_leave_used + ? WHERE employee_id = ?", (days_count, emp_id))
            elif "Sick" in leave_type:
                cursor.execute("UPDATE leave_balances SET sick_leave_used = sick_leave_used + ? WHERE employee_id = ?", (days_count, emp_id))
            elif "Earned" in leave_type:
                cursor.execute("UPDATE leave_balances SET earned_leave_used = earned_leave_used + ? WHERE employee_id = ?", (days_count, emp_id))

            conn.commit()

        db.log_audit("APPLY_LEAVE", "leave_requests", details=f"Employee {emp_id} applied for {days_count} days {leave_type}")
        return True

    @staticmethod
    def punch_attendance(emp_id, punch_type="In"):
        """Record real-time employee attendance punch."""
        now = datetime.now()
        today_str = now.strftime("%Y-%m-%d")
        time_str = now.strftime("%H:%M:%S")

        with db.get_connection() as conn:
            cursor = conn.cursor()
            if punch_type == "In":
                cursor.execute("""
                    INSERT INTO attendance_records (employee_id, date, status, check_in, check_out, overtime_hours)
                    VALUES (?, ?, 'Present', ?, NULL, 0.0)
                    ON CONFLICT(employee_id, date) DO UPDATE SET
                        check_in = excluded.check_in,
                        status = 'Present';
                """, (emp_id, today_str, time_str))
            else:
                cursor.execute("""
                    UPDATE attendance_records SET
                        check_out = ?
                    WHERE employee_id = ? AND date = ?;
                """, (time_str, emp_id, today_str))
            conn.commit()

        return {"status": "Success", "time": time_str, "type": punch_type}

    @staticmethod
    def get_attendance_overview(date=None):
        with db.get_connection() as conn:
            cursor = conn.cursor()
            if not date:
                cursor.execute("SELECT MAX(date) as latest_date FROM attendance_records;")
                date_res = cursor.fetchone()
                date = date_res["latest_date"] if date_res and date_res["latest_date"] else datetime.now().strftime("%Y-%m-%d")

            cursor.execute("""
                SELECT 
                    a.*, 
                    e.first_name, e.last_name, e.email, e.location_city,
                    d.name as department_name, r.title as role_title
                FROM attendance_records a
                JOIN employees e ON a.employee_id = e.id
                JOIN departments d ON e.department_id = d.id
                JOIN roles r ON e.role_id = r.id
                WHERE a.date = ?
                ORDER BY e.first_name ASC;
            """, (date,))
            records = cursor.fetchall()

            total = len(records)
            present = sum(1 for r in records if r["status"] in ("Present", "Remote"))
            remote = sum(1 for r in records if r["status"] == "Remote")
            absent = sum(1 for r in records if r["status"] == "Absent")
            leave = sum(1 for r in records if r["status"] == "On Leave")
            total_ot = sum(r["overtime_hours"] or 0.0 for r in records)

            return {
                "date": date,
                "total": total,
                "present": present,
                "remote": remote,
                "absent": absent,
                "on_leave": leave,
                "total_overtime_hours": round(total_ot, 1),
                "records": records
            }

    @staticmethod
    def get_leave_requests(status=None):
        query = """
            SELECT 
                lr.*, 
                e.first_name, e.last_name, e.email, e.location_city,
                d.name as department_name, r.title as role_title
            FROM leave_requests lr
            JOIN employees e ON lr.employee_id = e.id
            JOIN departments d ON e.department_id = d.id
            JOIN roles r ON e.role_id = r.id
            WHERE 1=1
        """
        params = []
        if status:
            query += " AND lr.status = ?"
            params.append(status)

        query += " ORDER BY lr.created_at DESC;"

        with db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(query, params)
            return cursor.fetchall()

    @staticmethod
    def update_leave_status(request_id, status, notes=None, decided_by=1):
        with db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("""
                UPDATE leave_requests SET
                    status = ?, decision_notes = ?, decided_by = ?
                WHERE id = ?;
            """, (status, notes, decided_by, request_id))
            conn.commit()

        db.log_audit("LEAVE_DECISION", "leave_requests", record_id=request_id, details=f"Status: {status}")
        return True

    @staticmethod
    def get_payroll_list(month=None, year=None):
        now = datetime.now()
        year = year or now.year
        month = month or now.month

        with db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("""
                SELECT 
                    p.*,
                    e.first_name, e.last_name, e.email, e.salary as annual_ctc,
                    d.name as department_name, r.title as role_title
                FROM payroll_records p
                JOIN employees e ON p.employee_id = e.id
                JOIN departments d ON e.department_id = d.id
                JOIN roles r ON e.role_id = r.id
                WHERE p.pay_period_year = ? AND p.pay_period_month = ?
                ORDER BY p.net_salary DESC;
            """, (year, month))
            records = cursor.fetchall()

            total_payout = sum(r["net_salary"] for r in records)
            total_tax = sum(r["deductions"] for r in records)
            total_bonus = sum(r["bonus"] for r in records)

            return {
                "year": year,
                "month": month,
                "total_records": len(records),
                "total_payout": round(total_payout, 2),
                "total_deductions": round(total_tax, 2),
                "total_bonus": round(total_bonus, 2),
                "records": records
            }

    @staticmethod
    def run_monthly_payroll(month, year):
        with db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT id, salary FROM employees WHERE status = 'Active';")
            employees = cursor.fetchall()

            processed = 0
            for emp in employees:
                emp_id = emp["id"]
                monthly_gross = round(emp["salary"] / 12.0, 2)
                bonus = 0.0
                pf = round(monthly_gross * 0.06, 2)
                pt = 200.0
                tds = round(monthly_gross * 0.08, 2) if emp["salary"] > 1000000 else 0.0
                deductions = round(pf + pt + tds, 2)
                net = round(monthly_gross + bonus - deductions, 2)

                cursor.execute("""
                    INSERT INTO payroll_records (
                        employee_id, pay_period_month, pay_period_year,
                        base_salary, bonus, deductions, net_salary, payment_status
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'Paid')
                    ON CONFLICT(employee_id, pay_period_month, pay_period_year) DO UPDATE SET
                        base_salary = excluded.base_salary,
                        net_salary = excluded.net_salary,
                        payment_status = 'Paid',
                        processed_at = CURRENT_TIMESTAMP;
                """, (emp_id, month, year, monthly_gross, bonus, deductions, net))
                processed += 1

            conn.commit()

        db.log_audit("RUN_PAYROLL", details=f"Processed payroll for {processed} employees for {month}/{year}")
        return processed
