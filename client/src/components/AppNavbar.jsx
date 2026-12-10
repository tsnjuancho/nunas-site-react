import { Link, NavLink } from "react-router-dom";
import { useCart } from "../contexts/CartContext";
import { Logo } from "./Logo";

export const AppNavbar = () => {
  const { count } = useCart();

  return (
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
  );
};
