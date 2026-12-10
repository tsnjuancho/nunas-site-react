export const config = {
    comprobantesUrl: (import.meta.env.VITE_COMPROBANTES_URL || "").replace(/\/$/, ""),
    whatsappNumber: import.meta.env.VITE_WHATSAPP_NUMBER || "50600000000",
    sinpeNumber: import.meta.env.VITE_SINPE_NUMBER || "8888-8888",
    sinpeName: import.meta.env.VITE_SINPE_NAME || "Nuna's",
    leadDays: Number(import.meta.env.VITE_LEAD_DAYS || 2),
    depositPercent: Number(import.meta.env.VITE_DEPOSIT_PERCENT || 50),
};
