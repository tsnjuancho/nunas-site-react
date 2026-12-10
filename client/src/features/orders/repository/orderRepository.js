import { collection, doc, onSnapshot, orderBy, query, runTransaction, serverTimestamp, updateDoc } from "firebase/firestore";
import { db } from "../../../lib/firebase";

const ordersRef = collection(db, "orders");
const counterRef = doc(db, "counters", "orders");

export const orderRepository = {
  async create(order) {
    return runTransaction(db, async (transaction) => {
      const counter = await transaction.get(counterRef);
      const number = counter.exists() ? counter.data().next + 1 : 1;
      const orderRef = doc(ordersRef);

      if (counter.exists()) transaction.update(counterRef, { next: number });
      else transaction.set(counterRef, { next: number });

      transaction.set(orderRef, {
        ...order,
        number,
        status: "Por verificar",
        createdAt: serverTimestamp(),
      });

      return { id: orderRef.id, number };
    });
  },

  subscribeAll(onData, onError) {
    const ordersQuery = query(ordersRef, orderBy("createdAt", "desc"));
    return onSnapshot(ordersQuery, (snapshot) => {
      onData(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })));
    }, onError);
  },

  subscribeOne(id, onData, onError) {
    return onSnapshot(doc(db, "orders", id), (snapshot) => {
      onData(snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null);
    }, onError);
  },

  updateStatus(id, status) {
    return updateDoc(doc(db, "orders", id), { status });
  },
};
