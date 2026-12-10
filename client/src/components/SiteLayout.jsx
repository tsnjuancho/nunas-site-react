import { Link, NavLink, Outlet } from "react-router-dom";
import { useCart } from "../contexts/CartContext";
import { config } from "../lib/config";
import { Logo } from "./Logo";

export const SiteLayout = () => {
  const { count } = useCart();

  return (
    <>
      <a className="skip-link" href="#contenido">Saltar al contenido</a>
      <header className="site-header">
        <div className="wrap header-inner">
          <Link className="brand" to="/" aria-label="Nuna's, inicio">
            <Logo />
          </Link>
          <nav aria-label="Principal">
            <NavLink to="/" end>Catálogo</NavLink>
            <NavLink to="/carrito" className="cart-link">
              Carrito <span className="cart-count" aria-live="polite">{count}</span>
            </NavLink>
          </nav>
        </div>
      </header>

      <main id="contenido">
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="wrap">
          <p>Pedidos con mínimo {config.leadDays} días de anticipación y {config.depositPercent}% de adelanto por SINPE Móvil.</p>
          <p><a href="https://www.instagram.com/nunas_xm/" rel="noopener" target="_blank">@nunas_xm en Instagram</a></p>
        </div>
      </footer>
    </>
  );
};
