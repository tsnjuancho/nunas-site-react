import { Outlet } from "react-router-dom";
import { config } from "../lib/config";
import { AppNavbar } from "./AppNavbar";

export const AppLayout = () => {
  return (
    <>
      <a className="skip-link" href="#contenido">Saltar al contenido</a>
      <AppNavbar />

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
