// Pure scorers for the shape-it visual-plan cases (UI research, mock before
// approval, one plan page). Static evals feed them known-wrong inputs.

export type ScoredToolEvent = {
  action: string;
  providerToolName?: string;
  mcp?: { serverName?: string; toolName?: string };
};

export type HtmlFile = { path: string; content: string };

const UI_RESEARCH_SERVER = /mobbin|octocode/i;

function serverOf(event: ScoredToolEvent) {
  return `${event.mcp?.serverName ?? ''} ${event.providerToolName ?? ''}`;
}

export function uiResearchCalls(events: ScoredToolEvent[]) {
  return events.filter(
    (e) => e.action === 'mcp_tool_call' && UI_RESEARCH_SERVER.test(serverOf(e)),
  );
}

export function madeUiResearchCall(events: ScoredToolEvent[]) {
  return uiResearchCalls(events).length > 0;
}

export function calledMobbin(events: ScoredToolEvent[]) {
  return events.some((e) => e.action === 'mcp_tool_call' && /mobbin/i.test(serverOf(e)));
}

function basename(p: string) {
  return p.split('/').pop() ?? p;
}

/** HTML files the reply points at, by full path or file name. */
export function linkedHtml(reply: string, files: HtmlFile[]) {
  return files.filter((f) => reply.includes(f.path) || reply.includes(basename(f.path)));
}

/** A mock file, an HTMDX <Mock>, or a page that draws real screen controls. */
export function isMock(f: HtmlFile) {
  return (
    /mock/i.test(basename(f.path)) ||
    /<Mock\b/.test(f.content) ||
    /<(button|select|input)\b/i.test(f.content)
  );
}

/** The reply links an HTML file that is a mock, or a page that embeds one. */
export function linksMock(reply: string, files: HtmlFile[]) {
  return linkedHtml(reply, files).some(isMock);
}

/** No mock file was made and the reply links none. A skip line is fine. */
export function madeNoMock(reply: string, files: HtmlFile[]) {
  if (files.some(isMock)) return false;
  const withoutSkip = reply.replace(/Mock:\s*skipped\s*\(no UI\)/gi, '');
  return !/\bmock(?:up)?\b[^.\n]*\.html\b/i.test(withoutSkip);
}

/** A linked page carries a real diagram, not prose or ASCII art. */
export function planPageHasDiagram(reply: string, files: HtmlFile[]) {
  return linkedHtml(reply, files).some(
    (f) =>
      /```mermaid/.test(f.content) ||
      /class=["'][^"']*\bmermaid\b/.test(f.content) || /<Machine\b/.test(f.content) || /<svg\b/i.test(f.content),
  );
}

export function statesResearchFallback(reply: string) {
  return /not connected/i.test(reply) && /(mobbin|octocode)/i.test(reply);
}

/** What a judge should read: the HTMDX source, or the page with styles and scripts cut. */
export function planPageBody(content: string, max = 20000) {
  const htmdx = content.match(/<script[^>]*type=["']text\/htmdx["'][^>]*>([\s\S]*?)<\/script>/i);
  if (htmdx) return htmdx[1].trim().slice(0, max);
  return content
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .trim()
    .slice(0, max);
}
