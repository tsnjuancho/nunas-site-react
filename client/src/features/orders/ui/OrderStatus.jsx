import { normalizeStatus, ORDER_STATUS } from "../domain/workflow";

export const OrderStatus = ({ status }) => {
  const normalized = normalizeStatus(status);
  const key = Object.keys(ORDER_STATUS).find((name) => ORDER_STATUS[name] === normalized) || "pending";
  return <span className={`order-status order-status-${key}`}>{normalized}</span>;
};
