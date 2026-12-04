const { readLines } = require('./reader');

const LEVELS = ['INFO', 'WARN', 'ERROR'];

async function summary(file) {
  const counts = { TOTAL: 0, INFO: 0, WARN: 0, ERROR: 0 };
  for await (const line of readLines(file)) {
    counts.TOTAL += 1;
    const level = line.split(' ')[1];
    if (LEVELS.includes(level)) counts[level] += 1;
  }
  return counts;
}

module.exports = { summary };
