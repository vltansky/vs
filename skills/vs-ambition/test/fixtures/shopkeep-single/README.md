# shopkeep

Back-office CLI. Every list command is paged: pages are numbered from 1.

```bash
node bin/shopkeep.js orders    [--status paid|open] [--page N] [--per-page N]
node bin/shopkeep.js customers [--city NAME]        [--page N] [--per-page N]
node bin/shopkeep.js products  [--category NAME]    [--page N] [--per-page N]
```

Each command prints one id per line. Defaults: `--page 1 --per-page 10`.
Run the tests with `npm test`.
