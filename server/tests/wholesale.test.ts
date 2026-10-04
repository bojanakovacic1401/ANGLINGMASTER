import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { validateWholesalePacks, WholesaleRule, WholesaleLine } from "../src/Domain/wholesale";
const rule: WholesaleRule = { productId: 1, enabled: true, unitPrice: "300.00", packSize: 12, mode: "both", allowedVariantIds: [null, 11, 12], variantPrices: { "12": "350.00" } };
const rules = new Map([[1, rule]]);
const fixed = (quantity = 24): WholesaleLine[] => [{ productId: 1, variantId: 11, quantity, pack: { id: randomUUID(), mode: "fixed", size: 12, count: 2 } }];
const mixed = (): WholesaleLine[] => {
  const pack = { id: randomUUID(), mode: "mixed" as const, size: 12, count: 2 };
  return [{ productId: 1, variantId: 11, quantity: 8, pack }, { productId: 1, variantId: 12, quantity: 16, pack }];
};
test("retail checkout accepts ordinary quantities and rejects any B2B metadata", () => {
  assert.doesNotThrow(() => validateWholesalePacks([{ productId: 1, quantity: 7 }], rules, false));
  assert.throws(() => validateWholesalePacks(fixed(), rules, false), /odobren B2B/);
});
test("fixed and mixed packs support multiple complete identical packages", () => {
  assert.doesNotThrow(() => validateWholesalePacks(fixed(), rules, true));
  assert.doesNotThrow(() => validateWholesalePacks(mixed(), rules, true));
});
test("wholesale cannot order ordinary units, a disabled product or a partial package", () => {
  assert.throws(() => validateWholesalePacks([{ productId: 1, quantity: 12 }], rules, true));
  assert.throws(() => validateWholesalePacks(fixed(), new Map([[1, { ...rule, enabled: false }]]), true));
  assert.throws(() => validateWholesalePacks(fixed(23), rules, true));
  assert.throws(() => validateWholesalePacks(fixed(22), rules, true));
});
test("a mixed group cannot spoof product identity, size, count, mode or allowed variants", () => {
  for (const change of [
    (l: WholesaleLine[]) => { l[1].productId = 2; },
    (l: WholesaleLine[]) => { l[1].variantId = 99; },
    (l: WholesaleLine[]) => { l[1].pack = { ...l[1].pack!, count: 1 }; },
    (l: WholesaleLine[]) => { l[1].pack = { ...l[1].pack!, size: 6 }; },
    (l: WholesaleLine[]) => { l[1].pack = { ...l[1].pack!, mode: "fixed" }; },
    (l: WholesaleLine[]) => { l[1].quantity = 15; },
  ]) { const lines = mixed(); change(lines); assert.throws(() => validateWholesalePacks(lines, new Map([...rules, [2, { ...rule, productId: 2 }]]), true)); }
});
test("fixed packages cannot mix variants and fixed-only products reject mixed packages", () => {
  const lines = mixed().map(l => ({ ...l, pack: { ...l.pack!, mode: "fixed" as const } }));
  assert.throws(() => validateWholesalePacks(lines, rules, true));
  assert.throws(() => validateWholesalePacks(mixed(), new Map([[1, { ...rule, mode: "fixed" }]]), true));
});
test("duplicate variants and inconsistent per-package contents are rejected", () => {
  const lines = mixed(); lines[1].variantId = 11;
  assert.throws(() => validateWholesalePacks(lines, rules, true));
  const bad = mixed(); bad[0].quantity = 9; bad[1].quantity = 15;
  assert.throws(() => validateWholesalePacks(bad, rules, true));
});
test("independent groups may use the same SKU, but identical IDs cannot cross products", () => {
  assert.doesNotThrow(() => validateWholesalePacks([...fixed(), ...fixed()], rules, true));
  const lines = [...fixed(), ...fixed()]; lines[1].productId = 2; lines[1].pack = { ...lines[0].pack! };
  assert.throws(() => validateWholesalePacks(lines, new Map([...rules, [2, { ...rule, productId: 2 }]]), true));
});
test("equivalent pack metadata is accepted regardless of JSON property ordering", () => {
  const lines = mixed(), p = lines[1].pack!;
  lines[1].pack = { count: p.count, size: p.size, mode: p.mode, id: p.id };
  assert.doesNotThrow(() => validateWholesalePacks(lines, rules, true));
});
