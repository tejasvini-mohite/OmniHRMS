import sqlite3
import shutil
import time
import os
import json
from datetime import datetime
from pathlib import Path
from config import Config

from contextlib import contextmanager

def dict_factory(cursor, row):
    """Convert SQLite row to dictionary."""
    d = {}
    for idx, col in enumerate(cursor.description):
        d[col[0]] = row[idx]
    return d

class DatabaseManager:
    def __init__(self, db_path=None):
        self.db_path = db_path or Config.DB_PATH

    @contextmanager
    def get_connection(self):
        """Create a new SQLite connection with foreign keys and row factory, automatically closed upon exit."""
        conn = sqlite3.connect(self.db_path, timeout=20.0)
        conn.execute("PRAGMA foreign_keys = ON;")
        conn.row_factory = dict_factory
        try:
            yield conn
        finally:
            conn.close()

    def init_db(self):
        """Initialize database tables from schema.sql."""
        schema_file = Path(__file__).resolve().parent / "schema.sql"
        with open(schema_file, "r", encoding="utf-8") as f:
            schema_sql = f.read()

        conn = sqlite3.connect(self.db_path)
        try:
            conn.executescript(schema_sql)
            conn.commit()
        finally:
            conn.close()
            
        self.log_audit(action="INIT_DB", details="Database schema initialized successfully")
        return True

    def log_audit(self, action, table_name=None, record_id=None, details=None, user="Admin"):
        """Log a database or system event into audit_logs table."""
        try:
            conn = sqlite3.connect(self.db_path)
            try:
                conn.execute(
                    """INSERT INTO audit_logs (action, table_name, record_id, user_identity, details)
                       VALUES (?, ?, ?, ?, ?)""",
                    (action, table_name, record_id, user, str(details) if details else None)
                )
                conn.commit()
            finally:
                conn.close()
        except Exception as e:
            print(f"[Audit Log Warning] Could not write audit log: {e}")

    def execute_raw_sql(self, sql_statement, params=None, user="Admin", allow_ddl=False):
        """
        Execute raw SQL from the DBMS Interactive Console.
        Returns execution statistics, columns, and rows.
        """
        sql_statement = sql_statement.strip()
        if not sql_statement:
            raise ValueError("SQL query is empty.")

        # Disallow dangerous operations unless explicitly allowed
        first_word = sql_statement.split()[0].upper()
        if first_word in ("DROP", "ALTER", "ATTACH", "DETACH") and not allow_ddl:
            raise PermissionError(f"DDL statement '{first_word}' requires explicit administrator confirmation.")

        start_time = time.perf_counter()
        with self.get_connection() as conn:
            cursor = conn.cursor()
            
            # If multiple statements are provided, executescript might be needed, but for console execute single query or transaction
            cursor.execute(sql_statement, params or ())
            execution_time_ms = round((time.perf_counter() - start_time) * 1000, 2)
            
            is_select = cursor.description is not None
            if is_select:
                columns = [col[0] for col in cursor.description]
                rows = cursor.fetchall()
                row_count = len(rows)
            else:
                conn.commit()
                columns = []
                rows = []
                row_count = cursor.rowcount

            # Explain query plan for SELECT
            explain_plan = []
            if is_select and first_word == "SELECT":
                try:
                    exp_cursor = conn.cursor()
                    exp_cursor.execute(f"EXPLAIN QUERY PLAN {sql_statement}", params or ())
                    explain_plan = exp_cursor.fetchall()
                except Exception:
                    explain_plan = []

            # Audit write operations
            if not is_select:
                self.log_audit(
                    action="EXECUTE_SQL",
                    details=f"Query: {sql_statement[:150]}... | Affected rows: {row_count}",
                    user=user
                )

            return {
                "success": True,
                "columns": columns,
                "rows": rows,
                "row_count": row_count,
                "execution_time_ms": execution_time_ms,
                "is_select": is_select,
                "explain_plan": explain_plan
            }

    def get_database_overview(self):
        """Retrieve overview of tables, rows, indexes, and database file size."""
        db_file = Path(self.db_path)
        file_size_kb = round(db_file.stat().st_size / 1024, 2) if db_file.exists() else 0.0

        with self.get_connection() as conn:
            cursor = conn.cursor()
            # Get list of all user tables
            cursor.execute("""
                SELECT name FROM sqlite_master 
                WHERE type='table' AND name NOT LIKE 'sqlite_%'
                ORDER BY name;
            """)
            tables = [row["name"] for row in cursor.fetchall()]
            
            table_stats = []
            total_records = 0
            for table in tables:
                cursor.execute(f"SELECT COUNT(*) as count FROM {table};")
                count = cursor.fetchone()["count"]
                total_records += count
                
                # Get column count
                cursor.execute(f"PRAGMA table_info({table});")
                col_count = len(cursor.fetchall())
                
                table_stats.append({
                    "table_name": table,
                    "record_count": count,
                    "column_count": col_count
                })

            # Get indexes
            cursor.execute("""
                SELECT name, tbl_name FROM sqlite_master 
                WHERE type='index' AND name NOT LIKE 'sqlite_%'
                ORDER BY tbl_name;
            """)
            indexes = cursor.fetchall()

        return {
            "database_name": db_file.name,
            "database_size_kb": file_size_kb,
            "total_tables": len(tables),
            "total_records": total_records,
            "table_stats": table_stats,
            "total_indexes": len(indexes),
            "indexes": indexes
        }

    def get_table_schema(self, table_name):
        """Get column specifications, primary keys, foreign keys, and indexes for a table."""
        # Sanitize table_name against sqlite_master
        with self.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name=?;", (table_name,))
            if not cursor.fetchone():
                raise ValueError(f"Table '{table_name}' does not exist.")

            # Columns
            cursor.execute(f"PRAGMA table_info({table_name});")
            columns = cursor.fetchall()

            # Foreign Keys
            cursor.execute(f"PRAGMA foreign_key_list({table_name});")
            foreign_keys = cursor.fetchall()

            # Indexes
            cursor.execute(f"PRAGMA index_list({table_name});")
            indexes = cursor.fetchall()

            # Sample 5 rows
            cursor.execute(f"SELECT * FROM {table_name} LIMIT 5;")
            sample_rows = cursor.fetchall()

        return {
            "table_name": table_name,
            "columns": columns,
            "foreign_keys": foreign_keys,
            "indexes": indexes,
            "sample_rows": sample_rows
        }

    def create_backup(self):
        """Create a timestamped copy of the database."""
        if not os.path.exists(self.db_path):
            raise FileNotFoundError("Database file does not exist to back up.")

        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        backup_filename = f"ems_backup_{timestamp}.sqlite.bak"
        backup_file_path = os.path.join(Config.BACKUP_PATH, backup_filename)

        # Use SQLite backup API for lock-safe online snapshot
        src_conn = sqlite3.connect(self.db_path)
        dest_conn = sqlite3.connect(backup_file_path)
        with dest_conn:
            src_conn.backup(dest_conn)
        src_conn.close()
        dest_conn.close()

        file_size_kb = round(os.path.getsize(backup_file_path) / 1024, 2)
        self.log_audit(action="BACKUP", details=f"Created backup: {backup_filename} ({file_size_kb} KB)")

        return {
            "backup_name": backup_filename,
            "file_size_kb": file_size_kb,
            "created_at": datetime.now().isoformat()
        }

    def list_backups(self):
        """List all existing database backups."""
        backup_dir = Path(Config.BACKUP_PATH)
        if not backup_dir.exists():
            return []

        backups = []
        for file in sorted(backup_dir.glob("*.bak"), reverse=True):
            backups.append({
                "filename": file.name,
                "size_kb": round(file.stat().st_size / 1024, 2),
                "created_at": datetime.fromtimestamp(file.stat().st_mtime).strftime("%Y-%m-%d %H:%M:%S")
            })
        return backups

    def restore_backup(self, backup_filename):
        """Restore database from an existing backup file."""
        backup_file_path = os.path.join(Config.BACKUP_PATH, backup_filename)
        if not os.path.exists(backup_file_path):
            raise FileNotFoundError(f"Backup '{backup_filename}' not found.")

        # Safety: Take a pre-restore backup first
        self.create_backup()

        # Copy backup file over active database file
        shutil.copy2(backup_file_path, self.db_path)
        self.log_audit(action="RESTORE", details=f"Restored database from {backup_filename}")
        return True

    def get_audit_logs(self, limit=100):
        """Fetch latest audit events."""
        with self.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(
                "SELECT * FROM audit_logs ORDER BY timestamp DESC LIMIT ?;",
                (limit,)
            )
            return cursor.fetchall()

# Global database manager instance
db = DatabaseManager()
