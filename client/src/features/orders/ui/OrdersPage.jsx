import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { normalizeStatus, STATUSES } from "../domain/workflow";
import { useOrders } from "./useOrders";
import { OrderTable } from "./OrderTable";

export const OrdersPage = () => {
  const { orders, loading, error, retry } = useOrders();
  const [params, setParams] = useSearchParams();
  const status = normalizeStatus(params.get("estado") || "");
  const from = params.get("desde") || "";
  const search = params.get("buscar") || "";

  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    return orders
      .filter((order) => !status || normalizeStatus(order.status) === status)
      .filter((order) => !from || order.deliveryDate >= from)
      .filter((order) => !term || `${order.number} ${order.customerName} ${order.phone}`.toLocaleLowerCase().includes(term))
      .sort((a, b) => (a.deliveryDate || "").localeCompare(b.deliveryDate || ""));
  }, [orders, status, from, search]);

  const setFilter = (name, value) => {
    const next = Object.fromEntries(params);
    if (value) next[name] = value;
    else delete next[name];
    setParams(next, { replace: true });
  };

  return (
    <>
      <h1>Pedidos</h1>
      <p className="muted">Revisa los pagos pendientes y consulta todos los pedidos, incluidos los entregados y cancelados.</p>
      {loading ? <p className="empty">Cargando pedidos...</p> : error ? (
        <section className="panel">
          <p className="form-error" role="alert">{error}</p>
          <button className="btn btn-ghost" type="button" onClick={retry}>Reintentar</button>
        </section>
      ) : (
        <>
          <div className="order-filters" role="group" aria-label="Filtrar pedidos por estado">
            {["", ...STATUSES].map((item) => (
              <button type="button" key={item} className={`btn ${status === item ? "btn-primary" : "btn-ghost"}`} aria-pressed={status === item} onClick={() => setFilter("estado", item)}>
                {item || "Todos"} ({item ? orders.filter((order) => normalizeStatus(order.status) === item).length : orders.length})
              </button>
            ))}
          </div>
          <div className="toolbar">
            <label>Buscar pedido
              <input type="search" value={search} onChange={(event) => setFilter("buscar", event.target.value)} placeholder="Número, cliente o teléfono" />
            </label>
            <label>Entrega desde
              <input type="date" value={from} onChange={(event) => setFilter("desde", event.target.value)} />
            </label>
          </div>
          {filtered.length ? <OrderTable orders={filtered} /> : <p className="empty">{orders.length ? "No hay pedidos con esos filtros." : "Todavía no hay pedidos registrados."}</p>}
        </>
      )}
    </>
  );
};
