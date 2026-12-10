import { useState } from "react";

export const ImagePreview = ({ url, alt }) => {
  const [error, setError] = useState(false);
  const value = (url || "").trim();

  if (!value || error) {
    return <div className="img-empty">{error ? "No se pudo cargar la imagen" : "Sin imagen"}</div>;
  }

  return <img src={value} alt={alt} className="img-preview" onError={() => setError(true)} />;
};
