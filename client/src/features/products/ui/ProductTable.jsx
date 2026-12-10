import { useState } from "react";
import { crc } from "../../../lib/format";

const Thumbnail = ({ url, name }) => {
  const [error, setError] = useState(false);
  return <img className="thumb" src={!url || error ? "/img/placeholder.svg" : url} alt={name} width="48" height="48" onError={() => setError(true)} />;
};

export const ProductTable = ({ products, categoryName, onEdit, onDelete, onToggle }) => {
  if (!products.length) return <p className="empty">No hay postres que coincidan con la búsqueda.</p>;

  return (
    <div className="table-wrap">
      <table className="table">
        <thead><tr><th>Imagen</th><th>Postre</th><th>Categoría</th><th>Precio</th><th>Visible</th><th>Acciones</th></tr></thead>
        <tbody>
          {products.map((product) => (
            <tr key={product.id} className={product.active ? "" : "is-hidden"}>
              <td><Thumbnail key={product.imageUrl} url={product.imageUrl} name={product.name} /></td>
              <td><strong>{product.name}</strong><br /><small className="muted clamp">{product.ingredients}</small></td>
              <td>{categoryName[product.categoryId] || "-"}</td>
              <td>{crc(product.price)}</td>
              <td><button className="btn btn-ghost" type="button" onClick={() => onToggle(product)}>{product.active ? "Sí, ocultar" : "No, mostrar"}</button></td>
              <td className="actions">
                <button className="btn btn-ghost" type="button" onClick={() => onEdit(product)}>Editar</button>
                <button className="btn btn-danger" type="button" onClick={() => onDelete(product)}>Eliminar</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
