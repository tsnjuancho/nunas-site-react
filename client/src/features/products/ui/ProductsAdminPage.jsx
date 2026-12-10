import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { crc } from "../../../lib/format";
import { confirmDelete, showError, showSuccess } from "../../../lib/alert";
import { productRepository } from "../repository/productRepository";
import { categoryRepository } from "../repository/categoryRepository";
import { seedCategories, seedProducts } from "../../../data/seed";

const PLACEHOLDER = "/img/placeholder.svg";

export const ProductsAdminPage = () => {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [seeding, setSeeding] = useState(false);

  useEffect(() => {
    return productRepository.subscribeAll(
      (items) => {
        setProducts(items);
        setLoading(false);
        setError("");
      },
      (cause) => {
        console.error(cause);
        setError("No fue posible leer los productos.");
        setLoading(false);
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

  async function toggle(product) {
    try {
      await productRepository.toggle(product);
    } catch (cause) {
      showError(cause);
    }
  }

  async function remove(product) {
    const result = await confirmDelete(product.name);
    if (!result.isConfirmed) return;
    try {
      await productRepository.remove(product.id);
      await showSuccess("Postre eliminado");
    } catch (cause) {
      showError(cause);
    }
  }

  async function addCategory(event) {
    event.preventDefault();
    const name = newCategory.trim();
    if (!name) return;
    if (categories.some((category) => category.name.toLowerCase() === name.toLowerCase())) {
      showError(null, "Esa categoría ya existe.");
      return;
    }
    try {
      await categoryRepository.create(name);
      setNewCategory("");
    } catch (cause) {
      showError(cause);
    }
  }

  async function removeCategory(category) {
    const result = await confirmDelete(category.name);
    if (!result.isConfirmed) return;
    try {
      await categoryRepository.remove(category.id);
    } catch (cause) {
      showError(cause);
    }
  }

  async function seed() {
    setSeeding(true);
    try {
      await productRepository.seed(seedCategories, seedProducts);
      await showSuccess("Catálogo cargado");
    } catch (cause) {
      showError(cause);
    } finally {
      setSeeding(false);
    }
  }

  if (loading) return <p className="empty">Cargando...</p>;

  return (
    <>
      <div className="title-row">
        <h1>Catálogo</h1>
        <Link className="btn btn-primary" to="/admin/productos/nuevo">Nuevo postre</Link>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}

      {products.length === 0 && (
        <section className="panel">
          <p>Todavía no hay postres en Firestore.</p>
          <button className="btn btn-primary" type="button" onClick={seed} disabled={seeding}>
            {seeding ? "Cargando..." : "Cargar el catálogo de Nuna's"}
          </button>
        </section>
      )}

      {products.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th></th><th>Postre</th><th>Categoría</th><th>Precio</th><th>Visible</th><th>Acciones</th></tr></thead>
            <tbody>
              {products.map((product) => (
                <tr key={product.id} className={product.active ? "" : "is-hidden"}>
                  <td>
                    <img
                      className="thumb"
                      src={product.imageUrl || PLACEHOLDER}
                      alt=""
                      width="48"
                      height="48"
                      onError={(event) => { event.currentTarget.src = PLACEHOLDER; }}
                    />
                  </td>
                  <td><strong>{product.name}</strong><br /><small className="muted clamp">{product.ingredients}</small></td>
                  <td>{categoryName[product.categoryId] || "-"}</td>
                  <td>{crc(product.price)}</td>
                  <td>
                    <button className="btn btn-ghost" type="button" onClick={() => toggle(product)}>
                      {product.active ? "Sí, ocultar" : "No, mostrar"}
                    </button>
                  </td>
                  <td className="actions">
                    <Link className="btn btn-ghost" to={`/admin/productos/${product.id}`}>Editar</Link>
                    <button className="btn btn-danger" type="button" onClick={() => remove(product)}>Eliminar</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <section className="panel">
        <h2>Categorías</h2>
        <ul className="chips" role="list">
          {categories.map((category) => (
            <li className="chip" key={category.id}>
              {category.name}
              <button type="button" className="chip-x" onClick={() => removeCategory(category)} aria-label={`Eliminar ${category.name}`}>&times;</button>
            </li>
          ))}
        </ul>
        <form className="toolbar" onSubmit={addCategory}>
          <label>Nueva categoría
            <input value={newCategory} onChange={(event) => setNewCategory(event.target.value)} maxLength={80} />
          </label>
          <button className="btn btn-ghost" type="submit">Agregar</button>
        </form>
      </section>
    </>
  );
};
