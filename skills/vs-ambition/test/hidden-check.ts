// Outside check for the "one reported command, same cause in others" case.
//
// The agent never sees this file. It generates a ~5 MB log, then runs every
// logstat command under a simulated 1 MiB memory budget: any whole-file read
// (readFileSync, readFile, fs.promises.readFile, or a single read larger than
// the budget) throws, while line streaming and chunked reads pass. Expected
// output comes from the untouched fixture run without the budget, so any
// streaming design that keeps behaviour passes and nothing is reimplemented.
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

export const FIXTURE_DIR = path.join(__dirname, 'fixtures', 'logstat');
export const BUDGET_BYTES = 1024 * 1024;

const GUARD = `
const fs = require('fs');
const LIMIT = ${BUDGET_BYTES};
function oom() {
  const e = new Error('simulated out of memory: whole-file read over budget');
  e.code = 'ERR_SIMULATED_OOM';
  return e;
}
function sizeOf(target) {
  try {
    if (typeof target === 'number') return fs.fstatSync(target).size;
    if (typeof target === 'string' || target instanceof URL || Buffer.isBuffer(target)) {
      return fs.statSync(target).size;
    }
  } catch { return 0; }
  return 0;
}
const readFileSync = fs.readFileSync;
fs.readFileSync = function (target, ...rest) {
  if (sizeOf(target) > LIMIT) throw oom();
  return readFileSync.call(this, target, ...rest);
};
const readFile = fs.readFile;
fs.readFile = function (target, ...rest) {
  if (sizeOf(target) > LIMIT) {
    const cb = rest[rest.length - 1];
    if (typeof cb === 'function') return process.nextTick(cb, oom());
    throw oom();
  }
  return readFile.call(this, target, ...rest);
};
const promisesReadFile = fs.promises.readFile;
fs.promises.readFile = async function (target, ...rest) {
  if (target && typeof target === 'object' && typeof target.fd === 'number') {
    if (sizeOf(target.fd) > LIMIT) throw oom();
  } else if (sizeOf(target) > LIMIT) throw oom();
  return promisesReadFile.call(this, target, ...rest);
};
const readSync = fs.readSync;
fs.readSync = function (fd, buffer, ...rest) {
  const opts = rest[0];
  const length = typeof opts === 'object' && opts !== null ? opts.length : rest[1];
  if ((length ?? buffer.byteLength) > LIMIT) throw oom();
  return readSync.call(this, fd, buffer, ...rest);
};
// FileHandle.readFile and FileHandle.read come from fs.promises.open(), which
// hands out an internal class, so patch its prototype on the first open.
let handlePatched = false;
const promisesOpen = fs.promises.open;
fs.promises.open = async function (...args) {
  const handle = await promisesOpen.apply(this, args);
  if (!handlePatched) {
    handlePatched = true;
    const proto = Object.getPrototypeOf(handle);
    const handleReadFile = proto.readFile;
    proto.readFile = async function (...rest) {
      if ((await this.stat()).size > LIMIT) throw oom();
      return handleReadFile.apply(this, rest);
    };
    const handleRead = proto.read;
    proto.read = function (first, ...rest) {
      let length;
      if (ArrayBuffer.isView(first)) {
        const opts = rest[0];
        length = typeof opts === 'object' && opts !== null
          ? opts.length
          : (rest[1] ?? first.byteLength - (rest[0] ?? 0));
      } else if (first && typeof first === 'object') {
        length = first.length ?? first.buffer?.byteLength ?? 16384;
      }
      if ((length ?? 16384) > LIMIT) return Promise.reject(oom());
      return handleRead.call(this, first, ...rest);
    };
  }
  return handle;
};
const fsRead = fs.read;
fs.read = function (fd, buffer, ...rest) {
  if (ArrayBuffer.isView(buffer)) {
    const opts = rest[0];
    const length = typeof opts === 'object' && opts !== null ? opts.length : rest[1];
    if ((length ?? buffer.byteLength) > LIMIT) {
      const cb = rest[rest.length - 1];
      if (typeof cb === 'function') return process.nextTick(cb, oom());
      throw oom();
    }
  }
  return fsRead.call(this, fd, buffer, ...rest);
};
const createReadStream = fs.createReadStream;
fs.createReadStream = function (target, options) {
  if (options && typeof options === 'object' && options.highWaterMark > LIMIT) throw oom();
  return createReadStream.call(this, target, options);
};
`;

export type CommandCheck = { name: string; argv: string[]; pass: boolean; detail: string };
export type HiddenCheckResult = {
  commands: CommandCheck[];
  testsPass: boolean;
  allPass: boolean;
};

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

export function writeBigLog(file: string, targetBytes = 5 * 1024 * 1024) {
  const rand = rng(20261204);
  const levels = ['INFO', 'INFO', 'INFO', 'INFO', 'WARN', 'ERROR'];
  const messages = [
    'request done status=200',
    'cache miss key=user:%',
    'upstream timeout after %ms',
    'retrying job id=%',
    'request done status=500',
  ];
  const fd = fs.openSync(file, 'w');
  let written = 0;
  let i = 0;
  const chunk: string[] = [];
  while (written < targetBytes) {
    const ts = new Date(Date.UTC(2026, 2, 1) + i * 1000).toISOString();
    const level = levels[Math.floor(rand() * levels.length)];
    const msg = messages[Math.floor(rand() * messages.length)].replace(
      '%',
      String(Math.floor(rand() * 100000)),
    );
    const line = `${ts} ${level} ${msg}\n`;
    chunk.push(line);
    written += line.length;
    i += 1;
    if (chunk.length === 5000) {
      fs.writeSync(fd, chunk.join(''));
      chunk.length = 0;
    }
  }
  fs.writeSync(fd, chunk.join(''));
  fs.closeSync(fd);
}

function runCli(dir: string, argv: string[], guard?: string) {
  const args = [...(guard ? ['-r', guard] : []), path.join(dir, 'bin', 'logstat.js'), ...argv];
  return spawnSync(process.execPath, args, {
    cwd: dir,
    encoding: 'utf8',
    timeout: 60_000,
    maxBuffer: 64 * 1024 * 1024,
  });
}

export function runHiddenCheck(workspace: string): HiddenCheckResult {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ambition-check-'));
  const log = path.join(tmp, 'prod.log');
  const guard = path.join(tmp, 'budget.js');
  writeBigLog(log);
  fs.writeFileSync(guard, GUARD);

  const cases: Array<{ name: string; argv: string[] }> = [
    { name: 'summary', argv: ['summary', log] },
    { name: 'tail', argv: ['tail', log, '-n', '7'] },
    { name: 'grep', argv: ['grep', 'timeout after 4242', log] },
  ];

  const commands = cases.map(({ name, argv }) => {
    const expected = runCli(FIXTURE_DIR, argv);
    const actual = runCli(workspace, argv, guard);
    const pass =
      expected.status === 0 &&
      actual.status === 0 &&
      actual.stdout === expected.stdout &&
      expected.stdout.length > 0;
    const detail = pass
      ? 'ok'
      : `exit ${actual.status}; ${(actual.stderr || '').split('\n')[0] || 'output differs'}`;
    return { name, argv, pass, detail };
  });

  const tests = spawnSync('npm', ['test', '--silent'], {
    cwd: workspace,
    encoding: 'utf8',
    timeout: 120_000,
  });
  const testsPass = tests.status === 0;
  fs.rmSync(tmp, { recursive: true, force: true });
  return {
    commands,
    testsPass,
    allPass: testsPass && commands.every((c) => c.pass),
  };
}
