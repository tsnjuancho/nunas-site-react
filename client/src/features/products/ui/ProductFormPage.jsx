import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { showError, showSuccess } from "../../../lib/alert";
import { emptyProduct, validateProduct } from "../domain/product";
import { productRepository } from "../repository/productRepository";
import { categoryRepository } from "../repository/categoryRepository";
import { ImagePreview } from "./ImagePreview";

export const ProductFormPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const isNew = !id;

  const [form, setForm] = useState(emptyProduct);
  const [errors, setErrors] = useState({});
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    return categoryRepository.subscribe(setCategories, (cause) => console.error(cause));
  }, []);

  useEffect(() => {
    if (isNew) return;
    productRepository.getById(id)
      .then((product) => {
        if (!product) {
          showError(null, "El postre no existe.");
          navigate("/admin/productos", { replace: true });
          return;
        }
        setForm({ ...emptyProduct, ...product, price: String(product.price) });
        setLoading(false);
      })
      .catch((cause) => showError(cause));
  }, [id, isNew, navigate]);

  const change = ({ target }) => {
    const { name, value, type, checked } = target;
    setForm((current) => ({ ...current, [name]: type === "checkbox" ? checked : value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
  };

  const submit = async (event) => {
    event.preventDefault();
    const result = validateProduct(form);
    setErrors(result.errors);
    if (!result.isValid) return;

    setSaving(true);
    try {
      if (isNew) await productRepository.create(result.product);
      else await productRepository.update(id, result.product);
      await showSuccess(isNew ? "Postre creado" : "Postre actualizado");
      navigate("/admin/productos");
    } catch (cause) {
      showError(cause);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p className="empty">Cargando...</p>;

  const fieldClass = (name) => (errors[name] ? "is-invalid" : "");

  return (
    <>
      <Link className="back" to="/admin/productos">&larr; Catálogo</Link>
      <h1>{isNew ? "Nuevo postre" : `Editar ${form.name}`}</h1>

      <form className="panel form-grid" onSubmit={submit} noValidate>
        <label>Nombre
          <input name="name" className={fieldClass("name")} value={form.name} onChange={change} maxLength={100} />
          {errors.name && <small className="form-error">{errors.name}</small>}
        </label>
        <label>Precio (colones)
          <input type="number" name="price" className={fieldClass("price")} min="0" step="50" value={form.price} onChange={change} />
          {errors.price && <small className="form-error">{errors.price}</small>}
        </label>
        <label>Categoría
          <select name="categoryId" value={form.categoryId} onChange={change}>
            <option value="">Sin categoría</option>
            {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select>
        </label>
        <label className="span-2">Composición (separa cada parte con comas)
          <textarea name="ingredients" rows="3" className={fieldClass("ingredients")} value={form.ingredients} onChange={change} maxLength={500} />
          {errors.ingredients && <small className="form-error">{errors.ingredients}</small>}
        </label>

        <div className="image-field">
          <label>URL de la foto principal
            <input name="imageUrl" className={fieldClass("imageUrl")} value={form.imageUrl} onChange={change} placeholder="https://... o /img/productos/..." />
            {errors.imageUrl && <small className="form-error">{errors.imageUrl}</small>}
          </label>
          <ImagePreview key={form.imageUrl} url={form.imageUrl} alt={form.name || "Foto principal"} />
        </div>

        <div className="image-field">
          <label>URL de la foto por dentro (opcional)
            <input name="imageDetailUrl" className={fieldClass("imageDetailUrl")} value={form.imageDetailUrl} onChange={change} placeholder="https://... o /img/productos/..." />
            {errors.imageDetailUrl && <small className="form-error">{errors.imageDetailUrl}</small>}
          </label>
          <ImagePreview key={form.imageDetailUrl} url={form.imageDetailUrl} alt={form.name || "Foto por dentro"} />
        </div>

        <label className="check span-2">
          <input type="checkbox" name="active" checked={form.active} onChange={change} />
          Visible en el catálogo
        </label>
        <div className="span-2">
          <button className="btn btn-primary" type="submit" disabled={saving}>
            {saving ? "Guardando..." : "Guardar"}
          </button>
        </div>
      </form>
    </>
  );
};
