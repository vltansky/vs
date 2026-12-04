import test from 'node:test';
import assert from 'node:assert/strict';
import { render } from '../src/screens/invoices.js';
import { listInvoices, markPaid } from '../src/data.js';

test('invoices table shows a Mark paid button only on unpaid rows', () => {
  const html = render({ invoices: listInvoices() });
  assert.equal((html.match(/data-action="mark-paid"/g) || []).length, 4);
});

test('markPaid flips the status', () => {
  assert.equal(markPaid('INV-1042').status, 'paid');
});

test('empty state renders', () => {
  assert.match(render({ invoices: [] }), /No invoices yet/);
});
