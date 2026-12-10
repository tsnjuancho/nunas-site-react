export const emptyProduct = {
  name: "",
  categoryId: "",
  ingredients: "",
  price: "",
  imageUrl: "",
  imageDetailUrl: "",
  active: true,
};

const isUrl = (value) => !value || /^(https?:\/\/|\/).+/i.test(value);

export function normalizeProduct(input) {
  return {
    name: String(input.name ?? "").trim(),
    categoryId: String(input.categoryId ?? ""),
    ingredients: String(input.ingredients ?? "").trim(),
    price: Number(input.price),
    imageUrl: String(input.imageUrl ?? "").trim(),
    imageDetailUrl: String(input.imageDetailUrl ?? "").trim(),
    active: Boolean(input.active),
  };
}

export function validateProduct(input) {
  const product = normalizeProduct(input);
  const errors = {};

  if (product.name.length < 2 || product.name.length > 100) errors.name = "Use entre 2 y 100 caracteres.";
  if (!Number.isFinite(product.price) || product.price < 0) errors.price = "Ingrese un precio mayor o igual a 0.";
  if (product.ingredients.length > 500) errors.ingredients = "Máximo 500 caracteres.";
  if (!isUrl(product.imageUrl)) errors.imageUrl = "Ingrese un URL que empiece con http://, https:// o /";
  if (!isUrl(product.imageDetailUrl)) errors.imageDetailUrl = "Ingrese un URL que empiece con http://, https:// o /";

  return {
    product,
    errors,
    isValid: Object.keys(errors).length === 0,
  };
}

export const ingredientList = (ingredients) => String(ingredients || "")
  .split(",")
  .map((part) => part.trim())
  .filter(Boolean)
  .map((part) => part.charAt(0).toUpperCase() + part.slice(1));
