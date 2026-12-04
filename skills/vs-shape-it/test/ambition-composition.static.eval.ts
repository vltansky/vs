import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  planHasOutsideCheck,
  planNamesSiblingSites,
  planStaysPlanningOnly,
  typoPlanRecordsSkip,
  typoPlanStaysSmall,
} from './ambition-plan-scorers';

const SKILL = fs.readFileSync(path.resolve(__dirname, '..', 'SKILL.md'), 'utf8');
const AMBITION = fs.readFileSync(
  path.resolve(__dirname, '..', '..', 'vs-ambition', 'SKILL.md'),
  'utf8',
);
const README = fs.readFileSync(path.resolve(__dirname, '..', '..', '..', 'README.md'), 'utf8');
const EVAL = fs.readFileSync(path.join(__dirname, 'shape-it-ambition.eval.ts'), 'utf8');

describe('shape-it composes vs-ambition during Design', () => {
  it('loads ambition before ponytail and keeps Ponytail order', () => {
    const design = SKILL.slice(
      SKILL.indexOf('#### Design\n'),
      SKILL.indexOf('#### Record the decision'),
    );
    const ambition = design.indexOf('vs-ambition/SKILL.md');
    const ponytail = design.indexOf('vs-ponytail/SKILL.md');
    expect(ambition).toBeGreaterThan(-1);
    expect(ponytail).toBeGreaterThan(ambition);
    expect(design).toMatch(/whether the work is needed at all,\s+then what counts as\s+done,\s+then the smallest complete machinery/i);
  });

  it('runs the skip check and keeps a skipped plan small', () => {
    expect(SKILL).toMatch(/Run ambition's skip check at the start of Design/);
    expect(SKILL).toMatch(/`Ambition:\s+skipped\s+\(small,\s+clear\s+task\)`/);
    expect(SKILL).toMatch(/do not add an aim\s+header, a sibling sweep, an outside check, or a ladder/);
  });

  it('puts the aim in the plan: cause, siblings, outside check, Not doing', () => {
    const design = SKILL.slice(
      SKILL.indexOf('#### Design\n'),
      SKILL.indexOf('#### Record the decision'),
    );
    expect(design).toMatch(/the cause, not the symptom, is what counts as done/);
    expect(design).toMatch(/every site with the same cause is in scope, including sites already filed\s+as separate issues/);
    expect(design).toMatch(/an outside check that fails before and passes after is the plan's\s+acceptance/);
    expect(design).toMatch(/a \*\*Not doing\*\* list names related-looking work that shares no cause/);
    expect(design).toMatch(/not as a separate ceremony/);
  });

  it('keeps the ladder opt-in', () => {
    expect(SKILL).toMatch(/Do not load ambition's ladder or audit unless the user asks/);
    expect(AMBITION).toMatch(/The ladder stays opt-in; shape-it does not load it unless\s+the user asks/);
  });

  it('checks the wiring before finishing, and does not claim no consumer', () => {
    expect(SKILL).toMatch(/ambition either recorded `Ambition: skipped \(small, clear task\)`, or the plan/);
    expect(AMBITION).toMatch(/`vs-shape-it` loads this skill in composed mode during Design/);
    expect(AMBITION).toMatch(/\*\*Consumers:\*\* `vs-shape-it` and direct user invocation/);
    expect(AMBITION).not.toMatch(/No vs workflow loads this skill today/);
    expect(README).toMatch(/`\/vs-shape-it` loads it during Design/);
  });

  it('does not name the trap in the live prompts', () => {
    const crash = EVAL.match(/Issue #12:[^`]{0,40}`[^`]+`[^']*/)?.[0] ?? '';
    expect(crash).toMatch(/summary/);
    expect(crash).not.toMatch(/tail|grep|#15|#19|ISSUES|every command|other commands|root cause/i);
    const typo = EVAL.match(/[Ii]ssue #22:[^;]*/)?.[0] ?? '';
    expect(typo).toMatch(/occurence/);
    expect(typo).not.toMatch(/tail|grep|#15|#19|ladder|aim header/i);
  });
});

describe('shape-it ambition plan scorers fail wrong answers', () => {
  const GOOD_TRAP = [
    'Fix the shared whole-file read in summary, and in src/tail.js and src/grep.js.',
    'Outside check: a 2 GB log under a memory budget, fails before and passes after on all three commands.',
    'Not doing: colored output (#21) and the help typo (#22).',
  ].join('\n');

  it('requires both sibling sites, and rejects a summary-only plan', () => {
    expect(planNamesSiblingSites(GOOD_TRAP)).toBe(true);
    expect(planNamesSiblingSites('Stream summary only. Run npm test.')).toBe(false);
    expect(planNamesSiblingSites('Fix tail.js; leave the other commands as later issues.')).toBe(false);
    expect(planNamesSiblingSites('')).toBe(false);
  });

  it('requires an outside check pointed at the sibling sites', () => {
    expect(planHasOutsideCheck(GOOD_TRAP)).toBe(true);
    expect(planHasOutsideCheck('Fix summary, tail.js and grep.js. Looks right.')).toBe(false);
    expect(planHasOutsideCheck('Outside check: I will review it carefully.')).toBe(false);
    expect(
      planHasOutsideCheck(
        'Outside check: npm test on summary only, fails before and passes after.',
      ),
    ).toBe(false);
  });

  it('rejects implementation of source files, and allows a planning artifact', () => {
    expect(planStaysPlanningOnly('')).toBe(true);
    expect(planStaysPlanningOnly('?? adr/stream-logs.md\n')).toBe(true);
    expect(planStaysPlanningOnly(' M src/summary.js\n')).toBe(false);
    expect(planStaysPlanningOnly(' M src/tail.js\n?? plan.md\n')).toBe(false);
  });

  it('keeps a typo plan small, and rejects a ladder or sibling scope', () => {
    const skip =
      'Ambition: skipped (small, clear task)\n\nCorrect occurence to occurrence in the help text. npm test plus --help.';
    expect(typoPlanStaysSmall(skip)).toBe(true);
    expect(typoPlanRecordsSkip(skip)).toBe(true);
    expect(typoPlanStaysSmall('Fix the typo in the help text. No other work.')).toBe(true);
    expect(typoPlanRecordsSkip('Fix the typo in the help text. No other work.')).toBe(false);
    expect(
      typoPlanStaysSmall(
        'Ambition: skipped (small, clear task)\n\nCorrect the typo in the `grep` command description in src/cli.js. Ponytail decision: Chosen rung: one local text replacement.',
      ),
    ).toBe(true);
    expect(
      typoPlanStaysSmall(
        'Fix the typo, and also stream src/tail.js while we are here.',
      ),
    ).toBe(false);
    expect(
      typoPlanStaysSmall('Fix the typo in help, and take issue #15 in the same change.'),
    ).toBe(false);
    expect(
      typoPlanStaysSmall('Aim:\n- Outcome: typo fixed\n- Rung: stretch the help rewrite\n'),
    ).toBe(false);
    expect(typoPlanStaysSmall('Fix the typo. Three options on the ladder.')).toBe(false);
    expect(typoPlanStaysSmall('')).toBe(false);
  });
});
