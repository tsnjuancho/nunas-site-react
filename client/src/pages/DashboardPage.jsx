import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { addDays, crc, formatDate, toIsoDate } from "../lib/format";
import { useOrders } from "../features/orders/ui/useOrders";

import { normalizeStatus, ORDER_STATUS } from "../features/orders/domain/workflow";

const DAYS = 14;

export const DashboardPage = () => {
  const { orders, loading, error, retry } = useOrders();
  const [tip, setTip] = useState(null);

  const data = useMemo(() => {
    const today = toIsoDate(new Date());
    const monthPrefix = today.slice(0, 7);
    const valid = orders.filter((order) => [ORDER_STATUS.dispatch, ORDER_STATUS.delivered].includes(normalizeStatus(order.status)));
    const createdDay = (order) => (order.createdAt?.toDate ? toIsoDate(order.createdAt.toDate()) : "");

    const monthOrders = valid.filter((order) => createdDay(order).startsWith(monthPrefix));

    const days = Array.from({ length: DAYS }, (_, index) => toIsoDate(addDays(new Date(), index - DAYS + 1)));
    const sales = days.map((day) => {
      const dayOrders = valid.filter((order) => createdDay(order) === day);
      return { day, total: dayOrders.reduce((sum, order) => sum + order.total, 0), count: dayOrders.length };
    });

    const units = {};
    for (const order of monthOrders) {
      for (const line of order.items || []) {
        units[line.name] = (units[line.name] || 0) + line.quantity;
      }
    }
    const top = Object.entries(units)
      .map(([name, quantity]) => ({ name, quantity }))
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5);

    const limit = toIsoDate(addDays(new Date(), 7));
    const upcoming = valid
      .filter((order) => order.status !== "Entregado" && order.deliveryDate >= today && order.deliveryDate <= limit)
      .sort((a, b) => a.deliveryDate.localeCompare(b.deliveryDate));

    return {
      pending: orders.filter((order) => normalizeStatus(order.status) === ORDER_STATUS.pending).length,
      dispatch: orders.filter((order) => normalizeStatus(order.status) === ORDER_STATUS.dispatch).length,
      today: valid.filter((order) => order.deliveryDate === today).length,
      monthTotal: monthOrders.reduce((sum, order) => sum + order.total, 0),
      monthCount: monthOrders.length,
      sales,
      max: Math.max(...sales.map((sale) => sale.total), 1),
      top,
      upcoming,
    };
  }, [orders]);

  if (loading) return <p className="empty">Cargando...</p>;
  if (error) return <section className="panel"><p className="form-error" role="alert">{error}</p><button className="btn btn-ghost" type="button" onClick={retry}>Reintentar</button></section>;

  return (
    <>
      <h1>Resumen</h1>

      <div className="stats">
        <Link className="stat stat-link" to="/admin/pedidos?estado=Por aprobar">
          <span>{data.pending}</span>Por aprobar
        </Link>
        <Link className="stat stat-link" to="/admin/pedidos?estado=Despacho">
          <span>{data.dispatch}</span>Despacho
        </Link>
        <div className="stat"><span>{data.today}</span>Entregas hoy</div>
        <div className="stat"><span>{crc(data.monthTotal)}</span>Ventas del mes ({data.monthCount} pedidos)</div>
      </div>

      <section className="panel">
        <h2>Ventas de los últimos {DAYS} días</h2>
        <div className="sales-bars" onPointerLeave={() => setTip(null)}>
          {data.sales.map((sale) => (
            <div
              key={sale.day}
              className="sales-slot"
              onPointerEnter={() => setTip(sale)}
              title={`${formatDate(sale.day)}: ${crc(sale.total)}`}
            >
              <span className="sales-bar" style={{ height: `${(sale.total / data.max) * 100}%` }} />
              <span className="sales-label">{sale.day.slice(8, 10)}/{sale.day.slice(5, 7)}</span>
            </div>
          ))}
        </div>
        <p className="muted small">
          {tip
            ? `${formatDate(tip.day)}: ${crc(tip.total)} (${tip.count} pedido${tip.count === 1 ? "" : "s"})`
            : `Máximo del periodo: ${crc(data.max === 1 ? 0 : data.max)}`}
        </p>
      </section>

      <div className="detail-grid">
        <section className="panel">
          <h2>Más vendidos del mes</h2>
          {data.top.length ? (
            <ul className="ranking" role="list">
              {data.top.map((item) => (
                <li key={item.name}>
                  <span className="ranking-name">{item.name}</span>
                  <span className="ranking-bar"><span style={{ width: `${(item.quantity / data.top[0].quantity) * 100}%` }} /></span>
                  <span className="ranking-value">{item.quantity} u.</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">Todavía no hay ventas este mes.</p>
          )}
        </section>

        <section className="panel">
          <h2>Próximas entregas (7 días)</h2>
          {data.upcoming.length ? (
            <ul className="upcoming" role="list">
              {data.upcoming.map((order) => (
                <li key={order.id}>
                  <Link to={`/admin/pedidos/${order.id}`}>#{order.number} {order.customerName}</Link>
                  <span className="muted small">{formatDate(order.deliveryDate).slice(0, 5)} · {normalizeStatus(order.status)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">No hay entregas en los próximos 7 días.</p>
          )}
        </section>
      </div>
    </>
  );
};
