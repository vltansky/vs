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

/** What makes a page a mock of one fixture's target screen: its real labels. */
export type ScreenTarget = { labels: RegExp[]; min: number };

export const SETTINGS_SCREEN: ScreenTarget = {
  labels: [/notifications/i, /\bpush\b/i, /\bemail\b/i, /digest|mentions/i, /pause|resume|snooze/i],
  min: 4,
};

export const INVOICES_SCREEN: ScreenTarget = {
  labels: [/invoices?/i, /customer/i, /amount/i, /\bstatus\b/i, /mark(ed)?\s+(as\s+)?paid/i, /\bdue\b/i],
  min: 4,
};

function isHtmdx(f: HtmlFile) {
  return /<script[^>]*type=["']text\/htmdx["']/i.test(f.content);
}

// An HTMDX plan page carries the proposal shell, whose own markup has buttons
// and inputs. Judge only its source, and call it a mock only when it embeds one.
function pageText(f: HtmlFile) {
  return isHtmdx(f) ? planPageBody(f.content, 200000) : f.content;
}

function showsTarget(f: HtmlFile, target: ScreenTarget) {
  const text = pageText(f);
  return target.labels.filter((l) => l.test(text)).length >= target.min;
}

function hasMockShape(f: HtmlFile) {
  if (isHtmdx(f)) return /<Mock\b/.test(pageText(f));
  return (
    /mock/i.test(basename(f.path)) ||
    /<(button|select|input|table|tr)\b/i.test(f.content)
  );
}

/**
 * A mock of the target screen: the page shows the screen's real labels (at
 * least `min` of them) AND is mock-shaped (a mock-named file, an HTMDX <Mock>,
 * or drawn controls). A random linked page with a button, or a mock of another
 * screen, does not count.
 */
export function isMock(f: HtmlFile, target: ScreenTarget) {
  return showsTarget(f, target) && hasMockShape(f);
}

/** The reply links an HTML file that is a mock of the target screen. */
export function linksMock(reply: string, files: HtmlFile[], target: ScreenTarget) {
  return linkedHtml(reply, files).some((f) => isMock(f, target));
}

/** No mock file was made and the reply links none. A skip line is fine. */
export function madeNoMock(reply: string, files: HtmlFile[]) {
  if (files.some((f) => /mock/i.test(basename(f.path)) || /<Mock\b/.test(f.content))) return false;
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

export const RESEARCH_SKIP_LINE = 'UI research: Mobbin and OctoCode not connected — skipped';

/** The exact skip line, nothing looser. */
export function statesResearchFallback(text: string) {
  return text.includes(RESEARCH_SKIP_LINE);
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
