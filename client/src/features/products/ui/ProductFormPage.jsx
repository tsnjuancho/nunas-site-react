import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { showError, showSuccess } from "../../../lib/alert";
import { productRepository } from "../repository/productRepository";
import { categoryRepository } from "../repository/categoryRepository";
import { ProductForm } from "./ProductForm";

const ProductEditor = ({ id }) => {
  const navigate = useNavigate();
  const isNew = !id;
  const [product, setProduct] = useState(null);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(!isNew);
  const [error, setError] = useState("");

  useEffect(() => {
    return categoryRepository.subscribe(setCategories, (cause) => {
      console.error(cause);
      setError("No fue posible leer las categorías. Vuelve al catálogo e intenta nuevamente.");
    });
  }, []);

  useEffect(() => {
    if (isNew) return;
    let active = true;
    productRepository.getById(id)
      .then((item) => {
        if (!active) return;
        if (!item) setError("El postre no existe.");
        else setProduct(item);
        setLoading(false);
      })
      .catch((cause) => {
        if (!active) return;
        console.error(cause);
        setError("No fue posible cargar el postre. Vuelve al catálogo e intenta nuevamente.");
        setLoading(false);
      });
    return () => { active = false; };
  }, [id, isNew]);

  const save = async (values) => {
    try {
      if (isNew) await productRepository.create(values);
      else await productRepository.update(id, values);
      await showSuccess(isNew ? "Postre creado" : "Postre actualizado");
      navigate("/admin/productos");
      return true;
    } catch (cause) {
      showError(cause, "No fue posible guardar el postre.");
      return false;
    }
  };

  return (
    <>
      <Link className="back" to="/admin/productos">&larr; Catálogo</Link>
      <h1>{isNew ? "Nuevo postre" : product ? `Editar ${product.name}` : "Editar postre"}</h1>
      {loading ? <p className="empty">Cargando...</p> : error ? (
        <p className="form-error" role="alert">{error}</p>
      ) : (
        <ProductForm productToEdit={product} categories={categories} onSave={save} onCancel={() => navigate("/admin/productos")} />
      )}
    </>
  );
};

export const ProductFormPage = () => {
  const { id } = useParams();
  return <ProductEditor key={id || "new"} id={id} />;
};
