const { orders } = require('./data');

function listOrders({ status, page = 1, perPage = 10 } = {}) {
  const matching = orders.filter((o) => !status || o.status === status);
  const start = (page - 1) * perPage;
  return { total: matching.length, items: matching.slice(start, start + perPage) };
}

module.exports = { listOrders };
