import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useCart } from "../../contexts/CartContext";
import { config } from "../../lib/config";
import { crc } from "../../lib/format";
import { showToast } from "../../lib/alert";
import { ingredientList } from "../products/domain/product";
import { productRepository } from "../products/repository/productRepository";
import { NotFoundPage } from "../../pages/NotFoundPage";

const PLACEHOLDER = "/img/placeholder.svg";

export const ProductDetailPage = () => {
  const { id } = useParams();
  const { add } = useCart();
  const [product, setProduct] = useState(undefined);
  const [mainImage, setMainImage] = useState("");
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    let active = true;
    productRepository.getById(id)
      .then((item) => {
        if (!active) return;
        const visible = item?.active ? item : null;
        setProduct(visible);
        setMainImage(visible?.imageUrl || PLACEHOLDER);
      })
      .catch((cause) => {
        console.error(cause);
        if (active) setProduct(null);
      });
    return () => { active = false; };
  }, [id]);

  if (product === undefined) return <p className="wrap empty">Cargando...</p>;
  if (product === null) return <NotFoundPage message="Producto no encontrado." />;

  const changeQuantity = (value) => setQuantity(Math.max(1, Math.min(Number(value) || 1, 50)));

  const addToCart = () => {
    add(product, quantity);
    showToast(`${quantity} x ${product.name} agregado al carrito`);
  };

  const ingredients = ingredientList(product.ingredients);

  return (
    <article className="wrap product">
      <Link className="back" to="/">&larr; Volver al catálogo</Link>
      <div className="product-grid">
        <div className="gallery">
          <img
            className="product-img"
            src={mainImage}
            alt={product.name}
            width="600"
            height="600"
            onError={(event) => { event.currentTarget.src = PLACEHOLDER; }}
          />
          {product.imageDetailUrl && (
            <div className="thumbs">
              {[product.imageUrl, product.imageDetailUrl].map((url, index) => (
                <button
                  key={url}
                  type="button"
                  className={`thumb-btn ${mainImage === url ? "active" : ""}`}
                  onClick={() => setMainImage(url)}
                  aria-label={index === 0 ? "Ver foto completa" : "Ver por dentro"}
                >
                  <img src={url} alt="" width="72" height="72" />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="product-info">
          <h1>{product.name}</h1>
          <p className="price big">{crc(product.price)}</p>
          {ingredients.length > 0 && (
            <>
              <h2 className="h-small">Composición</h2>
              <ul className="ingredients">
                {ingredients.map((part) => <li key={part}>{part}</li>)}
              </ul>
            </>
          )}
          <div className="qty-row">
            <label htmlFor="cantidad">Cantidad</label>
            <div className="qty">
              <button type="button" className="btn btn-ghost" onClick={() => changeQuantity(quantity - 1)} aria-label="Restar uno">&minus;</button>
              <input
                id="cantidad"
                type="number"
                min="1"
                max="50"
                inputMode="numeric"
                value={quantity}
                onChange={(event) => changeQuantity(event.target.value)}
              />
              <button type="button" className="btn btn-ghost" onClick={() => changeQuantity(quantity + 1)} aria-label="Sumar uno">+</button>
            </div>
          </div>
          <button className="btn btn-primary btn-block" type="button" onClick={addToCart}>Agregar a la orden</button>
          <p className="muted small">Recuerda: se encarga con {config.leadDays} días de anticipación.</p>
        </div>
      </div>
    </article>
  );
};
