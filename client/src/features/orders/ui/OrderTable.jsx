import { Link } from "react-router-dom";
import { crc, formatDate } from "../../../lib/format";
import { normalizeStatus, ORDER_STATUS } from "../domain/workflow";
import { OrderStatus } from "./OrderStatus";

export const OrderTable = ({ orders }) => (
  <div className="table-wrap">
    <table className="table">
      <thead>
        <tr><th>#</th><th>Entrega</th><th>Cliente</th><th>Total</th><th>Adelanto</th><th>Estado</th><th>Acciones</th></tr>
      </thead>
      <tbody>
        {orders.map((order) => (
          <tr key={order.id}>
            <td><Link to={`/admin/pedidos/${order.id}`}>#{order.number}</Link></td>
            <td>{formatDate(order.deliveryDate)}</td>
            <td>{order.customerName}<br /><small className="muted">{order.phone}</small></td>
            <td>{crc(order.total)}</td>
            <td>{crc(order.deposit)}<br /><small className="muted">{order.paymentStatus === "Validado" ? "Pago validado" : normalizeStatus(order.status) === ORDER_STATUS.pending ? "Por revisar" : "Sin validación registrada"}</small></td>
            <td><OrderStatus status={order.status} /></td>
            <td><Link className="btn btn-ghost" to={`/admin/pedidos/${order.id}`}>{normalizeStatus(order.status) === ORDER_STATUS.pending ? "Revisar pago" : "Ver pedido"}</Link></td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
