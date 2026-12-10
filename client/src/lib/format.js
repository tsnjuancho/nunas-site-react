export const crc = (amount) => "₡" + Math.round(Number(amount) || 0).toLocaleString("en-US").replaceAll(",", " ");

export const toIsoDate = (date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
};

export const addDays = (date, days) => {
    const next = new Date(date);
    next.setDate(next.getDate() + days);
    return next;
};

export const formatDate = (iso) => {
    if (!iso) return "";
    const [y, m, d] = iso.split("-");
    return `${d}/${m}/${y}`;
};

export const formatTimestamp = (value) => {
    if (!value?.toDate) return "";
    return value.toDate().toLocaleString("es-CR", { dateStyle: "short", timeStyle: "short" });
};
