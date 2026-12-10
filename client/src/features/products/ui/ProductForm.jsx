import { useState } from "react";
import { emptyProduct, validateProduct } from "../domain/product";
import { ImagePreview } from "./ImagePreview";

export const ProductForm = ({ productToEdit, categories, onSave, onCancel }) => {
  const [form, setForm] = useState(() => ({
    ...emptyProduct,
    ...productToEdit,
    price: productToEdit ? String(productToEdit.price) : "",
  }));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  const change = ({ target }) => {
    const { name, value, type, checked } = target;
    setForm((current) => ({ ...current, [name]: type === "checkbox" ? checked : value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
    setSaveError("");
  };

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;
    const result = validateProduct(form);
    setErrors(result.errors);
    if (!result.isValid) return;
    setSaving(true);
    setSaveError("");
    try {
      const saved = await onSave(result.product);
      if (saved !== false && !productToEdit) setForm({ ...emptyProduct });
    } catch (cause) {
      console.error(cause);
      setSaveError("No fue posible guardar el postre. Tus cambios siguen en el formulario.");
    } finally {
      setSaving(false);
    }
  };

  const fieldClass = (name) => (errors[name] ? "is-invalid" : "");

  return (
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
      {saveError && <p className="form-error span-2" role="alert">{saveError}</p>}
      <div className="span-2 actions">
        <button className="btn btn-primary" type="submit" disabled={saving}>{saving ? "Guardando..." : "Guardar"}</button>
        {onCancel && <button className="btn btn-ghost" type="button" onClick={onCancel} disabled={saving}>Cancelar</button>}
      </div>
    </form>
  );
};
