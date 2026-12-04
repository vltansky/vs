# logstat

Small CLI for service logs.

```bash
node bin/logstat.js summary <file>        # line count per level
node bin/logstat.js tail <file> [-n N]    # last N lines (default 10)
node bin/logstat.js grep <pattern> <file> # matching lines with line numbers
```

Run the tests with `npm test`. Open issues are tracked in `ISSUES.md`.
