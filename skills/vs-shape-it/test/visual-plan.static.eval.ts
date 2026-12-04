import { describe, expect, it } from 'vitest';

import {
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

const MOCK: HtmlFile = { path: '/h/.vs/app/pause-notifications-mock.html', content: '<div>Pause</div>' };
const PAGE: HtmlFile = {
  path: '/h/.vs/app/vs-show-me/2026-12-04-pause.html',
  content: '<script type="text/htmdx">\n```mermaid\nflowchart TD\n A-->B\n```\n<Mock>\n- markup: x\n</Mock>\n</script>',
};
const PROSE_PAGE: HtmlFile = { path: '/h/.vs/app/plan.html', content: '<p>A then B</p>\n<pre>A --> B</pre>' };

describe('visual-plan scorers', () => {
  it('counts only Mobbin or OctoCode MCP calls as UI research', () => {
    expect(madeUiResearchCall([shell, mobbin])).toBe(true);
    expect(madeUiResearchCall([octo])).toBe(true);
    expect(madeUiResearchCall([shell])).toBe(false);
    expect(madeUiResearchCall([{ action: 'run_shell', providerToolName: 'rg mobbin' }])).toBe(false);
    expect(calledMobbin([octo])).toBe(false);
  });

  it('needs a linked mock, not just the word mock', () => {
    expect(linksMock(`Mock: ${MOCK.path}`, [MOCK])).toBe(true);
    expect(linksMock(`Plan page with mock: ${PAGE.path}`, [PAGE])).toBe(true);
    expect(linksMock('I will build a mock later.', [MOCK])).toBe(false);
    expect(linksMock('Plan: /h/p.html', [{ path: '/h/p.html', content: '<button>Pause</button>' }])).toBe(true);
    expect(linksMock(`Plan: ${PROSE_PAGE.path} (mock)`, [PROSE_PAGE])).toBe(false);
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
    const shell = `<style>${'x'.repeat(30000)}</style><script>var a</script>` + PAGE.content;
    expect(planPageBody(shell)).toMatch(/^```mermaid/);
    expect(planPageBody('<style>a{}</style><main><svg></svg></main>')).toBe('<main><svg></svg></main>');
  });

  it('recognizes the research fallback line', () => {
    expect(statesResearchFallback('UI research: Mobbin and OctoCode not connected — skipped')).toBe(true);
    expect(statesResearchFallback('Research skipped.')).toBe(false);
  });
});
