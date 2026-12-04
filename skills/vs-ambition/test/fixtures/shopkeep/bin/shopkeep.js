#!/usr/bin/env node
process.exitCode = require('../src/cli').main(process.argv.slice(2));
