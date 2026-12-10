export const ORDER_STATUS = {
  pending: "Por aprobar",
  dispatch: "Despacho",
  delivered: "Entregado",
  cancelled: "Cancelado",
};

export const STATUSES = Object.values(ORDER_STATUS);

export function normalizeStatus(status) {
  if (status === "Por verificar") return ORDER_STATUS.pending;
  if (["En producción", "Listo para entrega"].includes(status)) return ORDER_STATUS.dispatch;
  return status;
}

export function validateTransition(order, nextStatus, reason = "") {
  const current = normalizeStatus(order.status);
  const note = String(reason).trim();
  const approving = current === ORDER_STATUS.pending && nextStatus === ORDER_STATUS.dispatch;
  const cancelling = [ORDER_STATUS.pending, ORDER_STATUS.dispatch].includes(current)
    && nextStatus === ORDER_STATUS.cancelled;
  const delivering = current === ORDER_STATUS.dispatch && nextStatus === ORDER_STATUS.delivered;

  if (!approving && !cancelling && !delivering) {
    throw new Error("Ese cambio de estado no está permitido. Actualiza el pedido y revisa su estado.");
  }
  if (approving && !order.comprobante) throw new Error("El pedido no tiene comprobante para validar.");
  if (cancelling && (!note || note.length > 500)) {
    throw new Error("Indica el motivo de cancelación (máximo 500 caracteres).");
  }

  return { status: nextStatus, reason: cancelling ? note : "", approving };
}
