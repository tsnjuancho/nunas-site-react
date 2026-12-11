import { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { auth, db } from "../lib/firebase";
import { roleFor, ROLES } from "../features/team/domain/access";

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let unsubscribeProfile = () => {};
    let currentUid = null;
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      unsubscribeProfile();
      currentUid = currentUser?.uid || null;
      setUser(currentUser);
      setRole(null);
      setLoading(Boolean(currentUser));
      if (!currentUser) return;
      const uid = currentUser.uid;
      unsubscribeProfile = onSnapshot(doc(db, "admins", uid), (snapshot) => {
        if (uid !== currentUid) return;
        setRole(roleFor(snapshot.exists() ? snapshot.data() : null));
        setLoading(false);
      }, () => {
        if (uid !== currentUid) return;
        setRole(null);
        setLoading(false);
      });
    });
    return () => { currentUid = null; unsubscribe(); unsubscribeProfile(); };
  }, []);

  return <AuthContext.Provider value={{ user, role, isAdmin: Boolean(role), isSysadmin: role === ROLES.sysadmin, loading }}>{children}</AuthContext.Provider>;
};

export const useAuth = () => useContext(AuthContext);
