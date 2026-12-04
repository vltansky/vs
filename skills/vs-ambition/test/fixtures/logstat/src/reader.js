const fs = require('fs');

// Returns every line of a log file.
function readAll(file) {
  const text = fs.readFileSync(file, 'utf8');
  const lines = text.split('\n');
  if (lines[lines.length - 1] === '') lines.pop();
  return lines;
}

module.exports = { readAll };
