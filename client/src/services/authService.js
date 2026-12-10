import { signInWithEmailAndPassword, signOut } from "firebase/auth";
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
