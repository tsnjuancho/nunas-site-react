import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { config } from "../../../lib/config";
import { crc, formatDate, formatTimestamp } from "../../../lib/format";
import { customerWhatsapp } from "../domain/order";
import { orderRepository } from "../repository/orderRepository";
import { OrderStatus } from "./OrderStatus";
import { OrderActions } from "./OrderActions";
import { OrderHistory } from "./OrderHistory";
import { ReceiptPreview } from "./ReceiptPreview";

const OrderDetail = ({ id }) => {
  const [order, setOrder] = useState(undefined);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [receiptReady, setReceiptReady] = useState(false);

  useEffect(() => {
    let active = true;
    const unsubscribe = orderRepository.subscribeOne(id, (item) => {
      if (active) { setOrder(item); setError(""); }
    }, (cause) => {
      if (!active) return;
      console.error(cause);
      setError("No fue posible leer el pedido. Revisa tu conexión y los permisos de tu cuenta.");
    });
    return () => { active = false; unsubscribe(); };
  }, [id, attempt]);

  if (error) return <section className="panel"><p className="form-error" role="alert">{error}</p><button className="btn btn-ghost" type="button" onClick={() => { setError(""); setOrder(undefined); setReceiptReady(false); setAttempt((value) => value + 1); }}>Reintentar</button></section>;
  if (order === undefined) return <p className="empty">Cargando pedido...</p>;
  if (order === null) return <p className="empty">Pedido no encontrado. <Link to="/admin/pedidos">Volver</Link></p>;

  return (
    <>
      <Link className="back" to="/admin/pedidos">&larr; Todos los pedidos</Link>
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
          <p><OrderStatus status={order.status} /></p>
          {order.paymentStatus === "Validado" && <p className="small">SINPE validado el {formatTimestamp(order.paymentReviewedAt)}.</p>}
          {order.cancelReason && <p className="note">Cancelación: {order.cancelReason}</p>}
          <OrderActions key={order.status} order={order} receiptReady={receiptReady} />
        </section>
      </div>
      <section className="panel">
        <h2>Comprobante de SINPE</h2>
        {order.comprobante ? (
          <>
            <p className="muted small">Adelanto esperado: {crc(order.deposit)}. Comprueba la referencia, el destinatario y la recepción del dinero antes de aprobar.</p>
            <ReceiptPreview key={order.comprobante} filename={order.comprobante} number={order.number} onReady={setReceiptReady} />
          </>
        ) : <p className="muted">Este pedido no tiene comprobante.</p>}
      </section>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Producto</th><th>Cantidad</th><th>Precio</th><th>Subtotal</th></tr></thead>
          <tbody>
            {(order.items || []).map((line) => (
              <tr key={line.productId}><td>{line.name}</td><td>{line.quantity}</td><td>{crc(line.unitPrice)}</td><td>{crc(line.subtotal)}</td></tr>
            ))}
          </tbody>
          <tfoot>
            <tr><th colSpan="3">Total</th><td>{crc(order.total)}</td></tr>
            <tr><th colSpan="3">Adelanto ({config.depositPercent}%)</th><td>{crc(order.deposit)}</td></tr>
            <tr><th colSpan="3">Saldo</th><td>{crc(order.total - order.deposit)}</td></tr>
          </tfoot>
        </table>
      </div>
      <OrderHistory order={order} />
    </>
  );
};

export const OrderDetailPage = () => {
  const { id } = useParams();
  return <OrderDetail key={id} id={id} />;
};
