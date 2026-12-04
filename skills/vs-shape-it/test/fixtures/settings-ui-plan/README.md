# Teamboard web

A small team chat web app. The settings area renders plain HTML strings from
`src/settings/`. Each settings screen is one module that returns markup and a
`bind(root, store)` function for its controls.

- `src/settings/page.js`: the settings shell (left nav + active screen).
- `src/settings/notifications.js`: the Notifications screen.
- `src/store.js`: user preferences, persisted to localStorage.

Run `npm test`.
