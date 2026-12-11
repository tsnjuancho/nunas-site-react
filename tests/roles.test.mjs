import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { readFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { assertFails, assertSucceeds, initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, Timestamp, updateDoc, writeBatch } from "firebase/firestore";
import { hashInviteToken, inviteState, newInviteToken, roleFor } from "../client/src/features/team/domain/access.js";

const ownerEmail = "owner@example.test";
const inviteEmail = "companion@example.test";
const token = "a".repeat(64);
let inviteId, env, ownerDb, adminDb, recipientDb;
let count = 0;
const repositoryUrl = new URL("./node_modules/.cache/teamRepository-test.mjs", import.meta.url);
before(async () => {
  if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error("Run npm test to use the local emulator.");
  env = await initializeTestEnvironment({ projectId: "demo-nunas-orders", firestore: { rules: await readFile(new URL("../firestore.rules", import.meta.url), "utf8") } });
  inviteId = await hashInviteToken(token);
  await mkdir(new URL("./node_modules/.cache/", import.meta.url), { recursive: true });
  await build({
    entryPoints: [fileURLToPath(new URL("../client/src/features/team/repository/teamRepository.js", import.meta.url))],
    outfile: fileURLToPath(repositoryUrl), bundle: true, platform: "node", format: "esm", packages: "external",
    plugins: [{ name: "firebase-role-test", setup(builder) {
      builder.onResolve({ filter: /lib\/firebase$/ }, () => ({ path: "firebase-test-context", namespace: "test" }));
      builder.onLoad({ filter: /.*/, namespace: "test" }, () => ({ contents: "export const db = globalThis.__roleTests.db; export const auth = globalThis.__roleTests.auth;" }));
    } }],
  });
});
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, "admins", "owner"), { role: "sysadmin", active: true, email: ownerEmail });
    await setDoc(doc(db, "admins", "admin"), { role: "admin", active: true, email: "admin@example.test" });
    await setDoc(doc(db, "admins", "legacy"), { name: "Legacy admin" });
  });
  ownerDb = env.authenticatedContext("owner", { email: ownerEmail }).firestore();
  adminDb = env.authenticatedContext("admin", { email: "admin@example.test" }).firestore();
  recipientDb = env.authenticatedContext("recipient", { email: inviteEmail, email_verified: true }).firestore();
});
after(async () => { await env?.cleanup(); });
const invitation = (overrides = {}) => ({ email: inviteEmail, role: "admin", status: "pending", createdBy: "owner", createdAt: serverTimestamp(), expiresAt: Timestamp.fromMillis(Date.now() + 48 * 3600000), ...overrides });
async function createInvite(overrides = {}) { await setDoc(doc(ownerDb, "adminInvites", inviteId), invitation(overrides)); }
async function repository(db = ownerDb, user = { uid: "owner", email: ownerEmail, emailVerified: true }) {
  globalThis.__roleTests = { db, auth: { currentUser: user } };
  return (await import(`${repositoryUrl.href}?case=${count++}`)).teamRepository;
}
async function rawAccept(db = recipientDb, uid = "recipient", profile = {}) {
  const batch = writeBatch(db);
  batch.set(doc(db, "admins", uid), { email: inviteEmail, role: "admin", active: true, createdAt: serverTimestamp(), createdBy: "owner", inviteId, ...profile });
  batch.update(doc(db, "adminInvites", inviteId), { status: "accepted", acceptedBy: uid, acceptedAt: serverTimestamp() });
  return batch.commit();
}

test("only sysadmin lists team and invitations; admins only read their own profile", async () => {
  await assertSucceeds(getDocs(collection(ownerDb, "admins")));
  await assertSucceeds(getDocs(collection(ownerDb, "adminInvites")));
  await assertSucceeds(getDoc(doc(adminDb, "admins", "admin")));
  await assertFails(getDocs(collection(adminDb, "admins")));
  await assertFails(getDocs(collection(adminDb, "adminInvites")));
  await assertFails(getDoc(doc(adminDb, "admins", "owner")));
});
test("all admins edit the same catalog documents without user ownership", async () => {
  await assertSucceeds(setDoc(doc(ownerDb, "products", "shared-cake"), { name: "Queque", price: 10000 }));
  await assertSucceeds(updateDoc(doc(adminDb, "products", "shared-cake"), { price: 12000 }));
  const legacyDb = env.authenticatedContext("legacy").firestore();
  await assertSucceeds(updateDoc(doc(legacyDb, "products", "shared-cake"), { name: "Queque compartido" }));
  assert.equal((await getDoc(doc(ownerDb, "products", "shared-cake"))).data().price, 12000);
  await assertFails(updateDoc(doc(env.unauthenticatedContext().firestore(), "products", "shared-cake"), { price: 1 }));
});
test("sysadmin generates a 48-hour email-bound link and only stores its hash", async () => {
  const repo = await repository();
  const result = await assertSucceeds(repo.createInvite(" Companion@Example.Test ", "https://nunas.example.test"));
  const url = new URL(result.url);
  const secret = new URLSearchParams(url.hash.slice(1)).get("token");
  assert.equal(url.search, "");
  assert.equal(url.pathname, "/admin/invitacion");
  assert.equal(await hashInviteToken(secret), result.id);
  const saved = (await getDoc(doc(ownerDb, "adminInvites", result.id))).data();
  assert.equal(saved.email, inviteEmail);
  assert.equal(saved.role, "admin");
  assert.equal(saved.createdBy, "owner");
  assert.ok(saved.expiresAt.toMillis() > Date.now() + 47 * 3600000);
  assert.equal(JSON.stringify(saved).includes(secret), false);
});
test("admins and guests cannot invite; invitations cannot grant sysadmin or exceed seven days", async () => {
  for (const db of [adminDb, env.unauthenticatedContext().firestore()]) await assertFails(setDoc(doc(db, "adminInvites", inviteId), invitation()));
  for (const fields of [{ role: "sysadmin" }, { createdBy: "admin" }, { expiresAt: Timestamp.fromMillis(Date.now() + 8 * 86400000) }]) await assertFails(setDoc(doc(ownerDb, "adminInvites", inviteId), invitation(fields)));
});
test("verified recipient becomes admin and consumes the invitation atomically", async () => {
  await createInvite();
  const repo = await repository(recipientDb, { uid: "recipient", email: inviteEmail, emailVerified: true });
  await assertSucceeds(repo.acceptInvite(token));
  const profile = (await getDoc(doc(ownerDb, "admins", "recipient"))).data();
  const invite = (await getDoc(doc(ownerDb, "adminInvites", inviteId))).data();
  assert.equal(profile.role, "admin"); assert.equal(profile.createdBy, "owner"); assert.equal(profile.inviteId, inviteId);
  assert.equal(invite.acceptedBy, "recipient"); assert.equal(invite.status, "accepted");
  assert.equal(invite.acceptedAt.toMillis(), profile.createdAt.toMillis());
});
test("rules reject unverified email even if a modified frontend claims verification", async () => {
  await createInvite();
  const db = env.authenticatedContext("recipient", { email: inviteEmail, email_verified: false }).firestore();
  await assertFails(rawAccept(db));
  assert.equal((await getDoc(doc(ownerDb, "adminInvites", inviteId))).data().status, "pending");
});
test("a forwarded invitation is not readable or redeemable by another email", async () => {
  await createInvite();
  const db = env.authenticatedContext("other", { email: "other@example.test", email_verified: true }).firestore();
  await assertFails(getDoc(doc(db, "adminInvites", inviteId)));
  await assertFails(rawAccept(db, "other", { email: "other@example.test" }));
});
test("recipient email comparison is case insensitive", async () => {
  await createInvite();
  const db = env.authenticatedContext("recipient", { email: "Companion@Example.Test", email_verified: true }).firestore();
  await assertSucceeds(rawAccept(db));
});
test("redeeming cannot elevate roles, substitute inviter, or omit one of the paired writes", async () => {
  await createInvite();
  await assertFails(rawAccept(recipientDb, "recipient", { role: "sysadmin" }));
  await assertFails(rawAccept(recipientDb, "recipient", { createdBy: "admin" }));
  await assertFails(setDoc(doc(recipientDb, "admins", "recipient"), { email: inviteEmail, role: "admin", active: true, createdBy: "owner", createdAt: serverTimestamp(), inviteId }));
  await assertFails(updateDoc(doc(recipientDb, "adminInvites", inviteId), { status: "accepted", acceptedBy: "recipient", acceptedAt: serverTimestamp() }));
});
test("accepted invitations cannot be reused, revoked retroactively or deleted", async () => {
  await createInvite(); await rawAccept();
  const db = env.authenticatedContext("another-uid", { email: inviteEmail, email_verified: true }).firestore();
  await assertFails(rawAccept(db, "another-uid"));
  await assertFails(deleteDoc(doc(ownerDb, "adminInvites", inviteId)));
  const repo = await repository(); await assertFails(repo.revokeInvite(inviteId));
});
test("revocation preserves who revoked and blocks redemption and reopening", async () => {
  await createInvite(); const repo = await repository(); await assertSucceeds(repo.revokeInvite(inviteId));
  const saved = (await getDoc(doc(ownerDb, "adminInvites", inviteId))).data();
  assert.equal(saved.status, "revoked"); assert.equal(saved.revokedBy, "owner"); assert.ok(saved.revokedAt);
  await assertFails(rawAccept());
  await assertFails(updateDoc(doc(ownerDb, "adminInvites", inviteId), { status: "pending" }));
});
test("expired links and links from a disabled sysadmin cannot be used", async () => {
  await env.withSecurityRulesDisabled(async (context) => setDoc(doc(context.firestore(), "adminInvites", inviteId), invitation({ expiresAt: Timestamp.fromMillis(Date.now() - 1000) })));
  await assertFails(rawAccept());
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), "adminInvites", inviteId), invitation());
    await updateDoc(doc(context.firestore(), "admins", "owner"), { active: false });
  });
  await assertFails(rawAccept());
});
test("sysadmin can suspend and restore admins but cannot change roles or disable self", async () => {
  const repo = await repository(); await assertSucceeds(repo.setActive("admin", false));
  assert.equal((await getDoc(doc(ownerDb, "admins", "admin"))).data().updatedBy, "owner");
  await assertFails(setDoc(doc(adminDb, "products", "blocked"), { name: "No" }));
  await assertFails(getDocs(collection(adminDb, "orders")));
  await assertFails(updateDoc(doc(adminDb, "admins", "admin"), { active: true, updatedBy: "admin", updatedAt: serverTimestamp() }));
  await assertSucceeds(repo.setActive("admin", true));
  await assertSucceeds(setDoc(doc(adminDb, "products", "restored"), { name: "Sí" }));
  await assertFails(updateDoc(doc(ownerDb, "admins", "owner"), { active: false, updatedBy: "owner", updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(doc(ownerDb, "admins", "admin"), { role: "sysadmin", updatedBy: "owner", updatedAt: serverTimestamp() }));
  await assertFails(deleteDoc(doc(ownerDb, "admins", "admin")));
});
test("disabled admins cannot reactivate themselves through another invitation", async () => {
  await createInvite({ email: "admin@example.test" }); const repo = await repository(); await repo.setActive("admin", false);
  const db = env.authenticatedContext("admin", { email: "admin@example.test", email_verified: true }).firestore();
  await assertFails(rawAccept(db, "admin", { email: "admin@example.test" }));
});
test("legacy admins are preserved; disabled and unknown roles fail closed", () => {
  assert.equal(roleFor({ name: "Legacy" }), "admin");
  assert.equal(roleFor({ role: "sysadmin", active: true }), "sysadmin");
  assert.equal(roleFor({ role: "admin", active: false }), null);
  assert.equal(roleFor({ role: "owner" }), null);
  assert.equal(roleFor({ role: "admin", active: "true" }), null);
  assert.equal(roleFor(null), null);
  assert.equal(newInviteToken().length, 64);
  assert.equal(inviteState({ status: "pending", expiresAt: Timestamp.fromMillis(0) }), "expired");
});
