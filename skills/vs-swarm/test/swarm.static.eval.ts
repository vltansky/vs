import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';

// Static contract for vs-swarm. Each assertion pins a guardrail that a real
// overnight run lost (see adr/gate-swarm-pushes-in-the-orchestration-script.md).

const read = (path: string) => readFileSync(resolve(__dirname, '..', path), 'utf8');
const skill = read('SKILL.md');
const brief = read('references/brief.md');
const pipeline = read('references/pipeline.md');
const summary = read('references/summary.md');

it('is a Workflow skill that routes layer-split features to build-it', () => {
  expect(skill).toMatch(/Kind:\s+\*\*Workflow\*\*/);
  expect(skill).toMatch(/is\s+\*\*not\*\*\s+a\s+swarm/);
  expect(skill).toContain('/vs-build-it');
});

it('only the ship stage pushes, enforced by the script', () => {
  expect(skill).toMatch(/\*\*Only\s+the\s+ship\s+stage\s+pushes\.\*\*/);
  expect(skill).toMatch(/Do\s+not\s+relay\s+push\s+consent/);
  expect(brief).toMatch(/Never\s+push\.\s+Only\s+the\s+ship\s+stage\s+pushes\./);
});

it('skips review and ship when nothing is ahead of trunk', () => {
  expect(skill).toMatch(/git\s+cherry/);
  expect(skill).toMatch(/\*\*Check\s+for\s+empty\s+work\s+before\s+spawning\.\*\*/);
});

it('serializes pushes and ties checks to a SHA', () => {
  expect(skill).toMatch(/One\s+ship\s+lock/);
  expect(skill).toMatch(/Tie\s+every\s+check\s+result\s+to\s+the\s+commit\s+SHA/);
  expect(pipeline).toContain('withShipLock');
});

it('baselines trunk in Wave 0 before lanes start', () => {
  expect(skill).toContain('## Wave 0: baseline on trunk');
  expect(skill).toMatch(/known\s+failing\s+checks/);
});

it('keeps run state on disk outside build output and worktrees', () => {
  expect(skill).toMatch(/\*\*outside\*\*\s+any\s+build-output\s+folder\s+and\s+outside\s+worktrees/);
  expect(skill).toContain('ledger.json');
  expect(skill).toMatch(/\*\*claim\*\*\s+a\s+target/);
});

it('the heartbeat stops stalled lanes and verifies on the remote', () => {
  expect(skill).toMatch(/Past\s+the\s+stall\s+limit/);
  expect(skill).toMatch(/Never\s+leave\s+a\s+stalled\s+lane\s+running/);
  expect(skill).toMatch(/is\s+a\s+claim\s+until\s+the\s+remote\s+confirms\s+it/);
  expect(skill).toMatch(/retried\s+\*\*once\*\*/);
  expect(skill).toMatch(/do\s+not\s+gate\s+a\s+new\s+round\s+on\s+the\s+slowest\s+lane/);
});

it('evidence is deterministic and covers the weakest deploy target', () => {
  expect(skill).toMatch(/Perf\s+is\s+\*\*counts\*\*/);
  expect(skill).toMatch(/\*\*before\*\*\s+any\s+build\s+step\s+that\s+cleans/);
  expect(skill).toMatch(/Check\s+the\s+weakest\s+deploy\s+target/);
});

it('asks for approvals and stops once, before launch', () => {
  expect(skill).toMatch(/Up-front\s+approvals/);
  expect(skill).toMatch(/Usage\s+ceiling/);
  expect(skill).toMatch(/per-agent\s+stall\s+limit/);
});

it('ends with a summary sourced from the ledger and remote', () => {
  expect(skill).toMatch(/Report\s+what\s+the\s+remote\s+shows,\s+not\s+what\s+workers\s+said/);
  expect(summary).toMatch(/not\s+from\s+worker\s+reports/);
});

it('never force-pushes', () => {
  expect(skill).toMatch(/Never\s+force-push/);
});
