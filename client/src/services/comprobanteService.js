import { auth } from "../lib/firebase";
import { config } from "../lib/config";

export const uploadComprobante = async (file) => {
    const body = new FormData();
    body.append("comprobante", file);

    const response = await fetch(`${config.comprobantesUrl}/api/comprobantes`, { method: "POST", body });
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(typeof data.detail === "string" ? data.detail : "No pudimos subir el comprobante.");
    }

    return data.archivo;
};

export const fetchComprobante = async (archivo) => {
    const token = await auth.currentUser?.getIdToken();

    const response = await fetch(`${config.comprobantesUrl}/api/comprobantes/${encodeURIComponent(archivo)}`, {
        headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
        throw new Error("No se pudo cargar el comprobante.");
    }

    return URL.createObjectURL(await response.blob());
};
