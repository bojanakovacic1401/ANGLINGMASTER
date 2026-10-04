import assert from 'node:assert/strict';
import test from 'node:test';
import { Product } from '../src/Domain/models/Product';
import { normalizeProductSubcategories } from '../src/Domain/productSubcategories';
import { ProductService } from '../src/Services/ProductService';
import { ProductRepository } from '../src/Database/repositories/ProductRepository';
import { validateCreateProductRequest, validateUpdateProductRequest } from '../src/WebAPI/validation/requestSchemas';
import { activeProductVariants } from '../../client/src/features/admin/productEditor.helpers';

const child = { category: 'Wafters', name: 'Premium' };
const payload = { sku: 'TEST-1', name: 'Test', price: '400.00', discountPercent: 0, description: null, shortDescription: null,
  image: null, stock: 12, shippingWeightGrams: 500, category: 'Wafters', categories: ['Wafters'], fiscalTaxLabel: 'A', subcategories: [child] };

test('subcategories retain their parent; the same child name under different parents remains distinct', () => {
  assert.deepEqual(normalizeProductSubcategories([child, { category: ' wafters ', name: ' premium ' }, { category: 'Primama', name: 'Premium' }], ['Wafters', 'Primama']),
    [child, { category: 'Primama', name: 'Premium' }]);
  assert.throws(() => normalizeProductSubcategories([{ category: 'Other', name: 'Premium' }], ['Wafters']));
});

test('invalid shapes, blank names, too many children and long names are rejected', () => {
  for (const value of [null, {}, [{ category: 'Wafters', name: '' }], [{ ...child, name: 'x'.repeat(81) }], [{ ...child, arbitrary: true }], Array(31).fill(child)]) {
    assert.throws(() => normalizeProductSubcategories(value, ['Wafters']));
  }
});

test('HTTP validation accepts child assignments and clearing children, and rejects malformed input', () => {
  const { image: _image, ...httpPayload } = payload;
  assert.deepEqual(validateCreateProductRequest({ body: httpPayload } as any), []);
  assert.deepEqual(validateUpdateProductRequest({ params: { id: '1' }, body: { subcategories: [] } } as any), []);
  assert.ok(validateUpdateProductRequest({ params: { id: '1' }, body: { subcategories: ['Premium'] } } as any).length);
});

test('creating a product forwards validated parent-child assignments to the repository', async () => {
  let saved: any;
  const service = new ProductService({ create: async (input: any) => { saved = input; return new Product(); } } as any);
  await service.create(payload);
  assert.deepEqual(saved.subcategories, [child]);
  await assert.rejects(service.create({ ...payload, subcategories: [{ category: 'Other', name: 'Premium' }] }));
});

test('other product edits preserve children; removing their parent removes their assignments', async () => {
  const product = new Product(); Object.assign(product, { id: 1, sku: 'TEST-1', name: 'Test', price: '400.00', category: 'Wafters', categories: ['Wafters', 'Primama'], fiscalTaxLabel: 'A', subcategories: [child] });
  let saved: any;
  const service = new ProductService({ findById: async () => product, updateDetails: async (_id: number, input: any) => { saved = input; return 'updated'; } } as any);
  await service.updateDetails(1, { name: 'Changed' }); assert.deepEqual(saved.subcategories, [child]);
  await service.updateDetails(1, { categories: ['Primama'] }); assert.deepEqual(saved.subcategories, []);
  await service.updateDetails(1, { subcategories: [] }); assert.deepEqual(saved.subcategories, []);
});

function repositoryFixture() {
  const state = { active: true };
  const query = async (raw: string, values: any[] = []) => {
    const sql = raw.replace(/\s+/g, ' ').trim();
    if (sql.startsWith('UPDATE product_variants')) { state.active = false; return [{ affectedRows: 1 }]; }
    if (sql.includes('FROM product_variants')) {
      const includeInactive = values[values.length - 1];
      return [state.active || includeInactive ? [{ variant_id: 11, product_id: 1, sku: 'TEST-V1', price: '400.00', stock: 12, is_active: state.active, sort_order: 0 }] : []];
    }
    if (sql.includes('FROM product_subcategory_map')) return [[{ product_id: 1, ...child }]];
    if (sql.includes('FROM product_category_map')) return [[{ product_id: 1, name: 'Wafters', is_primary: true }]];
    if (sql.includes('FROM product ')) return [[{ product_id: 1, sku: 'TEST-1', product_name: 'Test', product_price: '400.00', stock: 12, product_category: 'Wafters', is_active: true, fiscal_tax_label: 'A' }]];
    throw new Error(`Unexpected SQL: ${sql}`);
  };
  return { state, repo: new ProductRepository({ query } as any) };
}

test('a removed variant remains archived for historical orders but does not return when the editor is reopened', async () => {
  const { repo } = repositoryFixture();
  assert.equal(activeProductVariants((await repo.findById(1, true))!.variants).length, 1);
  assert.equal(await repo.deactivateVariant(1, 11), true);
  const reopened = await repo.findById(1, true);
  assert.equal(reopened!.variants.length, 1);
  assert.equal(reopened!.variants[0].isActive, false);
  assert.deepEqual(activeProductVariants(reopened!.variants), []);
  assert.deepEqual((await repo.findById(1))!.variants, []);
  assert.deepEqual(reopened!.subcategories, [child]);
});

test('product/category/child changes roll back together if saving a child fails', async () => {
  let rolledBack = false, committed = false;
  const connection = {
    beginTransaction: async () => {}, commit: async () => { committed = true; }, rollback: async () => { rolledBack = true; }, release: () => {},
    query: async (sql: string) => {
      if (sql.includes('INSERT INTO product_subcategories')) throw new Error('database unavailable');
      if (sql.includes('SELECT category_id') || sql.includes('SELECT pc.category_id')) return [[{ category_id: 1 }]];
      return [{ insertId: 1, affectedRows: 1 }];
    },
  };
  const repo = new ProductRepository({ getConnection: async () => connection } as any);
  await assert.rejects(repo.create(payload), /database unavailable/);
  assert.equal(rolledBack, true); assert.equal(committed, false);
});
