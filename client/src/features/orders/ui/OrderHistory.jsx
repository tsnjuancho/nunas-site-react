import { useEffect, useState } from "react";
import { formatTimestamp } from "../../../lib/format";
import { normalizeStatus } from "../domain/workflow";
import { orderRepository } from "../repository/orderRepository";

export const OrderHistory = ({ order }) => {
  const [events, setEvents] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const unsubscribe = orderRepository.subscribeHistory(order.id, (items) => {
      if (!active) return;
      setEvents(items);
      setLoading(false);
      setError("");
    }, (cause) => {
      if (!active) return;
      console.error(cause);
      setLoading(false);
      setError("No fue posible leer el historial del pedido.");
    });
    return () => { active = false; unsubscribe(); };
  }, [order.id, attempt]);

  return (
    <section className="panel">
      <h2>Historial del pedido</h2>
      {loading ? <p className="muted">Cargando historial...</p> : error ? (
        <>
          <p className="form-error" role="alert">{error}</p>
          <button className="btn btn-ghost" type="button" onClick={() => { setLoading(true); setError(""); setAttempt((value) => value + 1); }}>Reintentar historial</button>
        </>
      ) : (
        <ol className="order-history">
          {events.map((event) => (
            <li key={event.id}>
              <strong>{normalizeStatus(event.fromStatus)} → {normalizeStatus(event.toStatus)}</strong>
              <p className="small">{formatTimestamp(event.createdAt)}</p>
              <p className="small">Administrador: <strong>{event.actorEmail || event.actorUid}</strong></p>
              {event.actorEmail && <p className="muted small">UID: {event.actorUid}</p>}
              {event.reason && <p className="note">{event.reason}</p>}
            </li>
          ))}
          <li><strong>Pedido registrado</strong><p className="small">{formatTimestamp(order.createdAt)}</p></li>
        </ol>
      )}
    </section>
  );
};
