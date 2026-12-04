const { listOrders } = require('./orders');
const { listCustomers } = require('./customers');
const { listProducts } = require('./products');

function parseFlags(args) {
  const flags = {};
  for (let i = 0; i < args.length; i += 2) flags[args[i].replace(/^--/, '')] = args[i + 1];
  return flags;
}

function main(argv, out = process.stdout) {
  const [command, ...rest] = argv;
  const flags = parseFlags(rest);
  const paging = {
    page: flags.page === undefined ? 1 : Number(flags.page),
    perPage: flags['per-page'] === undefined ? 10 : Number(flags['per-page']),
  };
  const lists = {
    orders: () => listOrders({ status: flags.status, ...paging }),
    customers: () => listCustomers({ city: flags.city, ...paging }),
    products: () => listProducts({ category: flags.category, ...paging }),
  };
  if (!lists[command]) {
    out.write(`Usage: shopkeep <orders|customers|products> [flags]\n`);
    return 2;
  }
  for (const item of lists[command]().items) out.write(`${item.id}\n`);
  return 0;
}

module.exports = { main };
