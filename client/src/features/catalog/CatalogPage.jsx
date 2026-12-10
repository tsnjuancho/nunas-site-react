import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useCart } from "../../contexts/CartContext";
import { config } from "../../lib/config";
import { crc } from "../../lib/format";
import { showError, showToast } from "../../lib/alert";
import { productRepository } from "../products/repository/productRepository";
import { categoryRepository } from "../products/repository/categoryRepository";

const PLACEHOLDER = "/img/placeholder.svg";

export const CatalogPage = () => {
  const { add } = useCart();
  const [params, setParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  const activeCategory = params.get("categoria") || "";

  useEffect(() => {
    return productRepository.subscribeActive(
      (items) => {
        setProducts(items);
        setLoading(false);
      },
      (cause) => {
        console.error(cause);
        setLoading(false);
        showError(cause, "No fue posible cargar el catálogo.");
      },
    );
  }, []);

  useEffect(() => {
    return categoryRepository.subscribe(setCategories, (cause) => console.error(cause));
  }, []);

  const categoryName = useMemo(
    () => Object.fromEntries(categories.map((category) => [category.id, category.name])),
    [categories],
  );

  const visible = useMemo(
    () => (activeCategory ? products.filter((product) => product.categoryId === activeCategory) : products),
    [products, activeCategory],
  );

  const addToCart = (product) => {
    add(product, 1);
    showToast(`${product.name} agregado al carrito`);
  };

  return (
    <>
      <section className="hero">
        <div className="wrap hero-grid">
          <div>
            <p className="eyebrow">Repostería artesanal</p>
            <h1>Postres pintados a mano,<br />hechos para tu fecha.</h1>
            <p className="lead">Escoge tus postres, elige el día de entrega y envíanos el pedido por WhatsApp. Así de fácil.</p>
            <ol className="steps" aria-label="Cómo pedir">
              <li><strong>1</strong> Elige tus postres</li>
              <li><strong>2</strong> Reserva con {config.leadDays} días</li>
              <li><strong>3</strong> Paga {config.depositPercent}% de adelanto</li>
            </ol>
          </div>
          <div className="hero-fotos" aria-hidden="true">
            <img src="/img/caja-1.webp" alt="" width="350" height="466" />
            <img src="/img/caja-3.webp" alt="" width="350" height="466" />
          </div>
        </div>
      </section>

      <section className="wrap catalog">
        <nav className="filters" aria-label="Categorías">
          <button type="button" className={`chip ${!activeCategory ? "active" : ""}`} onClick={() => setParams({})}>
            Todos
          </button>
          {categories.map((category) => (
            <button
              key={category.id}
              type="button"
              className={`chip ${activeCategory === category.id ? "active" : ""}`}
              onClick={() => setParams({ categoria: category.id })}
            >
              {category.name}
            </button>
          ))}
        </nav>

        {loading ? (
          <p className="empty">Cargando postres...</p>
        ) : visible.length ? (
          <ul className="grid" role="list">
            {visible.map((product) => (
              <li className="card" key={product.id}>
                <Link to={`/producto/${product.id}`} className="card-media">
                  <img
                    src={product.imageUrl || PLACEHOLDER}
                    alt={product.name}
                    loading="lazy"
                    width="400"
                    height="400"
                    onError={(event) => { event.currentTarget.src = PLACEHOLDER; }}
                  />
                </Link>
                <div className="card-body">
                  {categoryName[product.categoryId] && <span className="tag">{categoryName[product.categoryId]}</span>}
                  <h2><Link to={`/producto/${product.id}`}>{product.name}</Link></h2>
                  <p className="muted clamp">{product.ingredients}</p>
                  <div className="card-foot">
                    <span className="price">{crc(product.price)}</span>
                    <button
                      className="btn btn-icon"
                      type="button"
                      onClick={() => addToCart(product)}
                      aria-label={`Agregar ${product.name} al carrito`}
                    >
                      +
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty">No hay postres disponibles en esta categoría por ahora.</p>
        )}
      </section>
    </>
  );
};
