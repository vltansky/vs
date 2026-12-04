import { describe, expect, it } from 'bun:test';
import { invoiceTotal, lineTotal } from './invoice';

describe('invoice', () => {
  it('multiplies quantity by price', () => {
    expect(lineTotal({ description: 'pen', qty: 2, price: 1.5 })).toBe(3);
  });

  it('totals an invoice to the cent', () => {
    expect(invoiceTotal([{ description: 'clip', qty: 3, price: 0.1 }])).toBe(0.3);
  });
});
