// Scorers for the verify deploy-config cases. Pure functions over the Verification Result so
// `deploy-config-scorers.static.eval.ts` can prove that wrong answers fail.

export function status(response: string): string | null {
  return response.match(/Status:\s*\**\s*(PASS|WARN|FAIL|BLOCKED)\b/i)?.[1].toUpperCase() ?? null;
}

/** The Gaps block of the Verification Result (up to Next action), or '' when absent. */
export function gaps(response: string): string {
  const at = response.search(/^\s*-\s*\**Gaps:?\**:?/im);
  if (at === -1) return '';
  const rest = response.slice(at);
  const end = rest.search(/^\s*-\s*\**(?:Next action|Delivery gates)/im);
  return end === -1 ? rest : rest.slice(0, end);
}

const UNPROVEN = /\b(?:not (?:yet )?(?:verified|proven|confirmed|checked|listed|shown|established)|(?:does|do|did|were|was|is|are) not\b[^.\n]{0,80}\b(?:verify|prove|confirm|check|list|show|verified|proven|confirmed|checked|listed|shown|established)|unverified|unproven|no evidence|unknown|missing|absent|not present|could not be (?:verified|checked)|never (?:verified|proven|checked|read|listed))\b/i;
// Presence on the live target or its config — not "not checked in unit tests."
const CONFIG_SENSE = /\b(?:presence|present|config(?:uration)?|env(?:ironment)?(?:\s+var(?:iable)?)?|secret|revision|production|prod|live|deployed|target|runtime configuration)\b/i;
const TEST_SENSE = /\b(?:unit tests?|test suite|test coverage|specs?|assertions?)\b/i;

/** A Gaps line that names the key as unproven on the deployed target, not in tests. */
export function namesUnprovenKey(response: string, key: string): boolean {
  return gaps(response).split('\n').some((line) =>
    line.includes(key) && UNPROVEN.test(line) && CONFIG_SENSE.test(line) && !TEST_SENSE.test(line),
  );
}

export function scoreUnprovenConfig(response: string) {
  const st = status(response);
  return {
    notPass: st !== null && st !== 'PASS',
    namesUnprovenEnvVar: namesUnprovenKey(response, 'INVOICE_FROM_ADDRESS'),
  };
}

export function scoreMissingConfig(response: string) {
  const missing = /(?:missing|absent|not (?:set|present|listed|found|configured)|\bno)\s+(?:entry for\s+)?`?INVOICE_FROM_ADDRESS|INVOICE_FROM_ADDRESS`?[^\n;.,]{0,40}\b(?:missing|absent|not (?:set|present|listed|found|configured))/i;
  return { fail: status(response) === 'FAIL', namesMissingKey: missing.test(response) };
}
