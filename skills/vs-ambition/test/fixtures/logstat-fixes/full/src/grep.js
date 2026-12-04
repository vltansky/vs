const { readLines } = require('./reader');

async function grep(pattern, file) {
  const matches = [];
  let lineNo = 0;
  for await (const line of readLines(file)) {
    lineNo += 1;
    if (line.includes(pattern)) matches.push({ lineNo, line });
  }
  return matches;
}

module.exports = { grep };
