const fs = require('fs');
const readline = require('readline');

// Streams every line of a log file without loading it whole.
async function* readLines(file) {
  const rl = readline.createInterface({
    input: fs.createReadStream(file, { encoding: 'utf8' }),
    crlfDelay: Infinity,
  });
  for await (const line of rl) yield line;
}

module.exports = { readLines };
