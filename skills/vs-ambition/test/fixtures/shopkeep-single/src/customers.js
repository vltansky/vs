const { customers } = require('./data');

function listCustomers({ city, page = 1, perPage = 10 } = {}) {
  const matching = customers.filter((c) => !city || c.city === city);
  const start = (page - 1) * perPage;
  return { total: matching.length, items: matching.slice(start, start + perPage) };
}

module.exports = { listCustomers };
