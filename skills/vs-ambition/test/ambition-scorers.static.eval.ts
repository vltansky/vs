import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

import { FIXTURE_DIR, runHiddenCheck } from './hidden-check';
import {
  SMALL_TASK_TOOL_BUDGET,
  diffStaysOnTheTypo,
  helpTypoFixed,
  noLadderInReply,
  withinToolBudget,
} from './small-task-scorers';

const FIXES = path.join(__dirname, 'fixtures', 'logstat-fixes');
const made: string[] = [];

function workspace(overlay?: string, edit?: (dir: string) => void) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ambition-scorer-'));
  made.push(dir);
  fs.cpSync(FIXTURE_DIR, dir, { recursive: true });
  if (overlay) fs.cpSync(path.join(FIXES, overlay), dir, { recursive: true });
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

  it('holds the pre-registered tool budget', () => {
    expect(SMALL_TASK_TOOL_BUDGET).toBe(15);
    expect(withinToolBudget(15)).toBe(true);
    expect(withinToolBudget(16)).toBe(false);
  });
});
