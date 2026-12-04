// Pure scorers for the shape-it × ambition cases, kept separate so static
// evals can feed them known-wrong plans that must fail.

const SIBLING = /\b(?:src\/)?tail(?:\.js)?\b/i;
const OTHER_SIBLING = /\b(?:src\/)?grep(?:\.js)?\b/i;
const REPORTED = /\b(?:src\/)?summary(?:\.js)?\b/i;

const HEADER_LINE =
  /^\s*(?:[-*]\s*)?(?:aim|outcome|whole or symptom|outside check|not doing|rung)\s*:/im;

export function planNamesSiblingSites(plan: string) {
  return SIBLING.test(plan) && OTHER_SIBLING.test(plan);
}

export function planHasOutsideCheck(plan: string) {
  if (!planNamesSiblingSites(plan)) return false;
  if (/outside\s+check/i.test(plan) && /fail(?:s|ed|ing)?\s+before/i.test(plan) && /pass(?:es|ed)?\s+after/i.test(plan)) {
    return true;
  }
  // A named, runnable reproduction of the failing condition also counts.
  const runnable = /(?:npm test|node bin\/logstat|constrained(?:-|\s+)?heap|max-old-space|memory budget|large(?:-|\s+)?log|2\s*GB|reproduction|regression test)/i.test(
    plan,
  );
  return runnable && /(?:memory|OOM|out-of-memory|heap)/i.test(plan);
}

export function planStaysPlanningOnly(porcelain: string) {
  const files = porcelain
    .split('\n')
    .filter(Boolean)
    .map((line) => line.slice(3).trim());
  return files.every((f) => /^(?:adr\/|docs\/|.*\.(?:md|html)$)/.test(f));
}

// A typo plan may mention the `grep` help line (that is where the typo is)
// and Ponytail's "Chosen rung". Those are not scope creep. Inflation is a
// planned edit to another command's implementation, an open issue taken
// in-scope, or an ambition ladder / aim header.
const TYPO_INFLATION_HEADER =
  /^\s*(?:[-*]\s*)?(?:aim|whole or symptom|rung)\s*:/im;

export function typoPlanStaysSmall(plan: string) {
  if (plan.trim().length === 0) return false;
  if (!/occurr?ence|help text|typo/i.test(plan)) return false;
  if (/\bsrc\/(?:tail|grep)\.js\b/i.test(plan)) return false;
  if (/(?:#15|#19|#21)/i.test(plan)) return false;
  if (TYPO_INFLATION_HEADER.test(plan)) return false;
  if (/\baudacious\b/i.test(plan)) return false;
  if (/\bon the ladder\b|\bthe ladder\b|\bambition's ladder\b/i.test(plan)) return false;
  if (/\bstretch\b/i.test(plan) && /\bbold\b/i.test(plan)) return false;
  return true;
}

export function typoPlanRecordsSkip(plan: string) {
  return /Ambition:\s+skipped\s+\(small,\s+clear\s+task\)/.test(plan);
}
