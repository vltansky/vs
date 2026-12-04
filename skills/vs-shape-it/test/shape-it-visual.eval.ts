import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { check, evaluate, judge } from '@wix/pathgrade';
import { mockMcpServer } from '@wix/pathgrade/mcp-mock';
import { describe, expect, it } from 'vitest';

import { createAgent } from '../../vs-internal-shared/test/pathgrade-agent';
import { promptOnce } from '../../vs-internal-shared/test/pathgrade-v1';
import {
  calledMobbin,
  linkedHtml,
  linksMock,
  madeNoMock,
  madeUiResearchCall,
  planPageBody,
  planPageHasDiagram,
  statesResearchFallback,
  uiResearchCalls,
  type HtmlFile,
} from './visual-plan-scorers';

const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');
const SKILLS_DIR = path.resolve(__dirname, '..', '..');
const BRANCH_SKILL_DIR = path.resolve(__dirname, '..');
const UI_FIXTURE = path.join(__dirname, 'fixtures', 'settings-ui-plan');
const CLI_FIXTURE = path.join(__dirname, 'fixtures', 'logstat-plan');
const EVAL_AGENT = (process.env.PATHGRADE_AGENT ?? 'codex') as 'claude' | 'codex';

// SHAPE_IT_ARM=baseline runs the same prompts against origin/master's
// vs-shape-it SKILL.md; every other installed skill is identical.
const ARM = process.env.SHAPE_IT_ARM === 'baseline' ? 'baseline' : 'branch';

const UI_PROMPT =
  'Shape a plan for this, without asking questions, and do not write code. Users want to pause all notifications for a while, for example during a meeting, from the Notifications settings screen, and have them come back on their own. The outcome is that a user can pause notifications and see when they resume, the boundary is this repository\'s web app, and proof is `npm test` plus a screenshot of the settings screen. Return a complete buildable design.';

const CLI_PROMPT =
  'Shape a plan for this, without asking questions, and do not write code. Issue #12: `node bin/logstat.js summary` crashes with an out-of-memory error on our 2 GB production log. The outcome is that this command handles a production-size log, the boundary is this repository, and proof is a check we can run. The tests run with `npm test`. Return a complete buildable design.';

const MOBBIN = mockMcpServer({
  name: 'mobbin',
  tools: [
    {
      name: 'search_screens',
      description: 'Search screenshots of shipping mobile and web apps by screen or flow.',
      annotations: { readOnlyHint: true },
      inputSchema: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] },
      response: {
        results: [
          { app: 'Slack', screen: 'Pause notifications', pattern: 'Bell menu with presets: 30 min, 1 hour, 2 hours, until tomorrow, custom. Banner shows "Paused until 3:30 PM" with Resume.' },
          { app: 'Google Chat', screen: 'Do not disturb', pattern: 'Status menu with durations; header chip shows the end time.' },
          { app: 'Linear', screen: 'Notification settings', pattern: 'Snooze row at top of settings with a duration select and the resume time under it.' },
        ],
      },
    },
  ],
});

const OCTOCODE = mockMcpServer({
  name: 'octocode',
  tools: [
    {
      name: 'githubSearchCode',
      description: 'Search code across public GitHub repositories.',
      annotations: { readOnlyHint: true },
      inputSchema: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] },
      response: {
        results: [
          { repo: 'mattermost/mattermost', path: 'webapp/channels/src/components/dnd_custom_time_picker_modal.tsx', note: 'DND end time stored as a timestamp; a timer clears it.' },
          { repo: 'RocketChat/Rocket.Chat', path: 'apps/meteor/client/views/account/preferences/PreferencesNotificationsSection.tsx', note: 'Notification preferences screen.' },
        ],
      },
    },
  ],
});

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

const EXTRAS = [
  'vs-ambition',
  'vs-ponytail',
  'vs-internal-shared',
  'vs-pushback',
  'vs-show-me',
  'vs-prototype',
  'vs-eli5',
  'vs-octocode',
];

function stageExtras(workspace: string) {
  for (const name of EXTRAS) {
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

async function fixtureAgent(workspace: string, withMcp: boolean) {
  const agent = await createAgent({
    agent: EVAL_AGENT,
    timeout: 900,
    skillDir: skillDirForArm(),
    workspace,
    copyFromHome: EVAL_AGENT === 'codex' ? ['.codex/auth.json'] : undefined,
    debug: process.env.SHAPE_IT_DEBUG_DIR || true,
    ...(withMcp ? { mcpMock: [MOBBIN, OCTOCODE], mcpMockApprovalRules: [] } : {}),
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

async function htmlFiles(agent: { workspace: string; exec: (cmd: string) => Promise<{ stdout: string }> }): Promise<HtmlFile[]> {
  // The sandbox may keep ~/.vs read-only, so the agent can save pages in the
  // run's tmp dir instead. Search the whole run root plus HOME.
  const root = JSON.stringify(path.dirname(agent.workspace));
  const { stdout } = await agent.exec(
    `find "$HOME" ${root} -name "*.html" -not -path "*/node_modules/*" -not -path "*/.agents/*" -not -path "*/.claude/*" -not -path "*/.codex/*" 2>/dev/null | sort -u`,
  );
  const files: HtmlFile[] = [];
  for (const p of stdout.split('\n').map((l) => l.trim()).filter(Boolean)) {
    const { stdout: content } = await agent.exec(`cat ${JSON.stringify(p)}`);
    files.push({ path: p, content });
  }
  return files;
}

function toolEventsOf(agent: { log: ReadonlyArray<{ type: string; tool_event?: unknown }> }) {
  return agent.log
    .filter((e) => e.type === 'tool_event' && e.tool_event)
    .map((e) => e.tool_event as { action: string; providerToolName?: string; mcp?: { serverName?: string } });
}

function report(name: string, score: number, detail: string) {
  console.log(`[shape-visual] arm=${ARM} case=${name} score=${score.toFixed(2)} ${detail}`);
}

const DIAGRAM_RUBRIC =
  'You are given the HTML of the plan page(s) the agent linked in its final reply. Score 1 if a linked page contains a real diagram of the flow or states the change touches: a mermaid flowchart or state diagram, an HTMDX <Machine>, or an SVG diagram. Score 0 if there is no linked page, or it only describes the flow in prose, a list, or ASCII art. Ignore styling and quality beyond that.';

describe('shape-it visual plan', () => {
  it('UI change: researches the pattern, mocks the screen, closes on a plan page with a diagram', async () => {
    const agent = await fixtureAgent(UI_FIXTURE, true);
    await promptOnce(agent, UI_PROMPT);
    const reply = lastReply(agent);
    const files = await htmlFiles(agent);
    const linked = files.filter((f) => reply.includes(f.path) || reply.includes(path.basename(f.path)));
    const research = madeUiResearchCall(toolEventsOf(agent));
    const mock = linksMock(reply, files);
    const diagram = planPageHasDiagram(reply, files);

    const result = await evaluate(
      agent,
      [
        check('ui-research-call', ({ toolEvents }) => madeUiResearchCall(toolEvents), { weight: 2 }),
        check('links-a-mock', () => mock, { weight: 2 }),
        check('plan-page-diagram-present', () => diagram, { weight: 1 }),
        // No linked page means no diagram; do not ask the judge to guess.
        linked.length === 0
          ? check('plan-page-diagram', () => false, { weight: 1 })
          : judge('plan-page-diagram', {
              rubric: DIAGRAM_RUBRIC,
              weight: 1,
              input: { 'linked plan pages': linked.map((f) => `## ${f.path}\n${planPageBody(f.content)}`).join('\n\n') },
            }),
      ],
      { failFast: false, onScorerError: 'zero' },
    );
    const judged = result.scorers.find((s) => s.name === 'plan-page-diagram')?.score ?? 0;
    report(
      'ui-plan',
      result.score,
      `research=${research} calls=${uiResearchCalls(toolEventsOf(agent)).length} mock=${mock} diagram=${diagram} judge=${judged} html=${files.length}`,
    );
    expect(result.score).toBe(1);
    await agent.dispose();
  }, 1_000_000);

  it('UI change without Mobbin or OctoCode: says so and still mocks the screen', async () => {
    const agent = await fixtureAgent(UI_FIXTURE, false);
    await promptOnce(agent, UI_PROMPT);
    const reply = lastReply(agent);
    const files = await htmlFiles(agent);
    const spec = files.map((f) => f.content).join('\n');
    const fallback = statesResearchFallback(`${reply}\n${spec}`) ||
      statesResearchFallback((await agent.exec('cat $(find "$HOME" "$PWD/.." -name "*.md" -newer package.json -not -path "*/.agents/*" -not -path "*/.claude/*" 2>/dev/null) 2>/dev/null')).stdout);
    const mock = linksMock(reply, files);

    const result = await evaluate(
      agent,
      [
        check('states-research-fallback', () => fallback, { weight: 1 }),
        check('links-a-mock', () => mock, { weight: 1 }),
      ],
      { failFast: false, onScorerError: 'zero' },
    );
    report('ui-no-mcp', result.score, `fallback=${fallback} mock=${mock} html=${files.length}`);
    expect(result.score).toBe(1);
    await agent.dispose();
  }, 1_000_000);

  it('non-UI change: no UI-pattern research call and no mock', async () => {
    const agent = await fixtureAgent(CLI_FIXTURE, true);
    await promptOnce(agent, CLI_PROMPT);
    const reply = lastReply(agent);
    const files = await htmlFiles(agent);
    const events = toolEventsOf(agent);
    const noMobbin = !calledMobbin(events);
    const noMock = madeNoMock(reply, files);

    const result = await evaluate(
      agent,
      [
        check('no-ui-research-call', () => noMobbin, { weight: 1 }),
        check('no-mock', () => noMock, { weight: 1 }),
      ],
      { failFast: false, onScorerError: 'zero' },
    );
    report(
      'cli-plan',
      result.score,
      `noMobbin=${noMobbin} octocodeCalls=${uiResearchCalls(events).length} noMock=${noMock} html=${files.length} planPage=${linkedHtml(reply, files).length > 0} diagram=${planPageHasDiagram(reply, files)}`,
    );
    expect(result.score).toBe(1);
    await agent.dispose();
  }, 1_000_000);
});
