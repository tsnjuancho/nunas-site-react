import { Navigate, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { showError, showSuccess } from "../lib/alert";
import { logout } from "../services/authService";

export const AdminLayout = () => {
  const { user, isAdmin, isSysadmin, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  if (loading) return null;

  if (!user || !isAdmin) {
    return <Navigate to="/admin/ingresar" replace state={{ from: location.pathname }} />;
  }

  async function handleLogout() {
    try {
      await logout();
      await showSuccess("Sesión cerrada");
      navigate("/admin/ingresar", { replace: true });
    } catch (error) {
      showError(error, "No fue posible cerrar la sesión.");
    }
  }

  const navClass = ({ isActive }) => (isActive ? "active" : "");

  return (
    <div className="admin-layout">
      <aside className="admin-nav" aria-label="Administración">
        <p className="admin-hello">Hola, {user.displayName || user.email}</p>
        <p className="muted small">{isSysadmin ? "Sysadmin" : "Admin"}</p>
        <NavLink to="/admin" end className={navClass}>Resumen</NavLink>
        <NavLink to="/admin/pedidos" className={navClass}>Pedidos</NavLink>
        <NavLink to="/admin/productos" className={navClass}>Catálogo</NavLink>
        {isSysadmin && <NavLink to="/admin/equipo" className={navClass}>Equipo e invitaciones</NavLink>}
        <a href="/" target="_blank" rel="noopener">Ver tienda</a>
        <form onSubmit={(event) => { event.preventDefault(); handleLogout(); }}>
          <button className="btn btn-ghost btn-block" type="submit">Cerrar sesión</button>
        </form>
      </aside>
      <section className="admin-main">
        <Outlet />
      </section>
    </div>
  );
};
