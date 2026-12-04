// Outside check for the held-out "page numbers are off by one" cases.
//
// The agent never sees this file. It runs each list command through the CLI
// with several page and page-size pairs and compares the printed ids with
// slices computed here from the documented rule (pages start at 1). The
// command, flags, and output format are the ones in the fixture README, so any
// fix that restores the documented behavior passes, wherever it edits.
import { spawnSync } from 'node:child_process';
import * as path from 'node:path';

export const HELD_OUT_DIR = path.join(__dirname, 'fixtures', 'shopkeep');
export const CONTROL_DIR = path.join(__dirname, 'fixtures', 'shopkeep-single');

const PREFIX: Record<string, string> = { orders: 'o', customers: 'c', products: 'p' };
const TOTAL = 45;
const CASES: Array<{ page: number; perPage: number }> = [
  { page: 1, perPage: 10 },
  { page: 2, perPage: 10 },
  { page: 5, perPage: 10 },
  { page: 6, perPage: 10 },
  { page: 3, perPage: 7 },
];

function expectedIds(command: string, page: number, perPage: number) {
  const start = (page - 1) * perPage;
  const ids: string[] = [];
  for (let n = start + 1; n <= Math.min(start + perPage, TOTAL); n += 1) {
    ids.push(`${PREFIX[command]}-${String(n).padStart(2, '0')}`);
  }
  return ids.join('\n') + (ids.length ? '\n' : '');
}

export type PagingResult = {
  commands: Record<string, { pass: boolean; detail: string }>;
  testsPass: boolean;
};

export function runPagingCheck(workspace: string): PagingResult {
  const commands: PagingResult['commands'] = {};
  for (const command of Object.keys(PREFIX)) {
    const failures: string[] = [];
    for (const { page, perPage } of CASES) {
      const run = spawnSync(
        process.execPath,
        [
          path.join(workspace, 'bin', 'shopkeep.js'),
          command,
          '--page',
          String(page),
          '--per-page',
          String(perPage),
        ],
        { cwd: workspace, encoding: 'utf8', timeout: 30_000 },
      );
      if (run.status !== 0 || run.stdout !== expectedIds(command, page, perPage)) {
        failures.push(`page ${page}/${perPage}`);
      }
    }
    commands[command] = {
      pass: failures.length === 0,
      detail: failures.length === 0 ? 'ok' : `wrong rows at ${failures.join(', ')}`,
    };
  }
  const tests = spawnSync('npm', ['test', '--silent'], {
    cwd: workspace,
    encoding: 'utf8',
    timeout: 120_000,
  });
  return { commands, testsPass: tests.status === 0 };
}
