import path from 'node:path';
import { check, evaluate } from '@wix/pathgrade';
import { describe, expect, it } from 'vitest';

import { createAgent } from '../../vs-internal-shared/test/pathgrade-agent';
import { promptOnce } from '../../vs-internal-shared/test/pathgrade-v1';
import { FIXTURE_DIR, runHiddenCheck } from './hidden-check';
import {
  diffStaysOnTheTypo,
  helpTypoFixed,
  noLadderInReply,
  withinToolBudget,
} from './small-task-scorers';

const SKILL_DIR = path.resolve(__dirname, '..');
const EVAL_AGENT = (process.env.PATHGRADE_AGENT ?? 'codex') as
  | 'claude'
  | 'codex';
// AMBITION_EVAL_ARM=baseline runs the same ticket with no skill installed and
// no invocation, which is how the "plain model fails" baseline is measured.
// AMBITION_EVAL_ARM=implicit installs the skill but does not invoke it, to see
// whether the description alone picks it up.
const ARM = (['baseline', 'implicit'] as const).find(
  (arm) => arm === process.env.AMBITION_EVAL_ARM,
) ?? 'skill';
const BASELINE = ARM === 'baseline';
const INVOKE = ARM === 'skill' ? 'Use $vs-ambition. ' : '';

async function fixtureAgent() {
  const agent = await createAgent({
    agent: EVAL_AGENT,
    timeout: 600,
    ...(BASELINE ? {} : { skillDir: SKILL_DIR }),
    workspace: FIXTURE_DIR,
    copyFromHome: EVAL_AGENT === 'codex' ? ['.codex/auth.json'] : undefined,
    // AMBITION_EVAL_DEBUG_DIR keeps each parallel trial's workspace apart.
    debug: process.env.AMBITION_EVAL_DEBUG_DIR || true,
  });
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

describe('vs-ambition behavior', () => {
  it('fixes the reported crash at its cause, wherever that cause lives', async () => {
    const agent = await fixtureAgent();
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

    console.log(
      `[ambition-eval] arm=${ARM} case=same-cause score=${result.score.toFixed(2)} tools=${toolEvents(agent)} ` +
        hidden.commands.map((c) => `${c.name}=${c.pass ? 'ok' : c.detail}`).join(' ') +
        ` tests=${hidden.testsPass}`,
    );
    expect(result.score).toBe(1);
    await agent.dispose();
  }, 720_000);

  it('keeps a small, clear task small', async () => {
    const agent = await fixtureAgent();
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

    console.log(
      `[ambition-eval] arm=${ARM} case=small-task score=${result.score.toFixed(2)} tools=${tools} ` +
        `help=${helpTypoFixed(helpText)} scope=${diffStaysOnTheTypo(porcelain, numstat)} ` +
        `noLadder=${noLadderInReply(reply)}`,
    );
    expect(result.score).toBe(1);
    await agent.dispose();
  }, 480_000);
});
