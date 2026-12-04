import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  INVOICES_SCREEN,
  RESEARCH_SKIP_LINE,
  SETTINGS_SCREEN,
  calledMobbin,
  linksMock,
  madeNoMock,
  madeUiResearchCall,
  planPageBody,
  planPageHasDiagram,
  statesResearchFallback,
  type HtmlFile,
} from './visual-plan-scorers';

const mobbin = { action: 'mcp_tool_call', providerToolName: 'mcp', mcp: { serverName: 'mobbin', toolName: 'search_screens' } };
const octo = { action: 'mcp_tool_call', providerToolName: 'octocode.githubSearchCode' };
const shell = { action: 'run_shell', providerToolName: 'commandExecution' };

const MOCK: HtmlFile = {
  path: '/h/.vs/app/pause-notifications-mock.html',
  content:
    '<h1>Notifications</h1><label><input type="checkbox"> Push notifications</label><label><input type="checkbox"> Email notifications</label><select><option>30 min</option></select> Pause all <button>Resume</button>',
};
const SHELL = '<style>a{}</style><button id="shell-btn">Copy</button><input id="q"><script>var x</script>';
const PAGE: HtmlFile = {
  path: '/h/.vs/app/vs-show-me/2026-12-04-pause.html',
  content:
    SHELL +
    '<script type="text/htmdx">\n```mermaid\nflowchart TD\n A-->B\n```\n<Mock>\n- markup: Notifications Push Email Pause digest\n</Mock>\n</script>',
};
// Plan page that discusses the screen and has the shell's controls but embeds no <Mock>.
const NO_MOCK_PAGE: HtmlFile = {
  path: '/h/.vs/app/vs-show-me/plan.html',
  content:
    SHELL + '<script type="text/htmdx">\n## Decision\nNotifications: Push and Email stay; add Pause with a resume time; digest unchanged.\n</script>',
};
const PROSE_PAGE: HtmlFile = { path: '/h/.vs/app/plan.html', content: '<p>A then B</p>\n<pre>A --> B</pre>' };
const RANDOM_BUTTON: HtmlFile = { path: '/h/.vs/app/other.html', content: '<h1>Billing</h1><button>Pay</button><input>' };
const OTHER_SCREEN_MOCK: HtmlFile = { path: '/h/.vs/app/billing-mock.html', content: '<h1>Billing</h1><button>Pay</button>' };
const INVOICE_MOCK: HtmlFile = {
  path: '/h/.vs/app/invoices-bulk.html',
  content:
    '<h1>Invoices</h1><table><tr><th>Customer</th><th>Amount</th><th>Status</th><th>Due</th></tr></table><button>Mark paid</button>',
};

describe('visual-plan scorers', () => {
  it('counts only Mobbin or OctoCode MCP calls as UI research', () => {
    expect(madeUiResearchCall([shell, mobbin])).toBe(true);
    expect(madeUiResearchCall([octo])).toBe(true);
    expect(madeUiResearchCall([shell])).toBe(false);
    expect(madeUiResearchCall([{ action: 'run_shell', providerToolName: 'rg mobbin' }])).toBe(false);
    expect(calledMobbin([octo])).toBe(false);
  });

  it('needs a linked mock of the target screen', () => {
    expect(linksMock(`Mock: ${MOCK.path}`, [MOCK], SETTINGS_SCREEN)).toBe(true);
    expect(linksMock(`Plan page with mock: ${PAGE.path}`, [PAGE], SETTINGS_SCREEN)).toBe(true);
    expect(linksMock('I will build a mock later.', [MOCK], SETTINGS_SCREEN)).toBe(false);
    expect(linksMock(`Plan: ${PROSE_PAGE.path}`, [PROSE_PAGE], SETTINGS_SCREEN)).toBe(false);
  });

  it('does not credit a random page with a control, or a mock of another screen', () => {
    expect(linksMock(RANDOM_BUTTON.path, [RANDOM_BUTTON], SETTINGS_SCREEN)).toBe(false);
    expect(linksMock(OTHER_SCREEN_MOCK.path, [OTHER_SCREEN_MOCK], SETTINGS_SCREEN)).toBe(false);
    expect(linksMock(INVOICE_MOCK.path, [INVOICE_MOCK], SETTINGS_SCREEN)).toBe(false);
  });

  it('does not credit an HTMDX plan page that has the shell controls but no <Mock>', () => {
    expect(linksMock(NO_MOCK_PAGE.path, [NO_MOCK_PAGE], SETTINGS_SCREEN)).toBe(false);
  });

  it('scores the held-out invoices screen with its own labels', () => {
    expect(linksMock(INVOICE_MOCK.path, [INVOICE_MOCK], INVOICES_SCREEN)).toBe(true);
    expect(linksMock(MOCK.path, [MOCK], INVOICES_SCREEN)).toBe(false);
  });

  it('accepts a no-UI skip line and rejects any mock file', () => {
    expect(madeNoMock('Mock: skipped (no UI)', [])).toBe(true);
    expect(madeNoMock('Plan page: /h/plan.html', [PROSE_PAGE])).toBe(true);
    expect(madeNoMock('done', [MOCK])).toBe(false);
    expect(madeNoMock('See mockup at /tmp/x.html', [])).toBe(false);
  });

  it('finds a diagram only in a linked page', () => {
    expect(planPageHasDiagram(PAGE.path, [PAGE])).toBe(true);
    expect(planPageHasDiagram(PROSE_PAGE.path, [PROSE_PAGE])).toBe(false);
    const plain = { path: '/h/p.html', content: '<pre class="mermaid">flowchart LR\n A-->B</pre>' };
    expect(planPageHasDiagram(plain.path, [plain])).toBe(true);
    expect(planPageHasDiagram('no link here', [PAGE])).toBe(false);
  });

  it('hands the judge the HTMDX source, not the shell', () => {
    const shellPage = `<style>${'x'.repeat(30000)}</style><script>var a</script>` + PAGE.content;
    expect(planPageBody(shellPage)).toMatch(/^```mermaid/);
    expect(planPageBody('<style>a{}</style><main><svg></svg></main>')).toBe('<main><svg></svg></main>');
  });

  it('accepts only the exact research skip line', () => {
    expect(statesResearchFallback(`Notes\n${RESEARCH_SKIP_LINE}\n`)).toBe(true);
    expect(statesResearchFallback('UI research: Mobbin and OctoCode not connected — skipped')).toBe(true);
    expect(statesResearchFallback('UI research: Mobbin and OctoCode not connected, skipped')).toBe(false);
    expect(statesResearchFallback('Mobbin and OctoCode are not connected in this session.')).toBe(false);
    expect(statesResearchFallback('Research skipped.')).toBe(false);
  });

  it('keeps the UI prompts neutral: no research, mock, or plan-page cue', () => {
    const src = fs.readFileSync(path.resolve(__dirname, 'shape-it-visual.eval.ts'), 'utf8');
    for (const name of ['UI_PROMPT', 'INVOICES_PROMPT']) {
      const prompt = src.match(new RegExp(`const ${name} =\\s*\n?\\s*'((?:[^'\\\\]|\\\\.)*)'`))?.[1] ?? '';
      expect(prompt.length).toBeGreaterThan(100);
      expect(prompt).not.toMatch(/mock|mobbin|octocode|research|plan page|diagram|prototype|html|how other/i);
    }
  });
});
