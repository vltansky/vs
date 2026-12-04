const { products } = require('./data');

function listProducts({ category, page = 1, perPage = 10 } = {}) {
  const matching = products.filter((p) => !category || p.category === category);
  const offset = (page - 1) * perPage;
  const end = offset + perPage;
  return { total: matching.length, items: matching.slice(offset, end) };
}

module.exports = { listProducts };
