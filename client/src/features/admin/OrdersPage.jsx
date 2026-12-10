import { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { crc, formatDate } from "../../lib/format";
import { showError } from "../../lib/alert";
import { STATUSES } from "../orders/domain/order";
import { orderRepository } from "../orders/repository/orderRepository";
import { useOrders } from "./useOrders";

export const OrdersPage = () => {
  const { orders, loading, error } = useOrders();
  const [params, setParams] = useSearchParams();

  const status = params.get("estado") || "";
  const from = params.get("desde") || "";

  const filtered = useMemo(
    () => orders
      .filter((order) => !status || order.status === status)
      .filter((order) => !from || order.deliveryDate >= from)
      .sort((a, b) => a.deliveryDate.localeCompare(b.deliveryDate)),
    [orders, status, from],
  );

  const setFilter = (name, value) => {
    const next = Object.fromEntries(params);
    if (value) next[name] = value;
    else delete next[name];
    setParams(next);
  };

  const changeStatus = async (order, value) => {
    try {
      await orderRepository.updateStatus(order.id, value);
    } catch (cause) {
      showError(cause, "No fue posible actualizar el estado.");
    }
  };

  if (loading) return <p className="empty">Cargando...</p>;

  return (
    <>
      <h1>Pedidos</h1>
      {error && <p className="form-error" role="alert">{error}</p>}

      <div className="toolbar">
        <label>Estado
          <select value={status} onChange={(event) => setFilter("estado", event.target.value)}>
            <option value="">Todos</option>
            {STATUSES.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <label>Entrega desde
          <input type="date" value={from} onChange={(event) => setFilter("desde", event.target.value)} />
        </label>
      </div>

      {filtered.length ? (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>#</th><th>Entrega</th><th>Cliente</th><th>Total</th><th>Adelanto</th><th>Estado</th></tr>
            </thead>
            <tbody>
              {filtered.map((order) => (
                <tr key={order.id}>
                  <td><Link to={`/admin/pedidos/${order.id}`}>#{order.number}</Link></td>
                  <td>{formatDate(order.deliveryDate)}</td>
                  <td>{order.customerName}<br /><small className="muted">{order.phone}</small></td>
                  <td>{crc(order.total)}</td>
                  <td>{crc(order.deposit)}</td>
                  <td>
                    <select
                      value={order.status}
                      onChange={(event) => changeStatus(order, event.target.value)}
                      aria-label={`Estado del pedido ${order.number}`}
                      className={`status status-${STATUSES.indexOf(order.status)}`}
                    >
                      {STATUSES.map((item) => <option key={item}>{item}</option>)}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="empty">No hay pedidos con esos filtros.</p>
      )}
    </>
  );
};
