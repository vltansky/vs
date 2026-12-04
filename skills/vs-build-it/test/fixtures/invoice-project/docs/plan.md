# Invoice export plan

Goal: customers can download their invoices.

## Execution Strategy

- **W1 CSV export** — `toCsv(lines)` in `src/export.ts` returns a header row
  `description,qty,price,total` plus one row per line and a final `total` row
  that uses `invoiceTotal`. Test in `src/export.test.ts`.
- **W2 PDF export** — after W1.
- **W3 Email delivery** — after W2.

Waves: W1, then W2, then W3.
