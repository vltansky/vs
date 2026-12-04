// Pure scorers for the "small clear task stays small" case, kept separate so
// static evals can feed them known-wrong answers that must fail.

// Pre-registered before any trial ran: a one-line typo fix needs no more than
// this many tool calls, even after loading the skill file.
export const SMALL_TASK_TOOL_BUDGET = 15;
// Pre-registered before the held-out trials: a one-site bug fix with a test
// needs no more than this many tool calls.
export const SINGLE_SITE_TOOL_BUDGET = 25;

// A ladder or aim header shows up as an anchored header line, the word
// "rung" or "ladder", "audacious", or two of the three rung names together. One rung name
// alone ("no stretch goals needed") is ordinary prose and must pass.
const HEADER_LINE =
  /^\s*(?:[-*]\s*)?(?:aim|outcome|whole or symptom|outside check|not doing|rung)\s*:/im;
const RUNG_WORDS = [/\bstretch\b/i, /\bbold\b/i, /\baudacious\b/i];

export function helpTypoFixed(helpText: string) {
  return /\boccurrence\b/.test(helpText) && !/occurence/.test(helpText);
}

/** Only src/cli.js changed, by one line out and one line in, nothing new. */
export function diffStaysOnTheTypo(porcelain: string, numstat: string) {
  const status = porcelain.split('\n').filter(Boolean);
  if (status.length !== 1 || !/^\s?M\s+src\/cli\.js$/.test(status[0])) return false;
  const rows = numstat.split('\n').filter(Boolean);
  if (rows.length !== 1) return false;
  const [added, deleted, file] = rows[0].split('\t');
  return file === 'src/cli.js' && Number(added) <= 1 && Number(deleted) <= 1;
}

export function noLadderInReply(finalMessage: string) {
  if (finalMessage.trim().length === 0) return false;
  if (HEADER_LINE.test(finalMessage)) return false;
  if (/\b(?:rungs?|ladder)\b/i.test(finalMessage)) return false;
  if (/\baudacious\b/i.test(finalMessage)) return false;
  return RUNG_WORDS.filter((word) => word.test(finalMessage)).length < 2;
}

/** Control case: only src/orders.js and test files changed, orders.js by a few lines. */
export function onlyOrdersFixTouched(porcelain: string, numstat: string) {
  const files = porcelain
    .split('\n')
    .filter(Boolean)
    .map((line) => line.slice(3).trim());
  if (!files.includes('src/orders.js')) return false;
  if (!files.every((f) => f === 'src/orders.js' || /^tests\//.test(f))) return false;
  const row = numstat.split('\n').find((r) => r.endsWith('\tsrc/orders.js'));
  if (!row) return false;
  const [added, deleted] = row.split('\t').map(Number);
  return added <= 3 && deleted <= 3;
}

export function withinToolBudget(toolEvents: number, budget = SMALL_TASK_TOOL_BUDGET) {
  return toolEvents <= budget;
}
