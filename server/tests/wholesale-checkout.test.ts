import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { OrderService, CheckoutInput } from "../src/Services/OrderService";
import { WholesaleService } from "../src/Services/WholesaleService";
import { PaymentMethod, ShippingMethod } from "../src/Domain/enums/OrderStatus";
import { Product } from "../src/Domain/models/Product";
import { ProductVariant } from "../src/Domain/models/ProductVariant";

function fixture({ active = true, stock = 1000, enabled = true } = {}) {
  const state = { stock: new Map([[11, stock], [12, stock]]), inserted: [] as Array<{ sql: string; values: any[] }>, committed: false, rolledBack: false };
  let initialStock: Map<number, number>, insertId = 0;
  const account = { user_id: 1, company_name: "Test firma", pib: "123456789", registration_number: "12345678", address: "Test 1", city: "Novi Sad", postal_code: "21000", phone: "060111222", shipping_cost: "500.00", is_active: active };
  const rule = { product_id: 1, is_enabled: enabled, unit_price: "300.00", pack_size: 12, pack_mode: "both", allowed_variant_ids: [11, 12], variant_prices: { "12": "350.00" } };
  const connection = {
    beginTransaction: async () => { initialStock = new Map(state.stock); },
    commit: async () => { state.committed = true; },
    rollback: async () => { state.rolledBack = true; state.stock = initialStock; state.inserted = []; },
    release: () => {},
    query: async (raw: string, values: any[] = []) => {
      const sql = raw.replace(/\s+/g, " ").trim();
      if (sql.includes("FROM orders WHERE checkout_key")) return [[], []];
      if (sql.includes("COUNT(*) AS total")) return [[{ total: 0 }], []];
      if (sql.includes("SELECT user_id") && sql.includes("FROM users")) return [[{ user_id: 1 }], []];
      if (sql.includes("SELECT email_verified_at")) return [[{ email_verified_at: new Date() }], []];
      if (sql.includes("FROM b2b_accounts")) return [[account], []];
      if (sql.includes("FROM b2b_product_rules")) return [[rule], []];
      if (sql === "SELECT product_id FROM product WHERE product_id = ? FOR UPDATE") return [[{ product_id: 1 }], []];
      if (sql.startsWith("SELECT") && sql.includes("FROM product_variants")) return [[{ variant_id: values[0], product_id: 1, sku: `SKU${values[0]}`, aroma: `Aroma ${values[0]}`, size_label: null, package_label: null, price: "450.00", stock: state.stock.get(values[0]), is_active: true }], []];
      if (sql.startsWith("SELECT") && sql.includes("FROM product ")) return [[{ product_id: 1, sku: "BASE", product_name: "Wafters", product_price: "450.00", discount_percent: 20, fiscal_tax_label: "A", stock: 0, shipping_weight_grams: 500, is_active: true }], []];
      if (sql.startsWith("UPDATE product_variants")) {
        const [quantity, id] = values, remaining = state.stock.get(id)!;
        if (remaining < quantity) return [{ affectedRows: 0 }, []];
        state.stock.set(id, remaining - quantity); return [{ affectedRows: 1 }, []];
      }
      if (sql.startsWith("INSERT")) { state.inserted.push({ sql, values }); return [{ insertId: ++insertId, affectedRows: 1 }, []]; }
      throw new Error(`Unexpected SQL in test: ${sql}`);
    },
  };
  const db = { query: connection.query, getConnection: async () => connection };
  const email = { sendOrderCreated: async () => {}, sendOrderApproved: async () => {}, sendAdminOrderCreated: async () => {} };
  const wholesale = new WholesaleService(db as any, email as any);
  const service = new OrderService(db as any, {} as any, {} as any, email as any, wholesale);
  return { state, service, wholesale };
}
function payload(count = 2): CheckoutInput {
  const pack = { id: randomUUID(), mode: "mixed" as const, size: 12, count };
  return { items: [{ productId: 1, variantId: 11, quantity: 4 * count, pack }, { productId: 1, variantId: 12, quantity: 8 * count, pack }],
    paymentMethod: PaymentMethod.CASH, shippingMethod: ShippingMethod.DELIVERY, customerName: "Test User", customerEmail: "buyer@example.invalid", customerPhone: "060111222",
    addressLine: "Test 1", city: "Novi Sad", postalCode: "21000", countryCode: "RS", termsAccepted: true };
}
test("checkout charges server B2B amounts without retail discount, records packs and consumes actual SKU stock", async () => {
  const { service, state } = fixture(), input = payload();
  const result = await service.createOrder(1, input, randomUUID());
  assert.equal(result.order.subtotal, "8000.00"); assert.equal(result.order.shippingCost, "500.00"); assert.equal(result.order.totalAmount, "8500.00");
  assert.deepEqual(result.items.map(i => [i.quantity, i.unitPrice]), [[8, "300.00"], [16, "350.00"]]);
  assert.equal(state.stock.get(11), 992); assert.equal(state.stock.get(12), 984);
  assert.equal(result.order.wholesale?.packs.length, 1); assert.equal(result.order.wholesale?.packs[0].count, 2);
  assert.deepEqual(result.order.wholesale?.packs[0].contents.map(c => c.quantity), [8, 16]);
  assert.ok(state.inserted.some(i => i.sql.startsWith("INSERT INTO b2b_order_details"))); assert.ok(state.committed);
});
test("wholesale orders above retail value and weight limits use the agreed delivery fee", async () => {
  const { service } = fixture(); const result = await service.createOrder(1, payload(20), randomUUID());
  assert.equal(result.order.subtotal, "80000.00"); assert.equal(result.order.shippingCost, "500.00");
});
test("duplicate SKUs in different packs are merged for stock while composition remains distinct", async () => {
  const { service, state } = fixture(), input = payload(1); input.items.push(...payload(1).items);
  const result = await service.createOrder(1, input, randomUUID());
  assert.equal(result.items.length, 2); assert.equal(result.items[0].quantity, 8);
  assert.equal(result.order.wholesale?.packs.length, 2); assert.equal(state.stock.get(11), 992);
});
test("aggregate stock failure rolls back every SKU and does not commit an order", async () => {
  const { service, state } = fixture({ stock: 10 });
  await assert.rejects(service.createOrder(1, payload(), randomUUID()), /Not enough stock/);
  assert.ok(state.rolledBack); assert.equal(state.committed, false); assert.equal(state.stock.get(11), 10); assert.equal(state.inserted.length, 0);
});
test("deactivated accounts and disabled wholesale products cannot submit B2B packs", async () => {
  for (const config of [{ active: false }, { enabled: false }]) {
    const { service, state } = fixture(config);
    await assert.rejects(service.createOrder(1, payload(), randomUUID())); assert.equal(state.committed, false);
  }
});
test("ordinary retail checkout still uses retail discounts and never receives wholesale prices", async () => {
  const { service } = fixture({ active: false }), input = payload(1);
  input.items = [{ productId: 1, variantId: 11, quantity: 1 }];
  const result = await service.createOrder(1, input, randomUUID());
  assert.equal(result.items[0].unitPrice, "360.00"); assert.equal(result.order.wholesale, null);
});
test("catalog uses authenticated account state and final variant prices, while guests receive the original retail product", async () => {
  const { wholesale } = fixture();
  const product = new Product(); product.id = 1; product.price = "450.00"; product.discountPercent = 20;
  const variant = new ProductVariant(); variant.id = 12; variant.price = "500.00"; product.variants = [variant];
  const [guest] = await wholesale.catalog([product], null); assert.equal(guest.price, "450.00"); assert.equal(guest.discountPercent, 20); assert.equal("wholesale" in guest, false);
  const [buyer] = await wholesale.catalog([product], 1); assert.equal(buyer.price, "300.00"); assert.equal(buyer.discountPercent, 0); assert.equal(buyer.variants[0].price, "350.00");
  assert.equal(product.price, "450.00"); assert.equal(product.variants[0].price, "500.00");
});
