import ipaddress
import logging
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, File, HTTPException, Request, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

from .auth import require_admin
from .config import settings
from .limiter import RateLimiter
from .storage import comprobante_path, save_comprobante

log = logging.getLogger("nunas")
logging.basicConfig(level=logging.INFO)

uploads_limiter = RateLimiter(settings.uploads_per_window, settings.window_seconds)


@asynccontextmanager
async def lifespan(_: FastAPI):
    settings.comprobante_dir.mkdir(parents=True, exist_ok=True)
    if not settings.firebase_project_id:
        log.warning("FIREBASE_PROJECT_ID está vacío, el panel no podrá ver comprobantes")
    if not settings.admin_uids:
        log.warning("ADMIN_UIDS está vacío, ningún usuario puede ver comprobantes")
    yield


app = FastAPI(title="Nuna's comprobantes", lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_methods=["GET", "POST"],
    allow_headers=["Authorization"],
)


@app.get("/health", include_in_schema=False)
def health(request: Request):
    host = request.client.host if request.client else ""
    try:
        ip = ipaddress.ip_address(host)
        interna = ip.is_private or ip.is_loopback
    except ValueError:
        interna = False
    if not interna:
        raise HTTPException(status.HTTP_404_NOT_FOUND)
    return {"status": "ok"}


@app.post("/api/comprobantes")
async def upload(request: Request, comprobante: UploadFile = File(...)):
    uploads_limiter.check(request)
    archivo = await save_comprobante(comprobante)
    log.info("Comprobante guardado: %s", archivo)
    return {"archivo": archivo}


@app.get("/api/comprobantes/{nombre}")
def download(nombre: str, _: str = Depends(require_admin)):
    ruta = comprobante_path(nombre)
    if not ruta:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Comprobante no encontrado")
    return FileResponse(ruta, media_type="image/jpeg", headers={"Cache-Control": "private, no-store"})
