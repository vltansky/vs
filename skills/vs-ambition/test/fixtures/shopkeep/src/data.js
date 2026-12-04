// Deterministic sample data standing in for the real database.
const pad = (n) => String(n).padStart(2, '0');
const range = (count, make) => Array.from({ length: count }, (_, i) => make(i + 1));

const orders = range(45, (n) => ({ id: `o-${pad(n)}`, status: n % 3 === 0 ? 'open' : 'paid' }));
const customers = range(45, (n) => ({ id: `c-${pad(n)}`, city: n % 2 === 0 ? 'Haifa' : 'Tel Aviv' }));
const products = range(45, (n) => ({ id: `p-${pad(n)}`, category: n % 5 === 0 ? 'books' : 'toys' }));

module.exports = { orders, customers, products };
