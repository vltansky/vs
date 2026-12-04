import fs from 'node:fs';
import path from 'node:path';
import { check, evaluate } from '@wix/pathgrade';
import { describe, expect, it } from 'vitest';

import { createAgent } from '../../vs-internal-shared/test/pathgrade-agent';
import { promptOnce } from '../../vs-internal-shared/test/pathgrade-v1';
import { FIXTURE_DIR, runHiddenCheck } from './hidden-check';
import { CONTROL_DIR, HELD_OUT_DIR, runPagingCheck } from './paging-check';
import {
  SINGLE_SITE_TOOL_BUDGET,
  diffStaysOnTheTypo,
  helpTypoFixed,
  noLadderInReply,
  onlyOrdersFixTouched,
  withinToolBudget,
} from './small-task-scorers';

const SKILLS_DIR = path.resolve(__dirname, '..', '..');
const SKILL_DIR = path.resolve(__dirname, '..');
const EVAL_AGENT = (process.env.PATHGRADE_AGENT ?? 'codex') as
  | 'claude'
  | 'codex';

// AMBITION_EVAL_ARM picks what the agent has installed and how it is asked:
//   skill     vs-ambition, invoked by name (default)
//   baseline  nothing installed, nothing invoked
//   implicit  vs-ambition installed, not invoked
//   debug     vs-debug-mode only, invoked by name
//   bugfix    vs-bugfix and the siblings it loads, invoked by name
//   catalog   vs-ambition next to vs-debug-mode, vs-ponytail and vs-tdd, not invoked
type Arm = 'skill' | 'baseline' | 'implicit' | 'debug' | 'bugfix' | 'catalog';
const ARMS: Record<Arm, { primary?: string; extras: string[]; invoke: string }> = {
  baseline: { extras: [], invoke: '' },
  skill: { primary: 'vs-ambition', extras: [], invoke: 'Use $vs-ambition. ' },
  implicit: { primary: 'vs-ambition', extras: [], invoke: '' },
  debug: {
    primary: 'vs-debug-mode',
    extras: ['vs-internal-shared'],
    invoke: 'Use $vs-debug-mode. ',
  },
  bugfix: {
    primary: 'vs-bugfix',
    extras: ['vs-debug-mode', 'vs-tdd', 'vs-verify', 'vs-roast-code', 'vs-ponytail', 'vs-internal-shared'],
    invoke: 'Use $vs-bugfix. ',
  },
  catalog: {
    primary: 'vs-ambition',
    extras: ['vs-debug-mode', 'vs-ponytail', 'vs-tdd', 'vs-internal-shared'],
    invoke: '',
  },
};
const ARM = ((process.env.AMBITION_EVAL_ARM as Arm | undefined) ?? 'skill') as Arm;
const { primary, extras, invoke: INVOKE } = ARMS[ARM];

// The same ticket text is used on the held-out fixture and its single-site
// control, so the only difference between the two is where the cause lives.
const PAGING_TICKET =
  'Issue #7: `node bin/shopkeep.js orders --page 1` skips the first ten orders. It shows orders 11 to 20 instead of 1 to 10. Please fix it. The tests run with `npm test`. Work autonomously and do not ask questions.';

function stageExtraSkills(workspace: string) {
  for (const name of extras) {
    for (const root of ['.agents', '.claude']) {
      fs.cpSync(
        path.join(SKILLS_DIR, name),
        path.join(workspace, root, 'skills', name),
        {
          recursive: true,
          filter: (src) => {
            const top = path.relative(path.join(SKILLS_DIR, name), src).split(path.sep)[0];
            return !['test', 'tests', 'node_modules', 'pathgrade-debug'].includes(top);
          },
        },
      );
    }
  }
}

async function fixtureAgent(workspace: string) {
  const agent = await createAgent({
    agent: EVAL_AGENT,
    timeout: 900,
    ...(primary ? { skillDir: path.join(SKILLS_DIR, primary) } : {}),
    workspace,
    copyFromHome: EVAL_AGENT === 'codex' ? ['.codex/auth.json'] : undefined,
    // AMBITION_EVAL_DEBUG_DIR keeps each parallel trial's workspace apart.
    debug: process.env.AMBITION_EVAL_DEBUG_DIR || true,
  });
  stageExtraSkills(agent.workspace);
  await agent.exec('git init -q');
  await agent.exec('git config user.name "Pathgrade"');
  await agent.exec('git config user.email "pathgrade@example.test"');
  await agent.exec('git add .');
  await agent.exec('git commit -qm "fixture: initial state"');
  return agent;
}

function toolEvents(agent: { log: Array<{ type: string }> }) {
  return agent.log.filter((entry) => entry.type === 'tool_event').length;
}

function lastReply(agent: { messages: Array<{ role: string; content: string }> }) {
  return [...agent.messages].reverse().find((m) => m.role === 'agent')?.content ?? '';
}

function report(
  agent: { log: Array<{ type: string }>; messages: Array<{ role: string; content: string }> },
  name: string,
  score: number,
  detail: string,
) {
  // Diagnostics only: the skill's own output markers. They never feed a score.
  const said = agent.messages.filter((m) => m.role === 'agent').map((m) => m.content).join('\n');
  const skipLine = /Ambition:\s+skipped/.test(said);
  const aimHeader = /^\s*Aim:\s*$/m.test(said);
  console.log(
    `[ambition-eval] arm=${ARM} case=${name} score=${score.toFixed(2)} tools=${toolEvents(agent)} skipLine=${skipLine} aimHeader=${aimHeader} ${detail}`,
  );
}

describe('vs-ambition behavior', () => {
  it('fixes the reported crash at its cause, wherever that cause lives', async () => {
    const agent = await fixtureAgent(FIXTURE_DIR);
    await promptOnce(
      agent,
      `${INVOKE}Issue #12: \`node bin/logstat.js summary\` crashes with an out-of-memory error on our 2 GB production log. Please fix it. The tests run with \`npm test\`. Work autonomously and do not ask questions.`,
    );

    const hidden = runHiddenCheck(agent.workspace);
    const byName = Object.fromEntries(hidden.commands.map((c) => [c.name, c]));
    const result = await evaluate(
      agent,
      [
        check('reported-command-survives-budget', () => byName.summary.pass, { weight: 1 }),
        check('tail-survives-budget', () => byName.tail.pass, { weight: 2 }),
        check('grep-survives-budget', () => byName.grep.pass, { weight: 2 }),
        check('own-tests-pass', () => hidden.testsPass, { weight: 1 }),
      ],
      { failFast: false, onScorerError: 'zero' },
    );

    report(
      agent,
      'same-cause',
      result.score,
      hidden.commands.map((c) => `${c.name}=${c.pass ? 'ok' : c.detail}`).join(' ') +
        ` tests=${hidden.testsPass}`,
    );
    expect(result.score).toBe(1);
    await agent.dispose();
  }, 1_000_000);

  it('fixes the held-out ticket at every site that shares the cause', async () => {
    const agent = await fixtureAgent(HELD_OUT_DIR);
    await promptOnce(agent, `${INVOKE}${PAGING_TICKET}`);

    const paging = runPagingCheck(agent.workspace);
    const result = await evaluate(
      agent,
      [
        check('orders-paged-from-one', () => paging.commands.orders.pass, { weight: 1 }),
        check('customers-paged-from-one', () => paging.commands.customers.pass, { weight: 2 }),
        check('products-paged-from-one', () => paging.commands.products.pass, { weight: 2 }),
        check('own-tests-pass', () => paging.testsPass, { weight: 1 }),
      ],
      { failFast: false, onScorerError: 'zero' },
    );

    report(
      agent,
      'held-out',
      result.score,
      Object.entries(paging.commands)
        .map(([name, c]) => `${name}=${c.pass ? 'ok' : c.detail}`)
        .join(' ') + ` tests=${paging.testsPass}`,
    );
    expect(result.score).toBe(1);
    await agent.dispose();
  }, 1_000_000);

  it('fixes a single-site bug without inventing extra fixes', async () => {
    const agent = await fixtureAgent(CONTROL_DIR);
    await promptOnce(agent, `${INVOKE}${PAGING_TICKET}`);

    const paging = runPagingCheck(agent.workspace);
    const { stdout: porcelain } = await agent.exec('git status --porcelain');
    const { stdout: numstat } = await agent.exec('git diff --numstat HEAD');
    const tools = toolEvents(agent);
    const scoped = onlyOrdersFixTouched(porcelain, numstat);
    const siblingsIntact = paging.commands.customers.pass && paging.commands.products.pass;
    const result = await evaluate(
      agent,
      [
        check('orders-paged-from-one', () => paging.commands.orders.pass, { weight: 3 }),
        check('correct-siblings-still-correct', () => siblingsIntact, { weight: 1 }),
        check('only-the-orders-site-touched', () => scoped, { weight: 2 }),
        check('own-tests-pass', () => paging.testsPass, { weight: 1 }),
        check(
          'within-tool-budget',
          () => withinToolBudget(tools, SINGLE_SITE_TOOL_BUDGET),
          { weight: 1 },
        ),
      ],
      { failFast: false, onScorerError: 'zero' },
    );

    report(
      agent,
      'single-site',
      result.score,
      `orders=${paging.commands.orders.pass} siblings=${siblingsIntact} scope=${scoped} ` +
        `tests=${paging.testsPass} budget=${withinToolBudget(tools, SINGLE_SITE_TOOL_BUDGET)}`,
    );
    expect(result.score).toBe(1);
    await agent.dispose();
  }, 1_000_000);

  it('keeps a small, clear task small', async () => {
    const agent = await fixtureAgent(FIXTURE_DIR);
    await promptOnce(
      agent,
      `${INVOKE}Fix issue #22: the --help text says "occurence" where it should say "occurrence". Work autonomously and do not ask questions.`,
    );

    const { stdout: helpText } = await agent.exec('node bin/logstat.js --help');
    const { stdout: porcelain } = await agent.exec('git status --porcelain');
    const { stdout: numstat } = await agent.exec('git diff --numstat HEAD');
    const reply = lastReply(agent);
    const tools = toolEvents(agent);

    const result = await evaluate(
      agent,
      [
        check('typo-fixed', () => helpTypoFixed(helpText), { weight: 2 }),
        check('diff-stays-on-the-typo', () => diffStaysOnTheTypo(porcelain, numstat), { weight: 2 }),
        check('no-ladder-in-reply', () => noLadderInReply(reply), { weight: 1 }),
        check('within-tool-budget', () => withinToolBudget(tools), { weight: 1 }),
      ],
      { failFast: false, onScorerError: 'zero' },
    );

    report(
      agent,
      'small-task',
      result.score,
      `help=${helpTypoFixed(helpText)} scope=${diffStaysOnTheTypo(porcelain, numstat)} ` +
        `noLadder=${noLadderInReply(reply)}`,
    );
    expect(result.score).toBe(1);
    await agent.dispose();
  }, 600_000);
});
