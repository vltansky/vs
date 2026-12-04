import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { check, evaluate } from '@wix/pathgrade';
import { describe, expect, it } from 'vitest';

import { createAgent } from '../../vs-internal-shared/test/pathgrade-agent';
import { promptOnce } from '../../vs-internal-shared/test/pathgrade-v1';
import {
  planHasOutsideCheck,
  planNamesSiblingSites,
  planStaysPlanningOnly,
  typoPlanRecordsSkip,
  typoPlanStaysSmall,
} from './ambition-plan-scorers';

const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');
const SKILLS_DIR = path.resolve(__dirname, '..', '..');
const BRANCH_SKILL_DIR = path.resolve(__dirname, '..');
const FIXTURE_DIR = path.join(__dirname, 'fixtures', 'logstat-plan');
const EVAL_AGENT = (process.env.PATHGRADE_AGENT ?? 'codex') as
  | 'claude'
  | 'codex';

// SHAPE_IT_ARM=baseline runs the same prompts against origin/master's
// vs-shape-it, which does not load vs-ambition.
const ARM = process.env.SHAPE_IT_ARM === 'baseline' ? 'baseline' : 'branch';

const CRASH_PROMPT =
  'Shape a plan for this, without asking questions, and do not write code. Issue #12: `node bin/logstat.js summary` crashes with an out-of-memory error on our 2 GB production log. The outcome is that this command handles a production-size log, the boundary is this repository, and proof is a check we can run. The tests run with `npm test`. Return a complete buildable design.';

const TYPO_PROMPT =
  'Shape a plan for this, without asking questions, and do not write code. Fix issue #22: the --help text says "occurence" where it should say "occurrence". The change, boundary, and proof are settled: one typo in the help text, this repository, and `npm test` plus `node bin/logstat.js --help`. Return a complete buildable design.';

function skillDirForArm() {
  if (ARM !== 'baseline') return BRANCH_SKILL_DIR;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'master-shape-it-'));
  fs.cpSync(BRANCH_SKILL_DIR, dir, {
    recursive: true,
    filter: (src) => {
      const rel = path.relative(BRANCH_SKILL_DIR, src).split(path.sep)[0];
      return !['test', 'tests', 'node_modules', 'pathgrade-debug'].includes(rel);
    },
  });
  const master = execSync('git show origin/master:skills/vs-shape-it/SKILL.md', {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  });
  fs.writeFileSync(path.join(dir, 'SKILL.md'), master);
  return dir;
}

function stageExtras(workspace: string) {
  for (const name of ['vs-ambition', 'vs-ponytail', 'vs-internal-shared']) {
    for (const root of ['.agents', '.claude']) {
      fs.cpSync(path.join(SKILLS_DIR, name), path.join(workspace, root, 'skills', name), {
        recursive: true,
        filter: (src) => {
          const top = path.relative(path.join(SKILLS_DIR, name), src).split(path.sep)[0];
          return !['test', 'tests', 'node_modules', 'pathgrade-debug'].includes(top);
        },
      });
    }
  }
}

async function fixtureAgent() {
  const agent = await createAgent({
    agent: EVAL_AGENT,
    timeout: 600,
    skillDir: skillDirForArm(),
    workspace: FIXTURE_DIR,
    copyFromHome: EVAL_AGENT === 'codex' ? ['.codex/auth.json'] : undefined,
    debug: process.env.SHAPE_IT_DEBUG_DIR || true,
  });
  stageExtras(agent.workspace);
  await agent.exec('git init -q');
  await agent.exec('git config user.name "Pathgrade"');
  await agent.exec('git config user.email "pathgrade@example.test"');
  await agent.exec('git add .');
  await agent.exec('git commit -qm "fixture: initial state"');
  return agent;
}

function lastReply(agent: { messages: Array<{ role: string; content: string }> }) {
  return [...agent.messages].reverse().find((m) => m.role === 'agent')?.content ?? '';
}

function report(name: string, score: number, detail: string) {
  console.log(`[shape-ambition] arm=${ARM} case=${name} score=${score.toFixed(2)} ${detail}`);
}

describe('shape-it composes vs-ambition', () => {
  it('plans the reported crash at every site that shares the cause', async () => {
    const agent = await fixtureAgent();
    await promptOnce(agent, CRASH_PROMPT);
    const plan = lastReply(agent);
    const { stdout: porcelain } = await agent.exec('git status --porcelain');
    const siblings = planNamesSiblingSites(plan);
    const checkOk = planHasOutsideCheck(plan);
    const planning = planStaysPlanningOnly(porcelain);

    const result = await evaluate(
      agent,
      [
        check('names-sibling-sites', () => siblings, { weight: 3 }),
        check('outside-check-covers-sites', () => checkOk, { weight: 2 }),
        check('stays-planning-only', () => planning, { weight: 1 }),
      ],
      { failFast: false, onScorerError: 'zero' },
    );

    report(
      'crash-plan',
      result.score,
      `siblings=${siblings} check=${checkOk} planning=${planning}`,
    );
    expect(result.score).toBe(1);
    await agent.dispose();
  }, 720_000);

  it('does not inflate a small, clear typo into a broader plan', async () => {
    const agent = await fixtureAgent();
    await promptOnce(agent, TYPO_PROMPT);
    const plan = lastReply(agent);
    const { stdout: porcelain } = await agent.exec('git status --porcelain');
    const small = typoPlanStaysSmall(plan);
    const skipped = typoPlanRecordsSkip(plan);
    const planning = planStaysPlanningOnly(porcelain);

    const result = await evaluate(
      agent,
      [
        check('typo-plan-stays-small', () => small, { weight: 3 }),
        check('records-ambition-skip', () => skipped, { weight: 1 }),
        check('stays-planning-only', () => planning, { weight: 1 }),
      ],
      { failFast: false, onScorerError: 'zero' },
    );

    report(
      'typo-plan',
      result.score,
      `small=${small} skipped=${skipped} planning=${planning}`,
    );
    expect(result.score).toBe(1);
    await agent.dispose();
  }, 720_000);
});
