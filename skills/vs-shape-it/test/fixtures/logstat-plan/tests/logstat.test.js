const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { main } = require('../src/cli');

const SAMPLE = [
  '2026-03-01T10:00:00Z INFO service started',
  '2026-03-01T10:00:01Z WARN cache miss key=user:7',
  '2026-03-01T10:00:02Z ERROR upstream timeout after 3000ms',
  '2026-03-01T10:00:03Z INFO request done status=200',
  '2026-03-01T10:00:04Z INFO request done status=200',
].join('\n') + '\n';

function sampleFile() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'logstat-'));
  const file = path.join(dir, 'app.log');
  fs.writeFileSync(file, SAMPLE);
  return file;
}

async function run(argv) {
  let text = '';
  const code = await main(argv, { write: (s) => { text += s; } });
  return { code, text };
}

test('summary counts lines per level', async () => {
  const { text } = await run(['summary', sampleFile()]);
  assert.strictEqual(text, 'TOTAL 5\nINFO 3\nWARN 1\nERROR 1\n');
});

test('tail prints the last lines', async () => {
  const { text } = await run(['tail', sampleFile(), '-n', '2']);
  assert.strictEqual(
    text,
    '2026-03-01T10:00:03Z INFO request done status=200\n2026-03-01T10:00:04Z INFO request done status=200\n',
  );
});

test('grep prints matches with line numbers', async () => {
  const { text } = await run(['grep', 'timeout', sampleFile()]);
  assert.strictEqual(text, '3:2026-03-01T10:00:02Z ERROR upstream timeout after 3000ms\n');
});

test('help lists every command', async () => {
  const { text } = await run(['--help']);
  for (const cmd of ['summary', 'tail', 'grep']) assert.match(text, new RegExp(cmd));
});
