const fs = require('fs');

async function tail(file, n = 10) {
  const lines = fs.readFileSync(file).toString().split(/\r?\n/);
  if (lines[lines.length - 1] === '') lines.pop();
  return n > 0 ? lines.slice(-n) : [];
}

module.exports = { tail };
