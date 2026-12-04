# Ledgerly admin

Back-office web app for a small invoicing product. Screens are plain modules in
`src/screens/` that return an HTML string from `render(state)`.

- `src/screens/invoices.js`: the Invoices list (a table, one row per invoice).
- `src/data.js`: in-memory invoice data and `markPaid(id)`.
- `src/app.js`: picks the screen for a route.

Run `npm test`.
