from urllib.parse import quote

import requests
from fastapi import Header, HTTPException, status
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token

from .config import settings

_request = google_requests.Request()


def require_admin(authorization: str = Header(default="")) -> str:
    if not authorization.startswith("Bearer "):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "No autorizado")
    if not settings.firebase_project_id:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Autenticación no configurada")
    token = authorization.removeprefix("Bearer ").strip()
    try:
        claims = id_token.verify_firebase_token(token, _request, audience=settings.firebase_project_id)
    except Exception:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Token inválido")
    uid = claims.get("user_id") or claims.get("sub")
    if not isinstance(uid, str) or not uid:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Sin permisos")

    # The user's ID token keeps this lookup subject to Firestore Security Rules.
    url = (
        "https://firestore.googleapis.com/v1/projects/"
        f"{quote(settings.firebase_project_id, safe='')}/databases/(default)/documents/admins/{quote(uid, safe='')}"
    )
    try:
        response = requests.get(url, headers={"Authorization": f"Bearer {token}"}, timeout=5)
        if response.status_code in (401, 403, 404):
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Sin permisos")
        response.raise_for_status()
        fields = response.json().get("fields", {})
    except (requests.RequestException, ValueError):
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "No fue posible verificar los permisos")
    role = fields.get("role", {"stringValue": "admin"}).get("stringValue")
    active = fields.get("active", {"booleanValue": True}).get("booleanValue")
    if role not in ("admin", "sysadmin") or active is not True:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Sin permisos")
    return uid
