import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { confirmDelete, showError, showSuccess } from "../../../lib/alert";
import { productRepository } from "../repository/productRepository";
import { categoryRepository } from "../repository/categoryRepository";
import { seedCategories, seedProducts } from "../../../data/seed";
import { ProductForm } from "./ProductForm";
import { ProductTable } from "./ProductTable";

export const ProductPage = () => {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [seeding, setSeeding] = useState(false);
  const [selected, setSelected] = useState(null);
  const [search, setSearch] = useState("");
  const [categoryError, setCategoryError] = useState("");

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
    return categoryRepository.subscribe((items) => {
      setCategories(items);
      setCategoryError("");
    }, (cause) => {
      console.error(cause);
      setCategoryError("No fue posible leer las categorías.");
    });
  }, []);

  const categoryName = useMemo(
    () => Object.fromEntries(categories.map((category) => [category.id, category.name])),
    [categories],
  );

  const filteredProducts = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("es");
    if (!term) return products;
    return products.filter((product) =>
      [product.name, product.ingredients, categoryName[product.categoryId]].some((value) =>
        String(value || "").toLocaleLowerCase("es").includes(term),
      ),
    );
  }, [products, search, categoryName]);

  function edit(product) {
    setSelected(product);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const save = async (product) => {
    try {
      await productRepository.update(selected.id, product);
      setSelected(null);
      await showSuccess("Postre actualizado");
      return true;
    } catch (cause) {
      showError(cause, "No fue posible guardar el postre.");
      return false;
    }
  };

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
      if (selected?.id === product.id) setSelected(null);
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
    if (seeding || products.length || error || categoryError) return;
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
      {categoryError && <p className="form-error" role="alert">{categoryError}</p>}

      {selected && (
        <section aria-label="Editar postre">
          <h2>Editar {selected.name}</h2>
          <ProductForm key={selected.id} productToEdit={selected} categories={categories} onSave={save} onCancel={() => setSelected(null)} />
        </section>
      )}

      {!error && !categoryError && products.length === 0 && (
        <section className="panel">
          <p>Todavía no hay postres en Firestore.</p>
          <p>La carga inicial agrega seis postres y sus categorías.</p>
          <button className="btn btn-primary" type="button" onClick={seed} disabled={seeding}>
            {seeding ? "Cargando..." : "Cargar el catálogo de Nuna's"}
          </button>
        </section>
      )}

      {products.length > 0 && (
        <>
          <div className="toolbar">
            <label>Buscar postres
              <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Nombre, composición o categoría" />
            </label>
            <p className="muted" aria-live="polite">{filteredProducts.length} de {products.length} postres</p>
          </div>
          <ProductTable products={filteredProducts} categoryName={categoryName} onEdit={edit} onDelete={remove} onToggle={toggle} />
        </>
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
