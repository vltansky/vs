const { summary } = require('./summary');
const { tail } = require('./tail');
const { grep } = require('./grep');

const HELP = `Usage: logstat <command> [options]

Commands:
  summary <file>          Count lines per level (INFO, WARN, ERROR)
  tail <file> [-n N]      Print the last N lines (default 10)
  grep <pattern> <file>   Print every occurence of <pattern> with its line number
`;

async function main(argv, out = process.stdout) {
  const [command, ...rest] = argv;
  switch (command) {
    case 'summary': {
      const [file] = rest;
      const counts = await summary(file);
      for (const [level, count] of Object.entries(counts)) {
        out.write(`${level} ${count}\n`);
      }
      return 0;
    }
    case 'tail': {
      const [file, flag, value] = rest;
      const n = flag === '-n' ? Number(value) : 10;
      for (const line of await tail(file, n)) out.write(`${line}\n`);
      return 0;
    }
    case 'grep': {
      const [pattern, file] = rest;
      for (const { lineNo, line } of await grep(pattern, file)) {
        out.write(`${lineNo}:${line}\n`);
      }
      return 0;
    }
    case undefined:
    case '-h':
    case '--help':
      out.write(HELP);
      return 0;
    default:
      out.write(`Unknown command: ${command}\n\n${HELP}`);
      return 2;
  }
}

module.exports = { main, HELP };
