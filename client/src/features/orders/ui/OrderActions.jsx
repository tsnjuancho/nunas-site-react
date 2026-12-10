import { useState } from "react";
import { crc } from "../../../lib/format";
import { showError, showSuccess } from "../../../lib/alert";
import { normalizeStatus, ORDER_STATUS } from "../domain/workflow";
import { orderRepository } from "../repository/orderRepository";

export const OrderActions = ({ order, receiptReady }) => {
  const [verified, setVerified] = useState(false);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const status = normalizeStatus(order.status);
  const pending = status === ORDER_STATUS.pending;
  const dispatch = status === ORDER_STATUS.dispatch;

  const changeStatus = async (nextStatus) => {
    if (saving || (nextStatus === ORDER_STATUS.dispatch && (!verified || !receiptReady))) return;
    setSaving(true);
    try {
      await orderRepository.transition(order.id, order.status, nextStatus, reason);
      await showSuccess(nextStatus === ORDER_STATUS.dispatch ? "Pago validado. Pedido en despacho" : nextStatus === ORDER_STATUS.cancelled ? "Pedido cancelado" : "Pedido entregado");
    } catch (cause) {
      showError(cause);
    } finally {
      setSaving(false);
    }
  };

  if (!pending && !dispatch) return <p className="muted">Este pedido está cerrado. Su información y su historial se conservan.</p>;

  return (
    <div className="stack" aria-busy={saving}>
      {pending && (
        <form className="stack" onSubmit={(event) => { event.preventDefault(); changeStatus(ORDER_STATUS.dispatch); }}>
          <label className="check">
            <input type="checkbox" checked={verified} onChange={(event) => setVerified(event.target.checked)} disabled={saving || !receiptReady} />
            Confirmé que el comprobante corresponde a este pedido y que se recibió el adelanto de {crc(order.deposit)}.
          </label>
          <button className="btn btn-primary" type="submit" disabled={saving || !verified || !receiptReady}>Validar SINPE y aprobar para despacho</button>
        </form>
      )}
      {dispatch && <button className="btn btn-primary" type="button" disabled={saving} onClick={() => changeStatus(ORDER_STATUS.delivered)}>Marcar como entregado</button>}
      <form className="stack" onSubmit={(event) => { event.preventDefault(); changeStatus(ORDER_STATUS.cancelled); }}>
        <label>Motivo de cancelación
          <textarea value={reason} onChange={(event) => setReason(event.target.value)} rows="2" required maxLength={500} disabled={saving} placeholder="Indica por qué se cancela el pedido" />
        </label>
        <button className="btn btn-danger" type="submit" disabled={saving || !reason.trim()}>Cancelar pedido</button>
      </form>
      {saving && <p className="muted" role="status">Guardando cambio...</p>}
    </div>
  );
};
