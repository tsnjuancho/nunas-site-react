import { addDoc, collection, deleteDoc, doc, onSnapshot } from "firebase/firestore";
import { db } from "../../../lib/firebase";

const categoriesRef = collection(db, "categories");

export const categoryRepository = {
  subscribe(onData, onError) {
    return onSnapshot(categoriesRef, (snapshot) => {
      onData(snapshot.docs
        .map((item) => ({ id: item.id, ...item.data() }))
        .sort((a, b) => a.name.localeCompare(b.name, "es")));
    }, onError);
  },

  create(name) {
    return addDoc(categoriesRef, { name: name.trim(), description: "" });
  },

  remove(id) {
    return deleteDoc(doc(db, "categories", id));
  },
};
