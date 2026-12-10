import { collection, doc, onSnapshot, orderBy, query, runTransaction, serverTimestamp } from "firebase/firestore";
import { auth, db } from "../../../lib/firebase";
import { ORDER_STATUS, validateTransition } from "../domain/workflow";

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
        status: ORDER_STATUS.pending,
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

  subscribeHistory(id, onData, onError) {
    const historyQuery = query(collection(db, "orders", id, "history"), orderBy("createdAt", "desc"));
    return onSnapshot(historyQuery, (snapshot) => {
      onData(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })));
    }, onError);
  },

  async transition(id, expectedStatus, nextStatus, reason = "") {
    const user = auth.currentUser;
    const uid = user?.uid;
    if (!uid) throw new Error("Inicia sesión para actualizar el pedido.");
    const orderRef = doc(db, "orders", id);
    const eventRef = doc(collection(orderRef, "history"));

    return runTransaction(db, async (transaction) => {
      const snapshot = await transaction.get(orderRef);
      if (!snapshot.exists()) throw new Error("El pedido ya no existe.");
      const order = snapshot.data();
      if (order.status !== expectedStatus) {
        throw new Error("Otro administrador cambió este pedido. Revisa el estado antes de continuar.");
      }

      const change = validateTransition(order, nextStatus, reason);
      const timestamp = serverTimestamp();
      const patch = {
        status: change.status,
        updatedAt: timestamp,
        updatedBy: uid,
        lastEventId: eventRef.id,
      };
      if (change.approving) {
        patch.paymentStatus = "Validado";
        patch.paymentReviewedAt = timestamp;
        patch.paymentReviewedBy = uid;
      }
      if (change.status === ORDER_STATUS.cancelled) patch.cancelReason = change.reason;

      transaction.update(orderRef, patch);
      transaction.set(eventRef, {
        fromStatus: order.status,
        toStatus: change.status,
        reason: change.reason,
        actorUid: uid,
        actorEmail: user.email || "",
        createdAt: timestamp,
      });
    });
  },
};
