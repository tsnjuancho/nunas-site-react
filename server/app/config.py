import os
from pathlib import Path


class Settings:
    comprobante_dir = Path(os.getenv("COMPROBANTE_DIR", "/data/comprobantes"))
    firebase_project_id = os.getenv("FIREBASE_PROJECT_ID", "")
    admin_uids = {uid.strip() for uid in os.getenv("ADMIN_UIDS", "").split(",") if uid.strip()}
    allowed_origins = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", "http://localhost:5173").split(",") if o.strip()]
    max_bytes = int(os.getenv("MAX_COMPROBANTE_MB", "8")) * 1024 * 1024
    uploads_per_window = int(os.getenv("UPLOADS_PER_WINDOW", "5"))
    window_seconds = int(os.getenv("WINDOW_SECONDS", "600"))


settings = Settings()
