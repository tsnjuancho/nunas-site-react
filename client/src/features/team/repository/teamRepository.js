import { collection, doc, getDoc, onSnapshot, orderBy, query, runTransaction, serverTimestamp, setDoc, Timestamp, updateDoc } from "firebase/firestore";
import { auth, db } from "../../../lib/firebase";
import { hashInviteToken, INVITE_HOURS, inviteState, inviteUrl, newInviteToken, normalizeEmail, validateInviteEmail } from "../domain/access";

const currentUser = () => {
  if (!auth.currentUser) throw new Error("Inicia sesión para continuar.");
  return auth.currentUser;
};

export const teamRepository = {
  subscribeMembers(onData, onError) {
    return onSnapshot(collection(db, "admins"), (snapshot) => onData(snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))), onError);
  },

  subscribeInvites(onData, onError) {
    return onSnapshot(query(collection(db, "adminInvites"), orderBy("createdAt", "desc")), (snapshot) => onData(snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))), onError);
  },

  async createInvite(email, origin) {
    const user = currentUser();
    const address = validateInviteEmail(email);
    const token = newInviteToken();
    const id = await hashInviteToken(token);
    const ref = doc(db, "adminInvites", id);
    await setDoc(ref, {
      email: address, role: "admin", status: "pending", createdBy: user.uid,
      createdAt: serverTimestamp(), expiresAt: Timestamp.fromMillis(Date.now() + INVITE_HOURS * 3600000),
    });
    return { id, email: address, url: inviteUrl(token, address, origin) };
  },

  async revokeInvite(id) {
    const user = currentUser();
    await updateDoc(doc(db, "adminInvites", id), { status: "revoked", revokedAt: serverTimestamp(), revokedBy: user.uid });
  },

  async setActive(uid, active) {
    const user = currentUser();
    if (uid === user.uid) throw new Error("No puedes cambiar tu propio acceso.");
    await updateDoc(doc(db, "admins", uid), { active, updatedAt: serverTimestamp(), updatedBy: user.uid });
  },

  async getInvite(token) {
    currentUser();
    const id = await hashInviteToken(token);
    const snapshot = await getDoc(doc(db, "adminInvites", id));
    if (!snapshot.exists()) throw new Error("La invitación no existe o no está disponible para tu cuenta.");
    return { id, ...snapshot.data() };
  },

  async acceptInvite(token) {
    const user = currentUser();
    if (!user.emailVerified) throw new Error("Verifica tu correo antes de aceptar la invitación.");
    const id = await hashInviteToken(token);
    const inviteRef = doc(db, "adminInvites", id);
    const profileRef = doc(db, "admins", user.uid);
    return runTransaction(db, async (transaction) => {
      const [invitation, profile] = await Promise.all([transaction.get(inviteRef), transaction.get(profileRef)]);
      if (!invitation.exists()) throw new Error("La invitación no existe.");
      const invite = invitation.data();
      if (inviteState(invite) !== "pending") throw new Error("La invitación venció, fue utilizada o fue revocada. Pide un enlace nuevo.");
      if (invite.email !== normalizeEmail(user.email)) throw new Error("Esta invitación corresponde a otro correo.");
      if (profile.exists()) throw new Error("Esta cuenta ya tiene un perfil. Contacta al sysadmin si tu acceso está deshabilitado.");
      const timestamp = serverTimestamp();
      transaction.set(profileRef, { email: normalizeEmail(user.email), role: "admin", active: true, createdBy: invite.createdBy, createdAt: timestamp, inviteId: id });
      transaction.update(inviteRef, { status: "accepted", acceptedBy: user.uid, acceptedAt: timestamp });
    });
  },
};
