import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { config } from "../../lib/config";
import { crc, formatDate, formatTimestamp } from "../../lib/format";
import { showError, showSuccess } from "../../lib/alert";
import { STATUSES, customerWhatsapp } from "../orders/domain/order";
import { orderRepository } from "../orders/repository/orderRepository";
import { fetchComprobante } from "../../services/comprobanteService";

export const OrderDetailPage = () => {
  const { id } = useParams();
  const [order, setOrder] = useState(undefined);
  const [status, setStatus] = useState("");
  const [image, setImage] = useState("");
  const [imageError, setImageError] = useState("");

  useEffect(() => {
    return orderRepository.subscribeOne(
      id,
      (item) => {
        setOrder(item);
        if (item) setStatus(item.status);
      },
      (cause) => {
        console.error(cause);
        setOrder(null);
      },
    );
  }, [id]);

  const comprobante = order?.comprobante;

  useEffect(() => {
    if (!comprobante) return undefined;
    let url = "";
    let active = true;
    fetchComprobante(comprobante)
      .then((objectUrl) => {
        url = objectUrl;
        if (active) setImage(objectUrl);
        else URL.revokeObjectURL(objectUrl);
      })
      .catch((cause) => {
        if (active) setImageError(cause.message);
      });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [comprobante]);

  if (order === undefined) return <p className="empty">Cargando...</p>;
  if (order === null) return <p className="empty">Pedido no encontrado. <Link to="/admin/pedidos">Volver</Link></p>;

  const saveStatus = async (event) => {
    event.preventDefault();
    try {
      await orderRepository.updateStatus(order.id, status);
      await showSuccess("Estado actualizado");
    } catch (cause) {
      showError(cause, "No fue posible actualizar el estado.");
    }
  };

  return (
    <>
      <Link className="back" to="/admin/pedidos">&larr; Pedidos</Link>
      <h1>Pedido #{order.number}</h1>

      <div className="detail-grid">
        <section className="panel">
          <h2>Cliente</h2>
          <p><strong>{order.customerName}</strong></p>
          <p><a href={customerWhatsapp(order.phone)} target="_blank" rel="noopener">{order.phone} (WhatsApp)</a></p>
          <p>Entrega: <strong>{formatDate(order.deliveryDate)}</strong></p>
          <p className="muted small">Creado: {formatTimestamp(order.createdAt)}</p>
          {order.notes && <p className="note">{order.notes}</p>}
        </section>

        <section className="panel">
          <h2>Estado</h2>
          <form className="stack" onSubmit={saveStatus}>
            <select value={status} onChange={(event) => setStatus(event.target.value)}>
              {STATUSES.map((item) => <option key={item}>{item}</option>)}
            </select>
            <button className="btn btn-primary" type="submit">Actualizar estado</button>
          </form>
        </section>
      </div>

      <section className="panel">
        <h2>Comprobante de SINPE</h2>
        {order.comprobante ? (
          <>
            <p className="muted small">Revisa que el monto sea {crc(order.deposit)} antes de pasar el pedido a producción.</p>
            {image && (
              <a href={image} target="_blank" rel="noopener">
                <img className="comprobante" src={image} alt={`Comprobante del pedido #${order.number}`} />
              </a>
            )}
            {imageError && <p className="form-error">{imageError}</p>}
            {!image && !imageError && <p className="muted">Cargando comprobante...</p>}
          </>
        ) : (
          <p className="muted">Este pedido no tiene comprobante.</p>
        )}
      </section>

      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Producto</th><th>Cantidad</th><th>Precio</th><th>Subtotal</th></tr></thead>
          <tbody>
            {(order.items || []).map((line) => (
              <tr key={line.productId}>
                <td>{line.name}</td><td>{line.quantity}</td><td>{crc(line.unitPrice)}</td><td>{crc(line.subtotal)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr><th colSpan="3">Total</th><td>{crc(order.total)}</td></tr>
            <tr><th colSpan="3">Adelanto ({config.depositPercent}%)</th><td>{crc(order.deposit)}</td></tr>
            <tr><th colSpan="3">Saldo</th><td>{crc(order.total - order.deposit)}</td></tr>
          </tfoot>
        </table>
      </div>
    </>
  );
};
