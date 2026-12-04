const invoices = [
  { id: 'INV-1042', customer: 'Northwind Traders', amount: 1280.0, due: '2026-12-10', status: 'open' },
  { id: 'INV-1043', customer: 'Fabrikam Studio', amount: 460.5, due: '2026-12-02', status: 'overdue' },
  { id: 'INV-1044', customer: 'Contoso Labs', amount: 9900.0, due: '2026-12-20', status: 'open' },
  { id: 'INV-1045', customer: 'Tailspin Toys', amount: 75.0, due: '2026-11-28', status: 'paid' },
  { id: 'INV-1046', customer: 'Adventure Works', amount: 2310.25, due: '2026-12-15', status: 'open' },
];

export function listInvoices() {
  return invoices.map((i) => ({ ...i }));
}

export function markPaid(id) {
  const invoice = invoices.find((i) => i.id === id);
  if (!invoice) throw new Error(`unknown invoice ${id}`);
  invoice.status = 'paid';
  return { ...invoice };
}
