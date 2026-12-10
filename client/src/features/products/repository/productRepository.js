import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, onSnapshot, query, serverTimestamp, updateDoc, where, writeBatch } from "firebase/firestore";
import { db } from "../../../lib/firebase";

const productsRef = collection(db, "products");

const byName = (a, b) => a.name.localeCompare(b.name, "es");

export const productRepository = {
  subscribeActive(onData, onError) {
    const activeQuery = query(productsRef, where("active", "==", true));
    return onSnapshot(activeQuery, (snapshot) => {
      onData(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })).sort(byName));
    }, onError);
  },

  subscribeAll(onData, onError) {
    return onSnapshot(productsRef, (snapshot) => {
      onData(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })).sort(byName));
    }, onError);
  },

  async getById(id) {
    const snapshot = await getDoc(doc(db, "products", id));
    return snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null;
  },

  async getActive() {
    const snapshot = await getDocs(query(productsRef, where("active", "==", true)));
    return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
  },

  create(product) {
    return addDoc(productsRef, { ...product, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  },

  update(id, product) {
    return updateDoc(doc(db, "products", id), { ...product, updatedAt: serverTimestamp() });
  },

  toggle(product) {
    return updateDoc(doc(db, "products", product.id), { active: !product.active, updatedAt: serverTimestamp() });
  },

  remove(id) {
    return deleteDoc(doc(db, "products", id));
  },

  async seed(categories, products) {
    const batch = writeBatch(db);
    const ids = {};
    for (const category of categories) {
      const ref = doc(collection(db, "categories"));
      ids[category.name] = ref.id;
      batch.set(ref, category);
    }
    for (const { category, ...product } of products) {
      batch.set(doc(productsRef), { ...product, categoryId: ids[category] ?? "", createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    }
    await batch.commit();
  },
};
