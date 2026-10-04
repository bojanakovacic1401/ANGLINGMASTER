import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import bcrypt from "bcryptjs";
import { WholesaleService } from "../src/Services/WholesaleService";
const input = { email: "buyer@example.invalid", name: "Test", lastname: "Buyer", companyName: "Test firma", pib: "123456789", registrationNumber: "12345678", address: "Test 1", city: "Novi Sad", postalCode: "21000", phone: "060111222", shippingCost: "500.00" };
function fixture(existing?: { user_id: number; role: string; is_active: boolean; password_hash: string }) {
  const state = { user: existing ? { ...existing, email: input.email, email_verified_at: null as Date | null } : null as any,
    account: null as any, invitation: null as any, rawToken: "", revoked: false, committed: false };
  let before: any;
  const connection = {
    beginTransaction: async () => { before = { ...state, user: state.user && { ...state.user }, account: state.account && { ...state.account }, invitation: state.invitation && { ...state.invitation } }; },
    commit: async () => { state.committed = true; }, rollback: async () => { Object.assign(state, before); }, release: () => {},
    query: async (sql: string, values: any[] = []) => {
      if (sql.startsWith("SELECT user_id, role, is_active FROM users")) return [state.user ? [state.user] : [], []];
      if (sql.startsWith("INSERT INTO users")) { state.user = { user_id: 1, role: "user", is_active: true, email: values[3], password_hash: values[4], email_verified_at: null }; return [{ insertId: 1 }, []]; }
      if (sql.trim().startsWith("INSERT INTO b2b_accounts")) { state.account = { user_id: values[0], company_name: values[1], pib: values[2], registration_number: values[3], address: values[4], city: values[5], postal_code: values[6], phone: values[7], shipping_cost: values[8], is_active: true }; return [{ affectedRows: 1 }, []]; }
      if (sql.startsWith("INSERT INTO b2b_invitations")) { state.invitation = { user_id: values[0], token_hash: values[1], expires_at: new Date(Date.now() + 86400_000), used_at: null }; return [{ affectedRows: 1 }, []]; }
      if (sql.startsWith("SELECT user_id FROM b2b_invitations")) return [state.invitation?.token_hash === values[0] ? [{ user_id: 1 }] : [], []];
      if (sql.startsWith("SELECT user_id FROM users")) return [state.user?.is_active && state.user.role === "user" ? [state.user] : [], []];
      if (sql.startsWith("SELECT * FROM b2b_accounts")) return [state.account ? [state.account] : [], []];
      if (sql.startsWith("UPDATE b2b_invitations")) {
        const valid = state.invitation && state.invitation.token_hash === values[1] && !state.invitation.used_at && state.invitation.expires_at > new Date();
        if (valid) state.invitation.used_at = new Date(); return [{ affectedRows: valid ? 1 : 0 }, []];
      }
      if (sql.startsWith("UPDATE users")) { state.user.password_hash = values[0]; state.user.email_verified_at = new Date(); return [{ affectedRows: 1 }, []]; }
      if (sql.startsWith("UPDATE user_sessions")) { state.revoked = true; return [{ affectedRows: 1 }, []]; }
      throw new Error(`Unexpected SQL: ${sql}`);
    },
  };
  const db = { query: connection.query, getConnection: async () => connection };
  const email = { sendWholesaleInvitation: async (_email: string, token: string, passed: unknown) => { assert.equal(passed, connection); state.rawToken = token; } };
  return { state, service: new WholesaleService(db as any, email as any) };
}
test("admin creates an ordinary user with a random unknown password and a hashed single-use invitation", async () => {
  const { state, service } = fixture();
  const result = await service.approve(input, 9);
  assert.equal(result.created, true); assert.equal(state.user.role, "user"); assert.ok(state.committed);
  assert.notEqual(state.invitation.token_hash, state.rawToken);
  assert.equal(state.invitation.token_hash, createHash("sha256").update(state.rawToken).digest("hex"));
  assert.ok(state.user.password_hash.startsWith("$2"));
});
test("existing retail users gain approved B2B access without password replacement or a new account", async () => {
  const { state, service } = fixture({ user_id: 1, role: "user", is_active: true, password_hash: "existing-password-hash" });
  const result = await service.approve(input, 9);
  assert.equal(result.created, false); assert.equal(state.user.password_hash, "existing-password-hash"); assert.equal(state.invitation, null);
});
test("activation verifies the email, sets the buyer password and revokes sessions; a replay fails", async () => {
  const { state, service } = fixture(); await service.approve(input, 9);
  await service.activate(state.rawToken, "My-new-b2b-password-123!");
  assert.ok(await bcrypt.compare("My-new-b2b-password-123!", state.user.password_hash));
  assert.ok(state.user.email_verified_at); assert.ok(state.revoked);
  await assert.rejects(service.activate(state.rawToken, "Other-new-password-123!"), /istekao|iskorišćen/);
});
test("expired, deactivated and invalid invitations do not change passwords", async () => {
  for (const kind of ["expired", "inactive", "invalid"]) {
    const { state, service } = fixture(); await service.approve(input, 9); const original = state.user.password_hash;
    if (kind === "expired") state.invitation.expires_at = new Date(Date.now() - 1000);
    if (kind === "inactive") state.account.is_active = false;
    await assert.rejects(service.activate(kind === "invalid" ? "x".repeat(43) : state.rawToken, "My-new-b2b-password-123!"));
    assert.equal(state.user.password_hash, original); assert.equal(state.invitation.used_at, null);
  }
});
test("admin/inactive users and invalid business/price fields are rejected", async () => {
  for (const existing of [{ role: "admin", is_active: true }, { role: "user", is_active: false }]) {
    const { service } = fixture({ user_id: 1, password_hash: "old", ...existing }); await assert.rejects(service.approve(input, 9));
  }
  for (const change of [{ pib: "123" }, { registrationNumber: "bad" }, { shippingCost: "-1" }, { shippingCost: "10.123" }]) {
    const { service } = fixture(); await assert.rejects(service.approve({ ...input, ...change }, 9));
  }
});
