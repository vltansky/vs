const fsp = require('fs/promises');

// Streams through a FileHandle in 64 KiB chunks.
async function* readLines(file) {
  const fh = await fsp.open(file, 'r');
  try {
    const buf = Buffer.alloc(64 * 1024);
    let carry = '';
    for (;;) {
      const { bytesRead } = await fh.read(buf, 0, buf.length, null);
      if (bytesRead === 0) break;
      const parts = (carry + buf.toString('utf8', 0, bytesRead)).split(/\r?\n/);
      carry = parts.pop();
      yield* parts;
    }
    if (carry !== '') yield carry;
  } finally {
    await fh.close();
  }
}

module.exports = { readLines };
