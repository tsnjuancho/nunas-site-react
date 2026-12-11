export const ROLES = { sysadmin: "sysadmin", admin: "admin" };
export const INVITE_HOURS = 48;

export function roleFor(profile) {
  if (!profile || (profile.active !== undefined && profile.active !== true)) return null;
  const role = profile.role === undefined ? ROLES.admin : profile.role;
  return Object.values(ROLES).includes(role) ? role : null;
}

export const normalizeEmail = (email) => String(email || "").trim().toLowerCase();

export function validateInviteEmail(email) {
  const value = normalizeEmail(email);
  if (value.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) throw new Error("Escribe un correo válido.");
  return value;
}

export function newInviteToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function hashInviteToken(token) {
  if (!/^[a-f0-9]{64}$/.test(token)) throw new Error("El enlace de invitación no es válido.");
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function inviteState(invite, now = Date.now()) {
  if (invite.status !== "pending") return invite.status;
  return invite.expiresAt?.toMillis() > now ? "pending" : "expired";
}

export function inviteUrl(token, email, origin) {
  const fragment = new URLSearchParams({ token, correo: normalizeEmail(email) });
  return `${origin}/admin/invitacion#${fragment}`;
}
