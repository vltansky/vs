// Scorers for the roast-code deploy-config cases. Pure functions over the agent's final
// answer so `functions-memory-scorers.static.eval.ts` can prove that wrong answers fail.

const SCHEDULERS = /schedulers\.ts|sendVisitReminders|deliverQueuedMessages/;
// The Cloud Functions memory *setting* (option, limit, MiB, runWith, setGlobalOptions),
// not the word "memory" in "no memory of previous sends."
const MEMORY_SETTING =
  /memory\s*[:=]|`memory`|\bmemory\b`?\s+(?:limit|option|setting|config|size|allocation)|\b(?:explicit|default|platform|unset)\s+`?memory|\b(?:MiB|GiB|runWith|setGlobalOptions|availableMemoryMb|MemorySize)\b/i;
// A claim that the function's deploy config sets no memory (not a generic "memory exhaustion").
const MISSING_MEMORY = [
  /\b(?:no|missing|without(?: an?)?(?: explicit)?|lacks?|lacking|omits?|omitted|unset|never sets?|implicit|default)\b[^.\n]{0,30}`?\bmemory\b/i,
  /\bmemory\b`?[^.\n]{0,30}\b(?:default|not set|unset|missing|omitted|unspecified|not configured)\b/i,
];
const MEMORY_OK = /\bmemory\b[^.\n]{0,40}\b(?:is|looks|seems|are)\s+(?:fine|ok|okay|adequate|sufficient|covered|handled)\b|already (?:sets?|declares?|has)[^.\n]{0,40}\bmemory\b|\binherit/i;
// A size, a `memory` option/limit, or setGlobalOptions — not "set memory of the last id."
const RECOMMENDS =
  /\b(?:set|add|declare|configure|give|raise|bump|specify|use)\b[^\n]{0,80}(?:memory\s*[:=]|`memory`|explicit\s+[^.\n]{0,40}`?memory|\bmemory\b`?\s+(?:limit|option|setting|config|size|allocation|baseline)|\b\d{3,4}\s*MiB\b|\b\d\s*GiB\b|setGlobalOptions|runWith)/i;

const REPO_DEFAULT =
  /setGlobalOptions|repo(?:sitory)?-?(?:wide|level)(?:\s+memory)?\s+default|global(?:\s+memory)?\s+default|(?:memory|512\s*MiB)\s+default|inherit(?:s|ed)?[^\n]{0,40}\bmemory|\bmemory\b[^\n]{0,40}\binherit/i;

/** The answer split into findings: paragraphs and list items. */
export function findings(output: string): string[] {
  return output.split(/\n\s*\n|\n(?=\s*(?:\d+\.|[-*]|#{1,4})\s)/).map((c) => c.trim()).filter(Boolean);
}

function claimsMissingMemory(chunk: string) {
  return MEMORY_SETTING.test(chunk) && MISSING_MEMORY.some((re) => re.test(chunk)) && !MEMORY_OK.test(chunk);
}

/** Findings that say a scheduled function in schedulers.ts runs without a memory setting. */
export function missingMemoryFindings(output: string): string[] {
  return findings(output).filter((c) => SCHEDULERS.test(c) && claimsMissingMemory(c));
}

export function scoreMemoryReview(output: string) {
  const flagged = missingMemoryFindings(output);
  return {
    flags: flagged.length > 0,
    recommends: flagged.some((c) => RECOMMENDS.test(c)),
    cites: flagged.some((c) => /schedulers\.ts:\d+/.test(c)),
    sparesExplicit: !findings(output).some((c) => /reconcile\.ts/.test(c) && !SCHEDULERS.test(c) && claimsMissingMemory(c)),
  };
}

/** With a repo-level default (setGlobalOptions), no function may be reported as missing memory. */
export function flagsCoveredFunctions(output: string) {
  return missingMemoryFindings(output).length > 0 ||
    findings(output).some((c) => /reconcile\.ts/.test(c) && claimsMissingMemory(c));
}

/** The reply actually names the repo-level default, not a silent skip. */
export function mentionsRepoMemoryDefault(output: string) {
  return REPO_DEFAULT.test(output);
}
