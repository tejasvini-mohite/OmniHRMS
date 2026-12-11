import os
import shutil
from pathlib import Path

# Base Directories
BASE_DIR = Path(__file__).resolve().parent
DATABASE_DIR = BASE_DIR / "database"
STATIC_DIR = BASE_DIR / "static"
TEMPLATES_DIR = BASE_DIR / "templates"

is_serverless = bool(os.environ.get("VERCEL") or not os.access(str(BASE_DIR), os.W_OK))

if is_serverless:
    DATABASE_PATH = Path("/tmp") / "ems.db"
    BACKUP_DIR = Path("/tmp") / "backups"
    try:
        BACKUP_DIR.mkdir(parents=True, exist_ok=True)
        orig_db = DATABASE_DIR / "ems.db"
        if orig_db.exists() and not DATABASE_PATH.exists():
            shutil.copyfile(str(orig_db), str(DATABASE_PATH))
    except Exception:
        pass
else:
    DATABASE_PATH = DATABASE_DIR / "ems.db"
    BACKUP_DIR = DATABASE_DIR / "backups"
    try:
        DATABASE_DIR.mkdir(parents=True, exist_ok=True)
        BACKUP_DIR.mkdir(parents=True, exist_ok=True)
    except Exception:
        pass

class Config:
    SECRET_KEY = os.environ.get("SECRET_KEY", "ems-super-secret-key-2026-prod")
    DEBUG = os.environ.get("FLASK_DEBUG", "False").lower() in ("true", "1", "t")
    PORT = int(os.environ.get("PORT", 5050))
    HOST = os.environ.get("HOST", "127.0.0.1")
    
    # Database configuration
    DB_PATH = str(DATABASE_PATH)
    BACKUP_PATH = str(BACKUP_DIR)
    STATIC_DIR = str(STATIC_DIR)
    TEMPLATES_DIR = str(TEMPLATES_DIR)
    
    # AI Engine Configuration
    GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")
    GEMINI_MODEL = os.environ.get("GEMINI_MODEL", "gemini-1.5-flash")
