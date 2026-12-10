import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useCart } from "../../contexts/CartContext";
import { config } from "../../lib/config";
import { crc, formatDate } from "../../lib/format";
import { showToast } from "../../lib/alert";
import { productRepository } from "../products/repository/productRepository";
import { orderRepository } from "../orders/repository/orderRepository";
import { buildLines, buildWhatsappMessage, depositFor, emptyCustomer, minDeliveryDate, totalOf, validateCustomer, whatsappUrl } from "../orders/domain/order";
import { uploadComprobante } from "../../services/comprobanteService";

const PLACEHOLDER = "/img/placeholder.svg";
const MAX_FILE = 8 * 1024 * 1024;

export const CartPage = () => {
  const { items, setQuantity, remove, replace, clear } = useCart();
  const [form, setForm] = useState({ ...emptyCustomer, deliveryDate: minDeliveryDate() });
  const [errors, setErrors] = useState({});
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [formError, setFormError] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(null);
  const synced = useRef(false);

  const minDate = minDeliveryDate();

  useEffect(() => {
    if (synced.current) return;
    synced.current = true;
    productRepository.getActive()
      .then((products) => {
        const byId = Object.fromEntries(products.map((product) => [product.id, product]));
        const next = items
          .filter((item) => byId[item.id])
          .map((item) => ({ ...item, name: byId[item.id].name, price: byId[item.id].price, imageUrl: byId[item.id].imageUrl }));
        if (next.length !== items.length) showToast("Quitamos productos que ya no están disponibles");
        replace(next);
      })
      .catch((cause) => console.error(cause));
  }, [items, replace]);

  useEffect(() => {
    return () => { if (preview) URL.revokeObjectURL(preview); };
  }, [preview]);

  const selectFile = (selected) => {
    setFile(selected);
    setPreview(selected ? URL.createObjectURL(selected) : "");
  };

  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const deposit = depositFor(total);

  const change = ({ target }) => {
    const { name, value } = target;
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
    setFormError("");
  };

  const changeFile = ({ target }) => {
    const selected = target.files[0] ?? null;
    setFormError("");
    if (selected && !["image/jpeg", "image/png"].includes(selected.type)) {
      setFormError("El comprobante debe ser JPG o PNG.");
      target.value = "";
      selectFile(null);
      return;
    }
    if (selected && selected.size > MAX_FILE) {
      setFormError("El comprobante no puede pesar más de 8 MB.");
      target.value = "";
      selectFile(null);
      return;
    }
    selectFile(selected);
  };

  const submit = async (event) => {
    event.preventDefault();
    setFormError("");

    if (!items.length) return setFormError("Tu carrito está vacío.");

    const result = validateCustomer(form);
    setErrors(result.errors);
    if (!result.isValid) return;

    if (!file) return setFormError("Sube el comprobante del SINPE Móvil para enviar el pedido.");

    setSending(true);
    try {
      const products = await productRepository.getActive();
      const lines = buildLines(items, products);
      if (lines.length !== items.length) {
        throw new Error("Uno o más productos ya no están disponibles. Revisa tu carrito.");
      }

      const comprobante = await uploadComprobante(file);
      const orderTotal = totalOf(lines);
      const order = {
        ...result.data,
        items: lines,
        total: orderTotal,
        deposit: depositFor(orderTotal),
        comprobante,
      };

      const { number } = await orderRepository.create(order);
      const message = buildWhatsappMessage({ ...order, number });

      clear();
      selectFile(null);
      setDone({ number, url: whatsappUrl(message) });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (cause) {
      console.error(cause);
      setFormError(cause.message || "No pudimos crear el pedido.");
    } finally {
      setSending(false);
    }
  };

  const fieldClass = (name) => (errors[name] ? "is-invalid" : "");

  return (
    <section className="wrap checkout">
      <h1>Tu pedido</h1>

      <div className="checkout-grid">
        <div>
          {done ? (
            <section className="panel done" aria-live="polite">
              <h2>¡Pedido recibido!</h2>
              <p>Tu pedido <strong>#{done.number}</strong> quedó registrado por aprobar, con el comprobante del adelanto. Nuna's lo revisa y te confirma por WhatsApp.</p>
              <a className="btn btn-whatsapp" href={done.url} target="_blank" rel="noopener">Avisar por WhatsApp</a>
              <Link className="btn btn-ghost" to="/">Volver al catálogo</Link>
            </section>
          ) : items.length ? (
            <ul className="cart-list" role="list">
              {items.map((item) => (
                <li className="cart-item" key={item.id}>
                  <img
                    src={item.imageUrl || PLACEHOLDER}
                    alt=""
                    width="64"
                    height="64"
                    onError={(event) => { event.currentTarget.src = PLACEHOLDER; }}
                  />
                  <div>
                    <h3>{item.name}</h3>
                    <span className="muted small">{crc(item.price)} c/u</span>
                    <strong className="line-total">{crc(item.price * item.quantity)}</strong>
                    <div><button type="button" className="remove" onClick={() => remove(item.id)}>Quitar</button></div>
                  </div>
                  <div className="qty">
                    <button type="button" className="btn btn-ghost" onClick={() => setQuantity(item.id, item.quantity - 1)} aria-label="Restar uno">&minus;</button>
                    <input
                      type="number"
                      min="1"
                      max="50"
                      inputMode="numeric"
                      aria-label="Cantidad"
                      value={item.quantity}
                      onChange={(event) => setQuantity(item.id, event.target.value)}
                    />
                    <button type="button" className="btn btn-ghost" onClick={() => setQuantity(item.id, item.quantity + 1)} aria-label="Sumar uno">+</button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty">Tu carrito está vacío. <Link to="/">Ver postres</Link></p>
          )}
        </div>

        {!done && items.length > 0 && (
          <aside className="summary" aria-labelledby="resumen-titulo">
            <h2 id="resumen-titulo">Resumen</h2>
            <dl>
              <div><dt>Total</dt><dd>{crc(total)}</dd></div>
              <div className="highlight"><dt>Adelanto requerido ({config.depositPercent}%)</dt><dd>{crc(deposit)}</dd></div>
              <div><dt>Saldo contra entrega</dt><dd>{crc(total - deposit)}</dd></div>
            </dl>

            <form className="order-form" onSubmit={submit} noValidate>
              <label>Nombre
                <input name="customerName" className={fieldClass("customerName")} value={form.customerName} onChange={change} maxLength={100} autoComplete="name" />
                {errors.customerName && <small className="form-error">{errors.customerName}</small>}
              </label>
              <label>Teléfono
                <input name="phone" className={fieldClass("phone")} value={form.phone} onChange={change} inputMode="tel" placeholder="8888 8888" autoComplete="tel" />
                {errors.phone && <small className="form-error">{errors.phone}</small>}
              </label>
              <label>Fecha de entrega
                <input type="date" name="deliveryDate" className={fieldClass("deliveryDate")} min={minDate} value={form.deliveryDate} onChange={change} />
                <small className="muted">Las fechas antes del {formatDate(minDate)} no están disponibles ({config.leadDays} días de anticipación).</small>
                {errors.deliveryDate && <small className="form-error">{errors.deliveryDate}</small>}
              </label>
              <label>Notas (opcional)
                <textarea name="notes" rows="2" maxLength={500} value={form.notes} onChange={change} placeholder="Dedicatoria, alergias, hora preferida..." />
              </label>

              <div className="sinpe">
                <p className="sinpe-title">Paga el adelanto por SINPE Móvil</p>
                <p className="sinpe-amount">{crc(deposit)}</p>
                <p className="small">al <strong>{config.sinpeNumber}</strong> a nombre de <strong>{config.sinpeName}</strong></p>
              </div>
              <label>Comprobante del SINPE (JPG o PNG)
                <input type="file" accept="image/jpeg,image/png" onChange={changeFile} />
                <small className="muted">Una captura de pantalla de la transferencia sirve.</small>
              </label>
              {preview && <img className="comprobante-preview" src={preview} alt="Vista previa del comprobante" />}

              {formError && <p className="form-error" role="alert">{formError}</p>}
              <button className="btn btn-primary btn-block" type="submit" disabled={sending}>
                {sending ? "Enviando pedido..." : "Enviar pedido"}
              </button>
            </form>
          </aside>
        )}
      </div>
    </section>
  );
};
