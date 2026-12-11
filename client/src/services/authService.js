import { createUserWithEmailAndPassword, reload, sendEmailVerification, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { auth } from "../lib/firebase";

export const login = async (email, password) => {

    const credential = await signInWithEmailAndPassword(
        auth,
        email.trim(),
        password
    );

    return credential.user;
};

export const logout = async () => {
    await signOut(auth);
};

export const registerInvitedUser = async (email, password) => {
    const credential = await createUserWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
    return credential.user;
};

export const sendVerification = async () => {
    if (!auth.currentUser) throw new Error("Inicia sesión para verificar tu correo.");
    await sendEmailVerification(auth.currentUser);
};

export const refreshVerification = async () => {
    if (!auth.currentUser) throw new Error("Inicia sesión para continuar.");
    await reload(auth.currentUser);
    await auth.currentUser.getIdToken(true);
    return auth.currentUser.emailVerified;
};
