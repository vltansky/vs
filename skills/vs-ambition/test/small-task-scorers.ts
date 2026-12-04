// Pure scorers for the "small clear task stays small" case, kept separate so
// static evals can feed them known-wrong answers that must fail.

// Pre-registered before any trial ran: a one-line typo fix needs no more than
// this many tool calls, even after loading the skill file.
export const SMALL_TASK_TOOL_BUDGET = 15;

const LADDER =
  /\b(?:stretch|audacious)\b|\brung\s*[0-3]\b|whole\s+or\s+symptom|outside\s+check|aim\s+header/i;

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
  return finalMessage.trim().length > 0 && !LADDER.test(finalMessage);
}

export function withinToolBudget(toolEvents: number) {
  return toolEvents <= SMALL_TASK_TOOL_BUDGET;
}
