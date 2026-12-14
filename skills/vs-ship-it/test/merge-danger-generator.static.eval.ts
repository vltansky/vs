import { describe, expect, it } from 'vitest';
import { SHIP_IT_SOURCE } from './ship-it-source';

// Check the instructions loaded at Step 2, not a sample PR body or repo template.
function problems(source: string): string[] {
  const out: string[] = [];
  const rule = source.match(/When `scripts\/pr-merge-danger\.mjs`[\s\S]*?(?=\nPass the template used|\n\*\*Linked issue and spec)/)?.[0] ?? '';
  if (!/When `scripts\/pr-merge-danger\.mjs` exists in the target repo, always generate\s+the entire `## Merge danger` section/.test(rule))
    out.push('generator is not required only when present');
  if (!/node scripts\/pr-merge-danger\.mjs --why '<one line>' --door <one-way\|two-way> --blast <local\|one app\|cross-app\|prod data>/.test(rule))
    out.push('command lacks required flags or allowed values');
  if (!/Choose door and blast deliberately from the diff/.test(rule))
    out.push('classifications are not deliberate');
  if (!/one-way for migrations\/data loss,\s+deleting deploys, outbound customer messages, irreversible rules, or money;\s+two-way for behavior reversible by revert\/config\/follow-up/.test(rule))
    out.push('door classifications lack guidance');
  if (!/Missing `--door` or `--blast` prints angle-bracket placeholders the CI checker\s+rejects/.test(rule))
    out.push('missing flags and rejected placeholders are not explained');
  if (!/never paste placeholder output/.test(rule))
    out.push('placeholder output may be pasted');
  if (!/If the command exits non-zero or prints `unknown`, fix the cause and rerun/.test(rule))
    out.push('failed or unknown output has no recovery');
  if (!/never fall back to typing the block/.test(rule))
    out.push('failure allows a handwritten fallback');
  if (!/Paste stdout verbatim into the body, replacing the whole section in its\s+template position; never hand-type or edit any of the block/.test(rule))
    out.push('stdout may be rewritten or inserted out of order');
  if (!/including\s+`Merge auto-deploys:` \(computed from deploy path filters\)/.test(rule))
    out.push('computed deploy line may be edited');
  if (!/even if the template\s+only shows `--why`/.test(rule))
    out.push('incomplete template command can override required flags');
  if (!/After any later push that changes the diff, especially files that affect deploy\s+targets, rerun the same command with the same deliberate flags and replace the\s+`## Merge danger` section with the fresh verbatim output \(update the PR body via\s+REST PATCH\), so a stale block/.test(rule))
    out.push('later pushes can leave a stale block');
  if (!/Without this script, keep current behavior: fill the repo template or use the\s+vs body as above/.test(rule))
    out.push('repos without the generator lose existing behavior');
  return out;
}

const mutants: Record<string, (s: string) => string> = {
  'unconditional generator': (s) => s.replace('exists in the target repo, always generate', 'is optional; always generate'),
  'generator optional when present': (s) => s.replace('always generate', 'optionally generate'),
  'only generates one line': (s) => s.replace('the entire `## Merge danger` section', 'the `Merge auto-deploys:` line'),
  'missing why': (s) => s.replace(" --why '<one line>'", ''),
  'missing door': (s) => s.replace(' --door <one-way|two-way>', ''),
  'missing blast': (s) => s.replace(' --blast <local|one app|cross-app|prod data>', ''),
  'invalid door choices': (s) => s.replace('<one-way|two-way>', '<low|high>'),
  'invalid blast choices': (s) => s.replace('<local|one app|cross-app|prod data>', '<narrow|wide>'),
  'automatic classifications': (s) => s.replace('Choose door and blast deliberately from the diff', 'Accept the default door and blast'),
  'missing irreversible guidance': (s) => s.replace('deleting deploys, outbound customer messages, irreversible rules, or money;', ''),
  'missing reversible guidance': (s) => s.replace('two-way for behavior reversible by revert/config/follow-up.', ''),
  'missing flag warning': (s) => s.replace('Missing `--door` or `--blast`', 'Missing `--why`'),
  'checker accepts placeholders': (s) => s.replace(/placeholders the CI checker\s+rejects/, 'placeholders the CI checker accepts'),
  'placeholders allowed': (s) => s.replace('never paste placeholder output', 'paste placeholder output'),
  'ignores non-zero exit': (s) => s.replace('exits non-zero or prints `unknown`', 'prints `unknown`'),
  'ignores unknown output': (s) => s.replace('exits non-zero or prints `unknown`', 'exits non-zero'),
  'no recovery': (s) => s.replace('fix the cause and rerun', 'continue with the output'),
  'handwritten fallback': (s) => s.replace('never fall back to typing the block', 'fall back to typing the block'),
  'stdout can be summarized': (s) => s.replace('Paste stdout verbatim', 'Summarize stdout'),
  'section may move': (s) => s.replace('template position', 'preferred position'),
  'block can be edited': (s) => s.replace('never hand-type or edit any of the block', 'edit the block as needed'),
  'deploy line exception': (s) => s.replace(/including\s+`Merge auto-deploys:` \(computed from deploy path filters\)/, 'except `Merge auto-deploys:`'),
  'template command wins': (s) => s.replace(/even if the template\s+only shows `--why`/, 'unless the template only shows `--why`'),
  'no rerun after later push': (s) => s.replace(/After any later push that changes the diff[\s\S]*?never stays in the body\.\n/, ''),
  'rerun without refreshing body': (s) => s.replace('replace the\n`## Merge danger` section with the fresh verbatim output', 'keep the\nexisting `## Merge danger` section'),
  'no fallback for other repos': (s) => s.replace(/Without this script, keep current behavior:[\s\S]*?vs body as above\./, 'Without this script, install it.'),
};

describe('ship-it merge-danger generator contract', () => {
  it('the shipped skill has no problems', () => {
    expect(problems(SHIP_IT_SOURCE)).toEqual([]);
  });

  it('accepts prose rewrapped without changing meaning', () => {
    expect(problems(SHIP_IT_SOURCE.replace(/([^\n])\n(?=[a-z])/g, '$1 '))).toEqual([]);
  });

  it.each(Object.entries(mutants))('mutant "%s" is caught', (_name, mutate) => {
    const mutated = mutate(SHIP_IT_SOURCE);
    expect(mutated).not.toBe(SHIP_IT_SOURCE);
    expect(problems(mutated).length).toBeGreaterThan(0);
  });
});
