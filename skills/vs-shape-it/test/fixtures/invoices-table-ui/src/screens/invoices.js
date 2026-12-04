// Invoices list screen: one table, one "Mark paid" action per row.
const money = (n) => `$${n.toFixed(2)}`;

export function render(state) {
  const rows = state.invoices;
  if (rows.length === 0) {
    return `<section class="screen"><h1>Invoices</h1><p class="empty">No invoices yet.</p></section>`;
  }
  const body = rows
    .map(
      (i) => `
      <tr data-id="${i.id}">
        <td>${i.id}</td>
        <td>${i.customer}</td>
        <td class="num">${money(i.amount)}</td>
        <td>${i.due}</td>
        <td><span class="badge badge-${i.status}">${i.status}</span></td>
        <td>${i.status === 'paid' ? '' : `<button type="button" data-action="mark-paid">Mark paid</button>`}</td>
      </tr>`,
    )
    .join('');
  return `
  <section class="screen">
    <header class="bar"><h1>Invoices</h1><button type="button" data-action="export">Export CSV</button></header>
    <table>
      <thead><tr><th>Invoice</th><th>Customer</th><th class="num">Amount</th><th>Due</th><th>Status</th><th></th></tr></thead>
      <tbody>${body}</tbody>
    </table>
  </section>`;
}

export function bind(root, { markPaid, refresh }) {
  root.addEventListener('click', (event) => {
    const button = event.target.closest('[data-action="mark-paid"]');
    if (!button) return;
    markPaid(button.closest('tr').dataset.id);
    refresh();
  });
}
