from fastapi import Header, HTTPException, status
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token

from .config import settings

_request = google_requests.Request()


def require_admin(authorization: str = Header(default="")) -> str:
    if not authorization.startswith("Bearer "):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "No autorizado")
    token = authorization.removeprefix("Bearer ").strip()
    try:
        claims = id_token.verify_firebase_token(token, _request, audience=settings.firebase_project_id)
    except Exception:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Token inválido")
    uid = claims.get("user_id") or claims.get("sub")
    if not uid or uid not in settings.admin_uids:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Sin permisos")
    return uid
