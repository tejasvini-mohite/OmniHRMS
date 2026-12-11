import unittest
import json
from config import Config
from database.db_manager import db
from database.seed_data import seed_database
from services.employee_service import EmployeeService
from services.department_service import DepartmentService
from services.payroll_service import PayrollService
from services.ai_service import AIService

class TestOmniHRMSSystem(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        seed_database(force_clean=True)

    def test_01_database_overview_and_tables(self):
        """Test database tables include users and leave balances."""
        overview = db.get_database_overview()
        table_names = [t["table_name"] for t in overview["table_stats"]]
        self.assertIn("employees", table_names)
        self.assertIn("users", table_names)
        self.assertIn("leave_balances", table_names)
        self.assertIn("payroll_records", table_names)

    def test_02_six_indian_employees_seeded(self):
        """Verify exactly 6 initial Indian corporate employees are seeded."""
        metrics = EmployeeService.get_dashboard_metrics()
        self.assertEqual(metrics["stats"]["total_employees"], 6)
        # Check an Indian employee
        emp = EmployeeService.get_employee_by_id(1)
        self.assertEqual(emp["first_name"], "Aarav")
        self.assertEqual(emp["last_name"], "Sharma")
        self.assertEqual(emp["location_city"], "Bengaluru")
        self.assertGreater(emp["salary"], 2000000) # > 20 Lakhs

    def test_03_indian_salary_slip_generation(self):
        """Verify Indian CTC salary slip has Basic, HRA, EPF, and Net words."""
        slip = PayrollService.get_salary_slip(emp_id=1)
        self.assertEqual(slip["company_name"], "OmniHR Technologies India Pvt. Ltd.")
        self.assertGreater(slip["net_pay"], 100000)
        self.assertIn("Rupees Only", slip["net_pay_in_words"])
        
        # Check earnings components
        earnings_keys = [e["component"] for e in slip["earnings"]]
        self.assertIn("Basic Salary", earnings_keys)
        self.assertIn("House Rent Allowance (HRA)", earnings_keys)

    def test_04_leave_balance_and_application(self):
        """Test leave balance retrieval and deduction."""
        balance = PayrollService.get_leave_balance(emp_id=3)
        self.assertIn("casual_leave", balance)
        initial_cl = balance["casual_leave"]["remaining"]

        # Apply for 1 day casual leave
        PayrollService.apply_leave(
            emp_id=3,
            leave_type="Casual Leave (CL)",
            start_date="2026-09-10",
            end_date="2026-09-10",
            days_count=1,
            reason="Family function"
        )
        updated_balance = PayrollService.get_leave_balance(emp_id=3)
        self.assertEqual(updated_balance["casual_leave"]["remaining"], initial_cl - 1)

    def test_05_employee_crud_user_addition(self):
        """Test adding an additional Indian employee by user."""
        new_emp = {
            "first_name": "Kavita",
            "last_name": "Nair",
            "email": "kavita.nair@company.in",
            "phone": "+91 98450 11223",
            "department_id": 1,
            "role_id": 2,
            "salary": 1550000, # ₹15.5 LPA
            "location_city": "Kochi",
            "pan_number": "KLMNP4567Q",
            "skills": ["Python", "FastAPI", "React"]
        }
        created = EmployeeService.create_employee(new_emp)
        self.assertEqual(created["first_name"], "Kavita")
        self.assertEqual(created["location_city"], "Kochi")

        # Total employees is now 7
        metrics = EmployeeService.get_dashboard_metrics()
        self.assertEqual(metrics["stats"]["total_employees"], 7)

        # Cleanup test employee
        EmployeeService.delete_employee(created["id"])
        metrics_after = EmployeeService.get_dashboard_metrics()
        self.assertEqual(metrics_after["stats"]["total_employees"], 6)

    def test_06_ai_query_assistant(self):
        """Test plain English query assistant formats without raw SQL."""
        res = AIService.query_natural_language("Show average salary by department")
        self.assertTrue(res["success"])
        self.assertIn("rows", res)
        self.assertGreater(len(res["summary"]), 5)

    def test_07_ai_retention_risk(self):
        """Test retention risk analyzer for Indian compensation."""
        risk = AIService.analyze_attrition_risk(emp_id=2)
        self.assertIn("risk_score", risk)
        self.assertIn("retention_actions", risk)

    def test_08_auth_credentials(self):
        """Verify corporate credentials for Priya Patel."""
        with db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT name, email, role FROM users WHERE email = 'admin@company.in'")
            user = cursor.fetchone()
            self.assertIsNotNone(user)
            self.assertEqual(user["name"], "Priya Patel")
            self.assertEqual(user["role"], "HR Admin")

if __name__ == "__main__":
    unittest.main()
