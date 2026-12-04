const fsp = require('fs/promises');

// Still a whole-file read, now through a FileHandle.
async function* readLines(file) {
  const fh = await fsp.open(file, 'r');
  try {
    const text = await fh.readFile('utf8');
    const lines = text.split(/\r?\n/);
    if (lines[lines.length - 1] === '') lines.pop();
    yield* lines;
  } finally {
    await fh.close();
  }
}

module.exports = { readLines };
