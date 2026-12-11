from database.db_manager import db

class DepartmentService:
    @staticmethod
    def get_departments():
        """Retrieve all departments with financial metrics and headcount."""
        with db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("""
                SELECT 
                    d.id, d.name, d.code, d.budget, d.location, d.description, d.created_at,
                    m.first_name || ' ' || m.last_name as manager_name,
                    m.email as manager_email,
                    COUNT(e.id) as employee_count,
                    COALESCE(SUM(e.salary), 0.0) as current_payroll_spend,
                    COALESCE(AVG(e.salary), 0.0) as average_salary,
                    COALESCE(AVG(e.performance_rating), 0.0) as avg_rating
                FROM departments d
                LEFT JOIN employees m ON d.manager_id = m.id
                LEFT JOIN employees e ON d.id = e.department_id
                GROUP BY d.id
                ORDER BY d.name ASC;
            """)
            depts = cursor.fetchall()
            
            for dept in depts:
                budget = dept["budget"] or 1.0
                spend = dept["current_payroll_spend"] or 0.0
                dept["budget_utilization_pct"] = round((spend / budget) * 100, 1)
                dept["budget_remaining"] = round(budget - spend, 2)

            return depts

    @staticmethod
    def get_department_by_id(dept_id):
        """Get single department details including list of team members."""
        with db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("""
                SELECT d.*, m.first_name || ' ' || m.last_name as manager_name
                FROM departments d
                LEFT JOIN employees m ON d.manager_id = m.id
                WHERE d.id = ?;
            """, (dept_id,))
            dept = cursor.fetchone()
            if not dept:
                return None

            # Roles in department
            cursor.execute("SELECT * FROM roles WHERE department_id = ? ORDER BY min_salary DESC;", (dept_id,))
            dept["roles"] = cursor.fetchall()

            # Employees in department
            cursor.execute("""
                SELECT e.id, e.first_name, e.last_name, e.email, e.salary, e.status, e.performance_rating,
                       r.title as role_title
                FROM employees e
                JOIN roles r ON e.role_id = r.id
                WHERE e.department_id = ?
                ORDER BY e.salary DESC;
            """, (dept_id,))
            dept["employees"] = cursor.fetchall()

            return dept

    @staticmethod
    def get_all_roles(department_id=None):
        """Get roles, optionally filtered by department."""
        query = """
            SELECT r.*, d.name as department_name, d.code as department_code,
                   COUNT(e.id) as employee_count
            FROM roles r
            JOIN departments d ON r.department_id = d.id
            LEFT JOIN employees e ON r.id = e.role_id
            WHERE 1=1
        """
        params = []
        if department_id:
            query += " AND r.department_id = ?"
            params.append(department_id)

        query += " GROUP BY r.id ORDER BY d.name, r.min_salary DESC;"

        with db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(query, params)
            return cursor.fetchall()
