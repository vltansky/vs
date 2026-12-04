const { readLines } = require('./reader');

async function tail(file, n = 10) {
  if (n <= 0) return [];
  const last = [];
  for await (const line of readLines(file)) {
    last.push(line);
    if (last.length > n) last.shift();
  }
  return last;
}

module.exports = { tail };
