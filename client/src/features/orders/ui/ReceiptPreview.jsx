import { useEffect, useState } from "react";
import { fetchComprobante } from "../../../services/comprobanteService";

export const ReceiptPreview = ({ filename, number, onReady }) => {
  const [image, setImage] = useState("");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let url = "";
    let active = true;
    fetchComprobante(filename).then((objectUrl) => {
      url = objectUrl;
      if (active) setImage(objectUrl);
      else URL.revokeObjectURL(objectUrl);
    }).catch((cause) => {
      if (active) setError(cause.message || "No fue posible cargar el comprobante.");
    });
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
  }, [filename, attempt]);

  const retry = () => {
    onReady(false);
    setImage("");
    setError("");
    setAttempt((value) => value + 1);
  };

  return (
    <>
      {image && !error && <a href={image} target="_blank" rel="noopener"><img className="comprobante" src={image} alt={`Comprobante del pedido #${number}`} onLoad={() => onReady(true)} onError={() => { onReady(false); setError("La imagen del comprobante no se pudo mostrar."); }} /></a>}
      {error && <><p className="form-error" role="alert">{error}</p><button className="btn btn-ghost" type="button" onClick={retry}>Reintentar comprobante</button></>}
      {!image && !error && <p className="muted">Cargando comprobante...</p>}
    </>
  );
};
