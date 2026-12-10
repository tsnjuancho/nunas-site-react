import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { readFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { assertFails, assertSucceeds, initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, Timestamp, updateDoc, writeBatch } from "firebase/firestore";
import { normalizeStatus, validateTransition } from "../client/src/features/orders/domain/workflow.js";

const email = "owner@example.test";
let env;
let admin;
let guest;
let counter = 0;
const repositoryUrl = new URL("./node_modules/.cache/orderRepository-test.mjs", import.meta.url);

before(async () => {
  if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error("Run npm test to start the local emulator.");
  env = await initializeTestEnvironment({
    projectId: "demo-nunas-orders",
    firestore: { rules: await readFile(new URL("../firestore.rules", import.meta.url), "utf8") },
  });
  await mkdir(new URL("./node_modules/.cache/", import.meta.url), { recursive: true });
  await build({
    entryPoints: [fileURLToPath(new URL("../client/src/features/orders/repository/orderRepository.js", import.meta.url))],
    outfile: fileURLToPath(repositoryUrl),
    bundle: true,
    platform: "node",
    format: "esm",
    packages: "external",
    plugins: [{ name: "test-firebase", setup(builder) {
      builder.onResolve({ filter: /lib\/firebase$/ }, () => ({ path: "firebase-test-context", namespace: "test" }));
      builder.onLoad({ filter: /.*/, namespace: "test" }, () => ({ contents: "export const db = globalThis.__orderTests.db; export const auth = globalThis.__orderTests.auth;" }));
    } }],
  });
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), "admins", "owner"), { name: "Owner" });
    await setDoc(doc(context.firestore(), "admins", "second-admin"), { name: "Second admin" });
  });
  admin = env.authenticatedContext("owner", { email }).firestore();
  guest = env.unauthenticatedContext().firestore();
});

after(async () => { await env?.cleanup(); });

const orderData = (overrides = {}) => ({
  customerName: "Cliente de prueba", phone: "88888888", deliveryDate: "2026-12-20", notes: "",
  items: [{ productId: "cake", name: "Queque", quantity: 1, unitPrice: 10000, subtotal: 10000 }],
  total: 10000, deposit: 5000, comprobante: `${"a".repeat(32)}.jpg`, number: 1,
  status: "Por aprobar", createdAt: Timestamp.fromMillis(1000), ...overrides,
});

async function seed(overrides = {}) {
  await env.withSecurityRulesDisabled((context) => setDoc(doc(context.firestore(), "orders", "one"), orderData(overrides)));
}

async function repository(db = admin, user = { uid: "owner", email }) {
  globalThis.__orderTests = { db, auth: { currentUser: user } };
  return (await import(`${repositoryUrl.href}?case=${counter++}`)).orderRepository;
}

async function rawTransition(next, { patch = {}, event = {}, omitHistory = false, db = admin, uid = "owner", actorEmail = email, reason = "" } = {}) {
  const current = (await getDoc(doc(admin, "orders", "one"))).data();
  const eventRef = doc(collection(db, "orders", "one", "history"));
  const batch = writeBatch(db);
  batch.update(doc(db, "orders", "one"), {
    status: next, updatedBy: uid, updatedAt: serverTimestamp(), lastEventId: eventRef.id,
    ...(next === "Despacho" ? { paymentStatus: "Validado", paymentReviewedBy: uid, paymentReviewedAt: serverTimestamp() } : {}),
    ...(next === "Cancelado" ? { cancelReason: reason } : {}),
    ...patch,
  });
  if (!omitHistory) batch.set(eventRef, {
    fromStatus: current.status, toStatus: next, actorUid: uid, actorEmail, createdAt: serverTimestamp(), reason, ...event,
  });
  return batch.commit();
}

test("checkout creates a pending order and counter atomically without sign-in", async () => {
  const repo = await repository(guest, null);
  const { status, number, createdAt, ...payload } = orderData();
  assert.equal(status, "Por aprobar");
  assert.equal(number, 1);
  assert.ok(createdAt);
  const first = await assertSucceeds(repo.create(payload));
  const second = await assertSucceeds(repo.create(payload));
  assert.equal(first.number, 1);
  assert.equal(second.number, 2);
  assert.notEqual(first.id, second.id);
  const stored = (await getDoc(doc(admin, "orders", first.id))).data();
  assert.equal(stored.status, "Por aprobar");
  assert.ok(stored.createdAt.toMillis() > 1000);
  assert.deepEqual(stored.items, payload.items);
});

test("checkout cannot create approved orders or inject reviewer fields", async () => {
  const counterRef = doc(guest, "counters", "orders");
  for (const overrides of [{ status: "Despacho" }, { paymentReviewedBy: "owner" }]) {
    const batch = writeBatch(guest);
    batch.set(counterRef, { next: 1 });
    batch.set(doc(guest, "orders", `bad-${counter++}`), orderData({ createdAt: serverTimestamp(), ...overrides }));
    await assertFails(batch.commit());
  }
});

test("legacy checkout can still create Por verificar while clients update", async () => {
  const batch = writeBatch(guest);
  batch.set(doc(guest, "counters", "orders"), { next: 1 });
  batch.set(doc(guest, "orders", "legacy"), orderData({ status: "Por verificar", createdAt: serverTimestamp() }));
  await assertSucceeds(batch.commit());
});

test("customers cannot read orders, list personal data, change state or delete", async () => {
  await seed();
  const user = env.authenticatedContext("customer", { email: "customer@example.test" }).firestore();
  for (const db of [guest, user]) {
    await assertFails(getDoc(doc(db, "orders", "one")));
    await assertFails(getDocs(collection(db, "orders")));
    await assertFails(updateDoc(doc(db, "orders", "one"), { status: "Despacho" }));
    await assertFails(deleteDoc(doc(db, "orders", "one")));
  }
});

test("approval records the authenticated admin, payment and one immutable event", async () => {
  await seed();
  const repo = await repository();
  await assertSucceeds(repo.transition("one", "Por aprobar", "Despacho"));
  const order = (await getDoc(doc(admin, "orders", "one"))).data();
  const history = await getDocs(collection(admin, "orders", "one", "history"));
  assert.equal(order.status, "Despacho");
  assert.equal(order.paymentStatus, "Validado");
  assert.equal(order.paymentReviewedBy, "owner");
  assert.equal(history.size, 1);
  const event = history.docs[0].data();
  assert.equal(event.actorUid, "owner");
  assert.equal(event.actorEmail, email);
  assert.equal(event.fromStatus, "Por aprobar");
  assert.equal(event.toStatus, "Despacho");
  assert.equal(order.lastEventId, history.docs[0].id);
  assert.equal(order.paymentReviewedAt.toMillis(), event.createdAt.toMillis());
});

test("rules reject an approval without history or without payment validation", async () => {
  await seed();
  await assertFails(rawTransition("Despacho", { omitHistory: true }));
  await assertFails(rawTransition("Despacho", { patch: { paymentStatus: "Pendiente" } }));
  assert.equal((await getDoc(doc(admin, "orders", "one"))).data().status, "Por aprobar");
  assert.equal((await getDocs(collection(admin, "orders", "one", "history"))).size, 0);
});

test("admin cannot impersonate another UID or email in the audit event", async () => {
  await seed();
  await assertFails(rawTransition("Despacho", { event: { actorUid: "second-admin" } }));
  await assertFails(rawTransition("Despacho", { event: { actorEmail: "someone-else@example.test" } }));
  await assertFails(rawTransition("Despacho", { patch: { paymentReviewedBy: "second-admin" } }));
});

test("a non-admin cannot approve even with a well-formed audit event", async () => {
  await seed();
  const user = env.authenticatedContext("customer", { email: "customer@example.test" }).firestore();
  await assertFails(rawTransition("Despacho", { db: user, uid: "customer", actorEmail: "customer@example.test" }));
});

test("cancellation requires a nonblank reason and retains the order", async () => {
  await seed();
  const repo = await repository();
  await assert.rejects(repo.transition("one", "Por aprobar", "Cancelado", "   "), /motivo/);
  await assertFails(rawTransition("Cancelado", { reason: " \n\t " }));
  await assertSucceeds(repo.transition("one", "Por aprobar", "Cancelado", "Pago no recibido.\nCliente avisado."));
  const order = (await getDoc(doc(admin, "orders", "one"))).data();
  assert.equal(order.status, "Cancelado");
  assert.match(order.cancelReason, /Pago no recibido/);
  assert.equal(order.items.length, 1);
  assert.equal((await getDocs(collection(admin, "orders"))).size, 1);
});

test("a second admin cancels an approved order while preserving payment and prior history", async () => {
  await seed();
  const repo = await repository();
  await repo.transition("one", "Por aprobar", "Despacho");
  const secondDb = env.authenticatedContext("second-admin", { email: "second@example.test" }).firestore();
  const secondRepo = await repository(secondDb, { uid: "second-admin", email: "second@example.test" });
  await assertSucceeds(secondRepo.transition("one", "Despacho", "Cancelado", "Solicitud del cliente"));
  const order = (await getDoc(doc(admin, "orders", "one"))).data();
  assert.equal(order.paymentReviewedBy, "owner");
  assert.equal(order.paymentStatus, "Validado");
  assert.equal(order.updatedBy, "second-admin");
  const history = await getDocs(collection(admin, "orders", "one", "history"));
  assert.equal(history.size, 2);
  assert.deepEqual(new Set(history.docs.map((item) => item.data().actorEmail)), new Set([email, "second@example.test"]));
});

test("pending orders cannot skip approval and delivered orders stay in the list", async () => {
  await seed();
  await assertFails(rawTransition("Entregado"));
  const repo = await repository();
  await repo.transition("one", "Por aprobar", "Despacho");
  await assertSucceeds(repo.transition("one", "Despacho", "Entregado"));
  assert.equal((await getDocs(collection(admin, "orders"))).size, 1);
  assert.equal((await getDocs(collection(admin, "orders", "one", "history"))).size, 2);
  await assertFails(rawTransition("Cancelado", { reason: "No permitido" }));
});

test("a stale approval cannot overwrite a cancellation or append another event", async () => {
  await seed();
  const repo = await repository();
  await repo.transition("one", "Por aprobar", "Cancelado", "Transferencia no recibida");
  await assert.rejects(repo.transition("one", "Por aprobar", "Despacho"), /Otro administrador/);
  assert.equal((await getDoc(doc(admin, "orders", "one"))).data().status, "Cancelado");
  assert.equal((await getDocs(collection(admin, "orders", "one", "history"))).size, 1);
});

test("admins cannot rewrite or delete existing history, or delete an order", async () => {
  await seed();
  const repo = await repository();
  await repo.transition("one", "Por aprobar", "Despacho");
  const eventRef = (await getDocs(collection(admin, "orders", "one", "history"))).docs[0].ref;
  await assertFails(updateDoc(eventRef, { actorUid: "second-admin" }));
  await assertFails(deleteDoc(eventRef));
  await assertFails(deleteDoc(doc(admin, "orders", "one")));
  await assertFails(setDoc(doc(collection(admin, "orders", "one", "history")), { fromStatus: "Por aprobar", toStatus: "Despacho", actorUid: "owner", actorEmail: email, createdAt: serverTimestamp(), reason: "" }));
});

test("workflow cannot change order totals, items, receipt or customer data", async () => {
  await seed();
  for (const patch of [{ total: 1 }, { items: [] }, { comprobante: "other.jpg" }, { customerName: "Changed" }]) {
    await assertFails(rawTransition("Despacho", { patch }));
  }
});

test("legacy pending orders can be reviewed without migration", async () => {
  await seed({ status: "Por verificar" });
  const repo = await repository();
  await assertSucceeds(repo.transition("one", "Por verificar", "Despacho"));
  const event = (await getDocs(collection(admin, "orders", "one", "history"))).docs[0].data();
  assert.equal(event.fromStatus, "Por verificar");
  assert.equal(normalizeStatus(event.fromStatus), "Por aprobar");
});

test("legacy dispatched orders can finish without inventing a prior payment reviewer", async () => {
  await seed({ status: "En producción" });
  const repo = await repository();
  await assertSucceeds(repo.transition("one", "En producción", "Entregado"));
  const order = (await getDoc(doc(admin, "orders", "one"))).data();
  assert.equal(order.status, "Entregado");
  assert.equal(order.paymentReviewedBy, undefined);
});

test("missing receipt cannot be approved in domain or in rules", async () => {
  await seed({ comprobante: "" });
  const repo = await repository();
  await assert.rejects(repo.transition("one", "Por aprobar", "Despacho"), /comprobante/);
  await assertFails(rawTransition("Despacho"));
});

test("domain normalizes legacy states and rejects reopening terminal orders", () => {
  assert.equal(normalizeStatus("Por verificar"), "Por aprobar");
  assert.equal(normalizeStatus("Listo para entrega"), "Despacho");
  assert.throws(() => validateTransition({ status: "Cancelado" }, "Despacho"), /no está permitido/);
  assert.throws(() => validateTransition({ status: "Entregado" }, "Cancelado", "Motivo"), /no está permitido/);
});
