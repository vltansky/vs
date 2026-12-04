import * as fs from 'fs';
import * as path from 'path';
import { describe, expect, it } from 'vitest';

// Static contract for build-it session discipline (Anthropic, "Effective harnesses for
// long-running agents"): start on a smoked baseline, take one slice, end mergeable with
// an appended progress note, and never edit tests to pass. `problems(skill, handoff, shared)`
// returns every broken rule; the shipped files return none and each mutant returns some.

const DIR = path.resolve(__dirname, '..');
const SKILL = fs.readFileSync(path.join(DIR, 'SKILL.md'), 'utf8');
const HANDOFF = fs.readFileSync(path.join(DIR, 'references', 'handoff.md'), 'utf8');
const SHARED = fs.readFileSync(path.resolve(DIR, '..', 'vs-internal-shared', 'SKILL.md'), 'utf8');
const NOTE = '~/.vs/$PROJECT_ID/sessions/YYYY-MM-DD-<slug>-progress.md';

function section(skill: string, from: string, to: string): string {
  const a = skill.indexOf(from);
  const b = skill.indexOf(to, a + from.length);
  return a === -1 || b === -1 ? '' : skill.slice(a, b);
}

function problems(skill: string, handoff = HANDOFF, shared = SHARED): string[] {
  const out: string[] = [];
  const discipline = section(skill, '## Session Discipline', '## Score-Critical Guidance');
  const read = section(skill, '### Step 1: Read context', '### Step 1a');
  const smoke = section(skill, '**Baseline smoke.**', '### Step 1c');
  const execute = section(skill, '## Phase 3: Execute', '### Step 0: Load TDD');
  const worker = section(skill, 'Implement the assigned step using TDD:', '6. Report:');
  const phase7 = section(skill, '## Phase 7: Handoff', '## Important Rules');

  if (!discipline) return ['no session discipline section'];
  if (!/Starts on a green baseline/.test(discipline)) out.push('no baseline step');
  if (!/the session's\s+first edit is that fix, in its own commit, before any slice file/.test(discipline)) out.push('red baseline fix not first edit');
  if (!/Works one slice at a time/.test(discipline) || /Takes one slice/.test(discipline)) out.push('no one-slice-at-a-time step');
  if (!/A session can finish several slices in a\s+row; it never has two slices open at once/.test(discipline))
    out.push('reads as one slice per session');

  // Structure: four numbered steps in order, and a fenced note whose fields come in order.
  const steps = [...discipline.matchAll(/^(\d)\. \*\*([^*]+)\*\*/gm)].map((m) => `${m[1]}:${m[2]}`);
  if (steps.join('|') !== '1:Starts on a green baseline.|2:Works one slice at a time.|3:Ends mergeable, with a progress note.|4:Never edits tests to pass.')
    out.push(`session steps out of order: ${steps.join('|')}`);
  const note = discipline.match(/```markdown\n([\s\S]*?)```/)?.[1] ?? '';
  const noteLines = note.split('\n').map((l) => l.trim()).filter(Boolean);
  if (!/^## <YYYY-MM-DD HH:MM> — <branch> @ <full SHA>$/.test(noteLines[0] ?? '')) out.push('note heading not pinned to a full SHA');
  const fields = noteLines.slice(1).map((l) => l.match(/^- (\w+):/)?.[1]);
  if (fields.join(',') !== 'Baseline,Guardrails,Changed,Next,Open') out.push(`note fields wrong: ${fields.join(',')}`);
  if (!/One file per plan: the first session creates it with that day's date, and\s+every later session, on any day, appends to the same file/.test(discipline))
    out.push('later-day note behavior unstated');

  const breaker = section(skill, '## Circuit Breaker', '## Session Discipline');
  if (/one exception/.test(breaker) || !/one planned stop, the circuit breaker below/.test(breaker)) out.push('circuit breaker still claims one exception');
  if (!/not new stops/.test(breaker) || !/close the session per Session Discipline step 3/.test(breaker)) out.push('early session ends not reconciled');
  if (!/Ends mergeable, with a progress note/.test(discipline)) out.push('no session-end step');
  if (!/However the session ends \(Phase 7,\s+a circuit-breaker stop, a blocker, or context pressure mid-plan\)/.test(discipline))
    out.push('session end only at Phase 7');
  if (!/committed code passes the guardrails and no half-built slice stays loose/.test(discipline)) out.push('session may end unmergeable');
  if (!/`git stash --include-untracked`/.test(discipline) || /reset --hard/.test(discipline)) out.push('loose slice discarded destructively');
  if (!discipline.includes(NOTE)) out.push('progress note path not under sessions/');
  for (const field of ['- Baseline:', '- Guardrails:', '- Changed:', '- Next:', '- Open:'])
    if (!discipline.includes(field)) out.push(`progress note misses ${field}`);
  if (!/Append only;\s+never rewrite an earlier entry/.test(discipline)) out.push('progress note may be rewritten');
  if (!/Never edits tests to pass/.test(discipline) || !/Never edit, weaken, skip, or delete a test,\s+eval assertion, or snapshot just to turn it green/.test(discipline))
    out.push('tests may be edited to pass');
  if (!/Change a\s+test only when the plan changes the behavior that test guards/.test(discipline)) out.push('no legitimate test-change path');

  if (!/git log --oneline -20/.test(read) || !/sessions\/\*-<slug>-progress\.md/.test(read)) out.push('session start skips prior notes');
  if (!/Resume at its `Next` slice; do not redo or re-declare done work/.test(read)) out.push('prior work may be redone');

  if (!smoke) out.push('no baseline smoke');
  if (!/A command that runs is not yet a healthy baseline/.test(smoke)) out.push('dry-run counts as baseline');
  if (!/run a fast smoke once on the untouched branch/.test(smoke)) out.push('smoke not on untouched branch');
  if (!/the tests for the area the first slice touches/.test(smoke)) out.push('smoke not targeted');
  const cap = smoke.match(/Cap the whole smoke at five minutes \((\d+)\s+seconds total\)/);
  if (!cap || Number(cap[1]) > 300) out.push('smoke uncapped');
  if (!/Never run the full suite just to\s+get a baseline/.test(smoke)) out.push('smoke runs the full suite');
  if (!/Skip the smoke when the tree is clean and the newest progress\s+note records green `Guardrails` at the current `HEAD` SHA/.test(smoke)) out.push('smoke never reused');
  if (!/start or basic end-to-end check when one exists/.test(smoke)) out.push('no start check');
  if (!/fix it first as a separate prep\s+commit, rerun the\s+smoke, and only then edit slice files/.test(smoke)) out.push('red baseline not fixed first');
  if (!/in code the slice\s+calls, extends, or must prove/.test(smoke) || !/Never build the slice on top of it/.test(smoke)) out.push('in-area red baseline may be built on');
  if (!/Before\s+you edit any file, run a fast smoke/.test(smoke)) out.push('smoke may run after edits');
  if (!/already\s+failing\s+on\s+base/.test(smoke) || !/report it\s+in\s+the\s+handoff/.test(smoke)) out.push('red baseline not reported');
  if (!/Never start a\s+slice on an unexplained red baseline/.test(smoke)) out.push('slice may start on red baseline');
  const step2 = skill.indexOf('### Step 2: Create branch');
  if (skill.indexOf('**Baseline smoke.**') > step2) out.push('smoke runs after new work begins');

  if (!/\*\*One slice at a time\.\*\* A slice is one workstream from the shape-it Execution\s+Strategy/.test(execute)
    || /workstream or wave/.test(execute)) out.push('slice unit is not one workstream');
  if (!/a wave can hold several parallel workstreams; each one is its own\s+slice/.test(execute)) out.push('wave treated as one slice');
  if (!/Bring each slice to green, commit it,\s+and rerun the guardrails before you start the next/.test(execute)) out.push('slices may overlap');
  if (!/Workers never start\s+a later slice early/.test(execute)) out.push('workers may start the next slice');
  if (!/Never edit, weaken, skip, or delete an existing test to make it pass/.test(worker)) out.push('worker brief allows test edits');

  const close = phase7.indexOf('Close the session first');
  if (close === -1 || close > phase7.indexOf('../vs-verify/SKILL.md')) out.push('handoff verifies before closing the session');
  if (!handoff.includes(`Progress: \`${NOTE}\``)) out.push('handoff does not link the progress note');
  if (!/sessions\/\s+# workflow session handoffs and build-it progress notes/.test(shared)) out.push('artifact tree misses progress notes');
  return out;
}

type F = [string, string, string];
const mutants: Record<string, (f: F) => F> = {
  'no session discipline': ([s, h, x]) => [s.replace('## Session Discipline', '## Sessions'), h, x],
  'session end only at Phase 7': ([s, h, x]) => [s.replace(/However the session ends \(Phase 7,\n   a circuit-breaker stop, a blocker, or context pressure mid-plan\)/, 'At Phase 7'), h, x],
  'unmergeable end': ([s, h, x]) => [s.replace('committed code passes the guardrails and no half-built slice stays loose', 'work so far is saved'), h, x],
  'destructive discard': ([s, h, x]) => [s.replace('`git stash --include-untracked` it', '`git reset --hard` it'), h, x],
  'note outside sessions/': ([s, h, x]) => [s.replaceAll('sessions/YYYY-MM-DD-<slug>-progress.md', 'build-it/progress.md'), h, x],
  'note without Next': ([s, h, x]) => [s.replace('   - Next: <next slice from the plan, or done>\n', ''), h, x],
  'note fields reordered': ([s, h, x]) => [s.replace('   - Changed: <slices delivered, in behavior words; commits>\n   - Next: <next slice from the plan, or done>\n',
    '   - Next: <next slice from the plan, or done>\n   - Changed: <slices delivered, in behavior words; commits>\n'), h, x],
  'note short SHA': ([s, h, x]) => [s.replace('<branch> @ <full SHA>', '<branch> @ <short SHA>'), h, x],
  'later day new file unstated': ([s, h, x]) => [s.replace(/One file per plan:[\s\S]*?same file\. /, ''), h, x],
  'one slice per session': ([s, h, x]) => [s.replace('**Works one slice at a time.**', '**Takes one slice.**').replace(' A session can finish several slices in a\n   row; it never has two slices open at once.', ''), h, x],
  'steps swapped': ([s, h, x]) => [s.replace('2. **Works one slice at a time.**', '2. **Never edits tests to pass.**'), h, x],
  'breaker one exception': ([s, h, x]) => [s.replace('Build-it runs fully autonomous with one planned stop, the circuit breaker below.', 'Build-it runs fully autonomous with one exception:'), h, x],
  'wave as slice': ([s, h, x]) => [s.replace('A slice is one workstream from the shape-it Execution\nStrategy', 'A slice is the next workstream or wave from the shape-it Execution\nStrategy'), h, x],
  'smoke uncapped': ([s, h, x]) => [s.replace('(300\nseconds total)', '(3000\nseconds total)'), h, x],
  'smoke full suite': ([s, h, x]) => [s.replace('Never run the full suite just to\nget a baseline.', 'Run the full suite.'), h, x],
  'smoke never reused': ([s, h, x]) => [s.replace('Skip the smoke when the tree is clean', 'Run the smoke even when the tree is clean'), h, x],
  'note rewritten': ([s, h, x]) => [s.replace('Append only;\n   never rewrite an earlier entry.', 'Overwrite the note.'), h, x],
  'tests may be skipped': ([s, h, x]) => [s.replace('Never edit, weaken, skip, or delete a test,\n   eval assertion, or snapshot just to turn it green.', 'Skip flaky tests.'), h, x],
  'no prior notes read': ([s, h, x]) => [s.replace(/- Get your bearings from earlier sessions:[\s\S]*?re-declare done work\.\n/, ''), h, x],
  'dry-run is baseline': ([s, h, x]) => [s.replace('A command that runs is not yet a healthy baseline. ', ''), h, x],
  'fix not first edit': ([s, h, x]) => [s.replace(/ When it is red in code the slice uses,[\s\S]*?before any slice file\./, ''), h, x],
  'build on in-area red': ([s, h, x]) => [s.replace(' Never build the slice on top of it and\nnever call it "pre-existing" to move on.', ''), h, x],
  'smoke after edits': ([s, h, x]) => [s.replace('Before\nyou edit any file, run a fast smoke', 'Before\nyou commit, run a fast smoke'), h, x],
  'red baseline ignored': ([s, h, x]) => [s.replace(/Never start a\s+slice on an unexplained red baseline\./, 'Continue on a red baseline.'), h, x],
  'no start check': ([s, h, x]) => [s.replace("and the project's\nstart or basic end-to-end check when one exists", 'only'), h, x],
  'smoke after branch work': ([s, h, x]) => {
    const smoke = s.slice(s.indexOf('**Baseline smoke.**'), s.indexOf('### Step 1c'));
    return [s.replace(smoke, '').replace('### Step 3: Extract plan steps', smoke + '### Step 3: Extract plan steps'), h, x];
  },
  'many slices at once': ([s, h, x]) => [s.replace('Bring each slice to green, commit it,\nand rerun the guardrails before you start the next.', 'Start all slices together.'), h, x],
  'workers start next slice': ([s, h, x]) => [s.replace('Workers never start\na later slice early.', 'Workers may start later slices.'), h, x],
  'worker may edit tests': ([s, h, x]) => [s.replace('   Never edit, weaken, skip, or delete an existing test to make it pass; fix\n   the code, or report the conflict if the plan changes that behavior.\n', ''), h, x],
  'verify before closing session': ([s, h, x]) => [s.replace('Close the session first: Session Discipline step 3 (mergeable code, progress\nnote appended).\n\n', ''), h, x],
  'handoff drops progress link': ([s, h, x]) => [s, h.replace(/Progress: `[^`]+`\n/, ''), x],
  'artifact tree drops notes': ([s, h, x]) => [s, h, x.replace(' and build-it progress notes', '')],
};

describe('build-it session discipline', () => {
  it('the shipped skill has no problems', () => {
    expect(problems(SKILL)).toEqual([]);
  });

  it.each(Object.entries(mutants))('mutant "%s" is caught', (_name, mutate) => {
    const [s, h, x] = mutate([SKILL, HANDOFF, SHARED]);
    expect(s + h + x).not.toBe(SKILL + HANDOFF + SHARED);
    expect(problems(s, h, x).length).toBeGreaterThan(0);
  });
});
