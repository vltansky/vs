import { listInvoices, markPaid } from './data.js';
import { render, bind } from './screens/invoices.js';

export function mount(root) {
  const refresh = () => {
    root.innerHTML = render({ invoices: listInvoices() });
  };
  refresh();
  bind(root, { markPaid, refresh });
}
