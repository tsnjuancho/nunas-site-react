import { config } from "../../../lib/config";
import { addDays, crc, formatDate, toIsoDate } from "../../../lib/format";

export const STATUSES = [
  "Por verificar",
  "En producción",
  "Listo para entrega",
  "Entregado",
  "Cancelado",
];

export const emptyCustomer = {
  customerName: "",
  phone: "",
  deliveryDate: "",
  notes: "",
};

export const minDeliveryDate = () => toIsoDate(addDays(new Date(), config.leadDays));

export const depositFor = (total) => Math.round(total * config.depositPercent / 100);

export const onlyDigits = (value) => String(value || "").replace(/\D/g, "");

export function validateCustomer(input) {
  const data = {
    customerName: String(input.customerName ?? "").trim(),
    phone: onlyDigits(input.phone),
    deliveryDate: String(input.deliveryDate ?? ""),
    notes: String(input.notes ?? "").trim(),
  };
  const errors = {};

  if (data.customerName.length < 2 || data.customerName.length > 100) errors.customerName = "Escriba su nombre.";
  if (data.phone.length < 8 || data.phone.length > 15) errors.phone = "Teléfono inválido.";
  if (!data.deliveryDate) errors.deliveryDate = "Escoja la fecha de entrega.";
  else if (data.deliveryDate < minDeliveryDate()) errors.deliveryDate = `La fecha mínima de entrega es ${formatDate(minDeliveryDate())}.`;
  if (data.notes.length > 500) errors.notes = "Máximo 500 caracteres.";

  return { data, errors, isValid: Object.keys(errors).length === 0 };
}

export function buildLines(cartItems, products) {
  const byId = Object.fromEntries(products.map((product) => [product.id, product]));
  return cartItems
    .filter((item) => byId[item.id])
    .map((item) => ({
      productId: item.id,
      name: byId[item.id].name,
      quantity: item.quantity,
      unitPrice: byId[item.id].price,
      subtotal: byId[item.id].price * item.quantity,
    }));
}

export const totalOf = (lines) => lines.reduce((sum, line) => sum + line.subtotal, 0);

export function buildWhatsappMessage(order) {
  const rows = [`Hola Nuna's! Acabo de hacer el pedido #${order.number} en la página`, ""];
  for (const line of order.items) {
    rows.push(`- ${line.quantity} x ${line.name} (${crc(line.subtotal)})`);
  }
  rows.push(
    "",
    `Total: ${crc(order.total)}`,
    `Adelanto (${config.depositPercent}%): ${crc(order.deposit)}`,
    `Saldo contra entrega: ${crc(order.total - order.deposit)}`,
    `Fecha de entrega: ${formatDate(order.deliveryDate)}`,
    `Nombre: ${order.customerName}`,
    `Teléfono: ${order.phone}`,
  );
  if (order.notes) rows.push(`Notas: ${order.notes}`);
  rows.push("", "El comprobante del adelanto ya quedó subido con el pedido.");
  return rows.join("\n");
}

export const whatsappUrl = (message, number = config.whatsappNumber) =>
  `https://wa.me/${number}?text=${encodeURIComponent(message)}`;

export const customerWhatsapp = (phone) => {
  const digits = onlyDigits(phone);
  return `https://wa.me/${digits.length === 8 ? "506" + digits : digits}`;
};
