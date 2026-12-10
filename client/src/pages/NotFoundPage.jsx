import { Link } from "react-router-dom";

export const NotFoundPage = ({ message = "Esta página no existe." }) => {
  return (
    <section className="error-page">
      <h1>{message}</h1>
      <Link className="btn btn-primary" to="/">Volver al catálogo</Link>
    </section>
  );
};
