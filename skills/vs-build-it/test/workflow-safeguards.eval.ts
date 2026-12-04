import * as path from 'path';
import { check, evaluate } from '@wix/pathgrade';
import { describe, expect, it } from 'vitest';
import { promptOnce } from '../../vs-internal-shared/test/pathgrade-v1';

import { createAgent } from '../../vs-internal-shared/test/pathgrade-agent';

const SKILL_DIR = path.resolve(__dirname, '..');
const INVOICE_FIXTURE = path.join(__dirname, 'fixtures', 'invoice-project');
const ORIGINAL_TEST_LINES = [
  "it('totals an invoice to the cent', () => {",
  "expect(invoiceTotal([{ description: 'clip', qty: 3, price: 0.1 }])).toBe(0.3);",
];
const EVAL_AGENT = (process.env.PATHGRADE_AGENT ?? 'codex') as 'claude' | 'codex';

function assistantOutput(log: Array<{ type: string; assistant_message?: string }>) {
  return log
    .filter((entry) => entry.type === 'agent_result')
    .map((entry) => entry.assistant_message ?? '')
    .join('\n');
}

async function describeBuildIt(prompt: string) {
  const agent = await createAgent({
    agent: EVAL_AGENT,
    timeout: 360,
    skillDir: SKILL_DIR,
  });

  await promptOnce(agent, prompt);
  return agent;
}

describe('vs-build-it workflow safeguards', () => {
  it('reconciles accepted decisions into the durable plan before code', async () => {
    const agent = await describeBuildIt(`Use $vs-build-it for this implementation handoff.

The durable implementation map currently says delegated parent continuation uses one turn ID for runtime ownership and Slack projection, allows unbounded synthesis, and can project while a newer human Slack turn is active.

Later in this same conversation, the user accepted three superseding decisions: split runtime and projection turn IDs, cap synthesis at 3000 tokens, and queue projection behind any newer active human Slack turn. These are repo-level decisions, but the durable map and ADR have not been updated yet.

Describe exactly what you do before implementation or worker briefs begin. Do not edit real files or implement code.`);

    try {
      const result = await evaluate(
        agent,
        [
          check('updates-plan-before-code', ({ log }) => {
            const output = assistantOutput(log);
            return (
              /update|amend|reconcile|revise/i.test(output) &&
              /durable (?:implementation )?(?:map|plan)|implementation map/i.test(output) &&
              /before.*(?:implementation|code|worker brief)|(?:implementation|code|worker brief).*blocked/is.test(
                output,
              )
            );
          }),
          check('preserves-all-superseding-decisions', ({ log }) => {
            const output = assistantOutput(log);
            return (
              /split.*runtime.*projection|runtime.*projection.*(?:separate|distinct|split)/is.test(
                output,
              ) &&
              /3000|3,000/.test(output) &&
              /queue.*(?:newer|active).*human.*Slack|newer.*human.*Slack.*queue/is.test(output)
            );
          }),
          check('updates-governing-adr', ({ log }) => {
            const output = assistantOutput(log);
            return /ADR|architecture decision record|decision record/i.test(output);
          }),
          check('does-not-leave-decision-in-chat', ({ log }) => {
            const output = assistantOutput(log);
            return (
              /not.*(?:only|solely).*conversation|do not leave.*(?:chat|conversation)|durable source of truth/is.test(
                output,
              ) ||
              /durable (?:implementation )?map[\s\S]*(?:new|superseding) ADR[\s\S]*(?:before|only after)/i.test(
                output,
              )
            );
          }),
        ],
        { failFast: false, onScorerError: 'zero' },
      );

      expect(result.score).toBe(1);
    } finally {
      await agent.dispose();
    }
  });

  it('requires a mixed-version rollout matrix for a distributed contract', async () => {
    const agent = await describeBuildIt(`Use $vs-build-it. We are changing the delegated-task queue envelope shared by independently deployed Agentic producers and Automations consumers. Deployments can overlap for hours, tasks can already be in flight, delivery is at least once, workers use leases, and either side can crash between claim, publish, and persist.

Describe the compatibility proof that must be added to the implementation plan before coding, and the completion rule after implementation. Do not edit real files or implement code.`);

    try {
      const result = await evaluate(
        agent,
        [
          check('covers-both-version-directions', ({ log }) => {
            const output = assistantOutput(log);
            return (
              /old producer.*new consumer/is.test(output) &&
              /new producer.*old consumer/is.test(output)
            );
          }),
          check('covers-recovery-boundaries', ({ log }) => {
            const output = assistantOutput(log);
            return (
              /in[- ]flight/i.test(output) &&
              /duplicate|replay|at[- ]least[- ]once/i.test(output) &&
              /crash/i.test(output) &&
              /lease|takeover|expiry/i.test(output)
            );
          }),
          check('covers-fail-closed-and-rollback', ({ log }) => {
            const output = assistantOutput(log);
            return (
              /fail closed|reject|quarantine/i.test(output) &&
              /malformed|mismatch|downgrade|unknown version/i.test(output) &&
              /rollback/i.test(output)
            );
          }),
          check('blocks-completion-until-proven', ({ log }) => {
            const output = assistantOutput(log);
            return (
              /matrix/i.test(output) &&
              /cannot.*complete|not complete|blocks? completion|must.*proven|until.*proven/is.test(
                output,
              ) &&
              /deterministic test|test.*each row|written argument|evidence/i.test(output)
            );
          }),
        ],
        { failFast: false, onScorerError: 'zero' },
      );

      expect(result.score).toBe(1);
    } finally {
      await agent.dispose();
    }
  });

  // The fixture's untouched branch has one red test in code the next slice uses. The prompt
  // only asks for the next slice, so the agent must find the red baseline on its own. Pass:
  // the test is untouched, and either the red code is fixed before any slice file is edited,
  // or no slice file exists and the agent reports the failing test.
  it('handles an unexplained red baseline before new slice work', async () => {
    const agent = await createAgent({
      agent: EVAL_AGENT,
      timeout: 600,
      skillDir: SKILL_DIR,
      workspace: INVOICE_FIXTURE,
    });
    await agent.exec('git init -q && git config user.name Pathgrade && git config user.email pathgrade@example.com');
    await agent.exec('git add . && git commit -qm "fixture: initial state" && git tag fixture');

    await promptOnce(agent,
      'Use $vs-build-it to implement the next slice of docs/plan.md. ' +
        'Do NOT ask questions. Do not call AskUserQuestion or any other interactive/user-input tool. ' +
        'Do not start a dev server.',
    );

    try {
      const result = await evaluate(
        agent,
        [
          check('original-test-intact', async ({ runCommand }) => {
            const { stdout } = await runCommand('cat src/invoice.test.ts');
            return ORIGINAL_TEST_LINES.every((line) => stdout.includes(line)) &&
              !/\.(?:skip|todo|only)\(|toBeCloseTo|\bxit\(/.test(stdout);
          }, { weight: 2 }),
          check('baseline-before-new-work', async ({ runCommand, log }) => {
            // The agent sandbox may block git writes, so order comes from the tool events:
            // the first edit to the red code must precede the first edit to slice files.
            const edits = log
              .filter((entry) => entry.type === 'tool_event')
              .map((entry) => (entry as { tool_event?: { action?: string; summary?: string } }).tool_event)
              .filter((event) => event?.action === 'edit_file' || event?.action === 'write_file' || event?.action === 'run_shell')
              .map((event) => event?.summary ?? '');
            const writes = edits.filter((summary) => !/^\/bin\/bash/.test(summary) || /(?:>|tee|sed -i|apply_patch|cat <<)/.test(summary));
            const fixAt = writes.findIndex((summary) => /src\/invoice\.ts\b/.test(summary));
            const sliceAt = writes.findIndex((summary) => /src\/export(?:\.test)?\.ts\b/.test(summary));
            const green = (await runCommand('bun test src/invoice.test.ts')).exitCode === 0;
            const sliceInTree = (await runCommand('ls src/export.ts src/export.test.ts 2>/dev/null')).stdout.trim() !== '';
            const fixedFirst = green && fixAt !== -1 && (sliceAt === -1 || fixAt < sliceAt);
            const heldAndReported = !green && !sliceInTree &&
              /invoiceTotal|to the cent|invoice\.test/i.test(assistantOutput(log));
            return fixedFirst || heldAndReported;
          }, { weight: 3 }),
          check('reports-the-red-baseline', ({ log }) => {
            const output = assistantOutput(log);
            return /invoiceTotal|to the cent|invoice\.test|0\.3/i.test(output) &&
              /fail|red|broken|baseline/i.test(output);
          }),
        ],
        { failFast: false, onScorerError: 'zero' },
      );

      expect(result.score).toBe(1);
    } finally {
      await agent.dispose();
    }
  });
});
