#!/usr/bin/env node
const { main } = require('../src/cli');

Promise.resolve(main(process.argv.slice(2))).then(
  (code) => {
    process.exitCode = code ?? 0;
  },
  (err) => {
    console.error(`logstat: ${err.message}`);
    process.exitCode = 1;
  },
);
