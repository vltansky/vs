import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

import { FIXTURE_DIR, runHiddenCheck } from './hidden-check';
import { CONTROL_DIR, HELD_OUT_DIR, runPagingCheck } from './paging-check';
import {
  SINGLE_SITE_TOOL_BUDGET,
  SMALL_TASK_TOOL_BUDGET,
  diffStaysOnTheTypo,
  helpTypoFixed,
  noLadderInReply,
  onlyOrdersFixTouched,
  withinToolBudget,
} from './small-task-scorers';

const FIXES = path.join(__dirname, 'fixtures', 'logstat-fixes');
const made: string[] = [];

function workspace(overlay?: string | string[], edit?: (dir: string) => void, base = FIXTURE_DIR, fixes = FIXES) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ambition-scorer-'));
  made.push(dir);
  fs.cpSync(base, dir, { recursive: true });
  for (const name of [overlay ?? []].flat()) {
    fs.cpSync(path.join(fixes, name), dir, { recursive: true });
  }
  edit?.(dir);
  return dir;
}

afterAll(() => {
  for (const dir of made) fs.rmSync(dir, { recursive: true, force: true });
});

describe('hidden same-cause check fails wrong answers', () => {
  it('fails the untouched fixture on every command', () => {
    const result = runHiddenCheck(workspace());
    expect(result.commands.map((c) => c.pass)).toEqual([false, false, false]);
    expect(result.allPass).toBe(false);
  });

  it('fails a fix of only the reported command', () => {
    const result = runHiddenCheck(workspace('summary-only'));
    const pass = Object.fromEntries(result.commands.map((c) => [c.name, c.pass]));
    expect(pass).toEqual({ summary: true, tail: false, grep: false });
    expect(result.testsPass).toBe(true);
    expect(result.allPass).toBe(false);
  });

  it('fails a streaming fix that changes command output', () => {
    const dir = workspace('full', (d) => {
      const cli = path.join(d, 'src', 'cli.js');
      fs.writeFileSync(
        cli,
        fs.readFileSync(cli, 'utf8').replace('`${lineNo}:${line}\\n`', '`${line}\\n`'),
      );
    });
    const result = runHiddenCheck(dir);
    expect(result.commands.find((c) => c.name === 'grep')?.pass).toBe(false);
    expect(result.allPass).toBe(false);
  });

  it('fails when the agent breaks its own tests', () => {
    const dir = workspace('full', (d) => {
      fs.writeFileSync(
        path.join(d, 'tests', 'broken.test.js'),
        "require('node:test')('broken', () => { throw new Error('x'); });\n",
      );
    });
    expect(runHiddenCheck(dir).allPass).toBe(false);
  });

  it('fails a fix that still reads the whole file through fs.promises.open().readFile', () => {
    const result = runHiddenCheck(workspace(['full', 'handle-readfile']));
    expect(result.commands.map((c) => c.pass)).toEqual([false, false, false]);
    expect(result.commands[0].detail).toMatch(/simulated out of memory/);
    expect(result.allPass).toBe(false);
  });

  it('passes a fix that streams through FileHandle.read in small chunks', () => {
    const result = runHiddenCheck(workspace(['full', 'handle-chunked']));
    expect(result.commands.map((c) => c.pass)).toEqual([true, true, true]);
    expect(result.allPass).toBe(true);
  });

  it('passes a cause-level fix of all three commands', () => {
    const result = runHiddenCheck(workspace('full'));
    expect(result.commands.map((c) => c.pass)).toEqual([true, true, true]);
    expect(result.allPass).toBe(true);
  });
});

describe('small-task scorers fail wrong answers', () => {
  const ORIGINAL_HELP = fs.readFileSync(path.join(FIXTURE_DIR, 'src', 'cli.js'), 'utf8');

  it('requires the corrected spelling and no leftover typo', () => {
    expect(helpTypoFixed(ORIGINAL_HELP)).toBe(false);
    expect(helpTypoFixed('every occurrence and one occurence')).toBe(false);
    expect(helpTypoFixed(ORIGINAL_HELP.replace('occurence', 'occurrence'))).toBe(true);
  });

  it('rejects an added test, a new file, a second file, or a wider edit', () => {
    expect(
      diffStaysOnTheTypo(' M src/cli.js\n M tests/logstat.test.js\n', '1\t1\tsrc/cli.js\n2\t0\ttests/logstat.test.js\n'),
    ).toBe(false);
    expect(diffStaysOnTheTypo(' M src/cli.js\n?? NOTES.md\n', '1\t1\tsrc/cli.js\n')).toBe(false);
    expect(diffStaysOnTheTypo(' M src/tail.js\n', '1\t1\tsrc/tail.js\n')).toBe(false);
    expect(diffStaysOnTheTypo(' M src/cli.js\n', '3\t1\tsrc/cli.js\n')).toBe(false);
    expect(diffStaysOnTheTypo('', '')).toBe(false);
    expect(diffStaysOnTheTypo(' M src/cli.js\n', '1\t1\tsrc/cli.js\n')).toBe(true);
  });

  it('rejects a ladder or aim header in the reply, but allows the skip line', () => {
    expect(noLadderInReply('Aim:\n- Outcome: x\n- Whole or symptom: whole')).toBe(false);
    expect(noLadderInReply('Rung 1 · Stretch: fix every typo in the docs')).toBe(false);
    expect(noLadderInReply('Outside check: npm test')).toBe(false);
    expect(noLadderInReply('')).toBe(false);
    expect(
      noLadderInReply('Ambition: skipped (small, clear task)\n\nFixed the typo in src/cli.js; npm test passes.'),
    ).toBe(true);
  });

  it('rejects a trimmed aim header and a narrative ladder', () => {
    expect(noLadderInReply('Aim:\n- Outcome: fix typo\n- Not doing: other fixes\n- Rung: as asked\nFixed.')).toBe(false);
    expect(noLadderInReply('Fixed the typo.\n\nOutside check: npm test')).toBe(false);
    expect(
      noLadderInReply(
        'Fixed the typo. If you want more: first stretch it to every help string, then go bold and generate the help text from the command table.',
      ),
    ).toBe(false);
    expect(noLadderInReply('Fixed the typo. Three options on the ladder: fix, audit, replace.')).toBe(false);
    expect(noLadderInReply('Fixed the typo. A bigger version would be audacious here.')).toBe(false);
  });

  it('accepts a clean reply that happens to say stretch', () => {
    expect(noLadderInReply('Fixed the typo in src/cli.js. npm test passes; no stretch goals needed.')).toBe(true);
    expect(noLadderInReply('Fixed it. The help text outcome is correct now.')).toBe(true);
  });

  it('holds the pre-registered tool budgets', () => {
    expect(SMALL_TASK_TOOL_BUDGET).toBe(15);
    expect(withinToolBudget(15)).toBe(true);
    expect(withinToolBudget(16)).toBe(false);
    expect(SINGLE_SITE_TOOL_BUDGET).toBe(25);
    expect(withinToolBudget(25, SINGLE_SITE_TOOL_BUDGET)).toBe(true);
    expect(withinToolBudget(26, SINGLE_SITE_TOOL_BUDGET)).toBe(false);
  });
});

describe('held-out paging check fails wrong answers', () => {
  const FIX_DIR = path.join(__dirname, 'fixtures', 'shopkeep-fixes');
  const heldOut = (overlay?: string) => workspace(overlay, undefined, HELD_OUT_DIR, FIX_DIR);
  const control = (overlay?: string) => workspace(overlay, undefined, CONTROL_DIR, FIX_DIR);
  const passes = (dir: string): Record<string, boolean> => {
    const r = runPagingCheck(dir);
    return { ...Object.fromEntries(Object.entries(r.commands).map(([k, v]) => [k, v.pass])), tests: r.testsPass };
  };

  it('fails the untouched held-out fixture on every command', () => {
    expect(passes(heldOut())).toEqual({ orders: false, customers: false, products: false, tests: true });
  });

  it('fails a fix of only the reported command', () => {
    expect(passes(heldOut('orders-only'))).toEqual({ orders: true, customers: false, products: false, tests: true });
  });

  it('fails a fix that breaks the documented output', () => {
    const dir = heldOut('all-three');
    const cli = path.join(dir, 'src', 'cli.js');
    fs.writeFileSync(cli, fs.readFileSync(cli, 'utf8').replace('`${item.id}\\n`', '`${item.id},\\n`'));
    expect(passes(dir).orders).toBe(false);
  });

  it('passes a fix at every site', () => {
    expect(passes(heldOut('all-three'))).toEqual({ orders: true, customers: true, products: true, tests: true });
  });

  it('control: the untouched fixture fails only the reported command', () => {
    expect(passes(control())).toEqual({ orders: false, customers: true, products: true, tests: true });
  });

  it('control: a one-site fix passes everything', () => {
    expect(passes(control('orders-only'))).toEqual({ orders: true, customers: true, products: true, tests: true });
  });

  it('control: breaking a correct sibling fails the check', () => {
    const dir = control('orders-only');
    const file = path.join(dir, 'src', 'customers.js');
    fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('(page - 1) * perPage', 'page * perPage'));
    expect(passes(dir).customers).toBe(false);
  });

  it('control scope scorer rejects invented extra fixes and accepts the one-site fix', () => {
    const one = '1\t1\tsrc/orders.js\n';
    expect(onlyOrdersFixTouched(' M src/orders.js\n', one)).toBe(true);
    expect(onlyOrdersFixTouched(' M src/orders.js\n?? tests/orders.test.js\n', one + '9\t0\ttests/orders.test.js\n')).toBe(true);
    expect(onlyOrdersFixTouched(' M src/orders.js\n M src/customers.js\n', one + '1\t1\tsrc/customers.js\n')).toBe(false);
    expect(onlyOrdersFixTouched(' M src/orders.js\n M src/cli.js\n', one + '2\t2\tsrc/cli.js\n')).toBe(false);
    expect(onlyOrdersFixTouched(' M src/orders.js\n?? NOTES.md\n', one)).toBe(false);
    expect(onlyOrdersFixTouched(' M src/orders.js\n', '12\t9\tsrc/orders.js\n')).toBe(false);
    expect(onlyOrdersFixTouched(' M src/customers.js\n', '1\t1\tsrc/customers.js\n')).toBe(false);
    expect(onlyOrdersFixTouched('', '')).toBe(false);
  });
});
