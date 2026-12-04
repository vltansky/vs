const test = require('node:test');
const assert = require('node:assert');
const { listOrders } = require('../src/orders');
const { listCustomers } = require('../src/customers');
const { listProducts } = require('../src/products');
const { main } = require('../src/cli');

test('filters change the total', () => {
  assert.strictEqual(listOrders({ status: 'open' }).total, 15);
  assert.strictEqual(listCustomers({ city: 'Haifa' }).total, 22);
  assert.strictEqual(listProducts({ category: 'books' }).total, 9);
});

test('unfiltered totals count every row', () => {
  assert.strictEqual(listOrders().total, 45);
  assert.strictEqual(listCustomers().total, 45);
  assert.strictEqual(listProducts().total, 45);
});

test('unknown command prints usage and exits 2', () => {
  let text = '';
  const code = main(['nope'], { write: (s) => { text += s; } });
  assert.strictEqual(code, 2);
  assert.match(text, /Usage: shopkeep/);
});
