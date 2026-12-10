import io
import uuid
from pathlib import Path

from fastapi import HTTPException, UploadFile, status
from PIL import Image, UnidentifiedImageError

from .config import settings

FORMATS = {"JPEG", "PNG"}


async def save_comprobante(archivo: UploadFile | None) -> str:
    if not archivo or not archivo.filename:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Falta el comprobante de SINPE Móvil")

    data = await archivo.read(settings.max_bytes + 1)
    if len(data) > settings.max_bytes:
        raise HTTPException(
            status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            f"El comprobante no puede pesar más de {settings.max_bytes // (1024 * 1024)} MB",
        )

    try:
        img = Image.open(io.BytesIO(data))
        img.verify()
        img = Image.open(io.BytesIO(data))
    except (UnidentifiedImageError, OSError):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "El archivo no es una imagen válida")

    if img.format not in FORMATS:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "El comprobante debe ser JPG o PNG")

    img = img.convert("RGB")
    img.thumbnail((1800, 1800))
    nombre = f"{uuid.uuid4().hex}.jpg"
    img.save(settings.comprobante_dir / nombre, "JPEG", quality=85)
    return nombre


def comprobante_path(nombre: str) -> Path | None:
    base = settings.comprobante_dir.resolve()
    ruta = (base / nombre).resolve()
    if ruta.parent != base or not ruta.is_file():
        return None
    return ruta
