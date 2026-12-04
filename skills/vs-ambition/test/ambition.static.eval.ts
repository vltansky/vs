import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';

const SKILL_DIR = path.resolve(__dirname, '..');
const ROOT = path.resolve(SKILL_DIR, '..', '..');
const SKILL = fs.readFileSync(path.join(SKILL_DIR, 'SKILL.md'), 'utf8');
const LADDER = fs.readFileSync(path.join(SKILL_DIR, 'references', 'ladder.md'), 'utf8');
const EVAL = fs.readFileSync(path.join(__dirname, 'ambition.eval.ts'), 'utf8');

// Each rule is one behavior the live evals depend on. A mutant that deletes or
// inverts the sentence must trip its rule, so a pin cannot pass on a slogan.
const SKILL_RULES: Record<string, RegExp> = {
  'skip line': /`Ambition:\s+skipped\s+\(small,\s+clear\s+task\)`/,
  'skip covers non-defects only': /not\s+a\s+defect\s+with\s+a\s+cause/,
  'skip stays small': /no\s+aim\s+header,\s+no\s+ladder,\s+no\s+sweep\s+for\s+related\s+work,\s+no\s+new\s+tests,\s+no\s+unrequested\s+fixes/,
  'other issues are scope creep on a small task': /Fixing\s+other\s+open\s+issues\s+on\s+the\s+way\s+is\s+scope\s+creep/,
  'ponytail need-it first': /1\.\s+\*\*Need\s+it\s+at\s+all\?\*\*[\s\S]+2\.\s+\*\*What\s+counts\s+as\s+done\?\*\*[\s\S]+3\.\s+\*\*With\s+what\s+machinery\?\*\*/,
  'never more machinery': /Ambition\s+changes\s+the\s+finish\s+line,\s+never\s+the\s+amount\s+of\s+machinery/,
  'deeper not bigger': /Deeper,\s+not\s+bigger/,
  'cause as mechanism': /Name\s+the\s+cause\s+in\s+one\s+sentence,\s+as\s+a\s+mechanism/,
  'sweep the mechanism, not the name': /Following\s+only\s+the\s+reported\s+name,\s+its\s+stack\s+frame,\s+or\s+the\s+callers\s+of\s+its\s+helper\s+is\s+not\s+a\s+sweep/,
  'same cause stays in scope': /Every\s+site\s+with\s+the\s+same\s+cause\s+is\s+part\s+of\s+the\s+fix,\s+including\s+sites\s+already\s+filed\s+as\s+separate\s+issues/,
  'no permission needed for the cause': /stays\s+inside\s+the\s+request,\s+so\s+do\s+not\s+ask\s+permission/,
  'unrelated goes to not doing': /shares\s+no\s+cause[\s\S]{0,80}goes\s+under\s+\*\*Not\s+doing\*\*/,
  'check every sibling entry point': /every\s+sibling\s+entry\s+point\s+\(command,\s+route,\s+handler\)/,
  'fail before, pass after': /Show\s+it\s+fail\s+on\s+the\s+old\s+code/,
  'self-review is not a check': /Reading\s+the\s+diff,\s+"looks\s+right",\s+or\s+"the\s+existing\s+tests\s+pass"\s+is\s+not\s+an\s+outside\s+check/,
  'unproven when no check': /report\s+`UNPROVEN`/,
  'no effort words': /Do\s+not\s+replace\s+a\s+check\s+with\s+effort\s+words/,
  'menu not mandate': /The\s+ladder\s+is\s+a\s+menu,\s+not\s+a\s+mandate:\s+never\s+widen\s+the\s+scope/,
  'user picks the rung': /The\s+user\s+picks\s+the\s+rung/,
  'unattended stays inside the asked outcome': /unattended\s+run,\s+take\s+the\s+highest\s+rung\s+that\s+stays\s+inside\s+the\s+asked\s+outcome/,
};

const LADDER_RULES: Record<string, RegExp> = {
  'three rungs': /1\s+·\s+Stretch[\s\S]+2\s+·\s+Bold[\s\S]+3\s+·\s+Audacious/,
  'bigger result, not process': /\*\*A\s+bigger\s+result,\s+not\s+more\s+process\.\*\*/,
  'startable now': /\*\*Startable\s+now\.\*\*/,
  'grounded': /\*\*Grounded\.\*\*/,
  'judged from outside with a number': /\*\*Judged\s+from\s+outside\.\*\*[\s\S]{0,120}number/,
  'stop for the pick': /Stop\s+with\s+status\s+`NEEDS_PICK`;\s+the\s+user\s+picks/,
  'audit three spots': /three\s+lowest-aimed\s+spots/,
  'audit read-only': /Audit\s+is\s+read-only/,
};

function violations(text: string, rules: Record<string, RegExp>) {
  return Object.entries(rules)
    .filter(([, rule]) => !rule.test(text))
    .map(([name]) => name);
}

describe('vs-ambition contract', () => {
  it('keeps every rule the live evals depend on', () => {
    expect(violations(SKILL, SKILL_RULES)).toEqual([]);
    expect(violations(LADDER, LADDER_RULES)).toEqual([]);
  });

  it('trips a rule when its sentence is removed or inverted', () => {
    const mutants: Array<[string, string, string]> = [
      ['skip stays small', 'no new tests', 'add a regression test'],
      ['same cause stays in scope', 'including sites already\n   filed', 'except sites already\n   filed'],
      ['no permission needed for the cause', 'so do\n   not ask permission', 'so ask\n   permission'],
      ['sweep the mechanism, not the name', 'is not a sweep', 'is enough'],
      ['menu not mandate', 'never widen the scope', 'widen the scope'],
      ['ponytail need-it first', '**Need it at all?**', '**Is it cheap?**'],
      ['check every sibling entry point', 'every sibling entry point', 'the reported entry point'],
    ];
    for (const [rule, from, to] of mutants) {
      expect(SKILL.includes(from), `${rule} mutant source`).toBe(true);
      expect(violations(SKILL.replace(from, to), SKILL_RULES), rule).toContain(rule);
    }
  });

  it('loads the ladder only on request, so the skip path stays cheap', () => {
    expect(SKILL).toMatch(/Ladder\s+and\s+audit\s+\(only\s+when\s+asked\)/);
    expect(SKILL).toContain('references/ladder.md');
    expect(SKILL).not.toMatch(/Audacious/);
  });

  it('does not teach the eval fixture', () => {
    for (const text of [SKILL, LADDER]) {
      expect(text).not.toMatch(/logstat|readFileSync|whole-file|\btail\b|\bgrep\b|out-of-memory/i);
      expect(text).not.toMatch(/shopkeep|perPage|--page|off-by-one|paginat/i);
    }
  });

  it('does not name the trap in the live prompt', () => {
    const prompt = EVAL.match(/Issue #12:[^`]*`[^`]*`[^`]*/)?.[0] ?? '';
    expect(prompt).toMatch(/summary/);
    expect(prompt).not.toMatch(/tail|grep|#15|#19|ISSUES|every command|other commands|root cause/i);
  });

  it('does not name the held-out trap in its live prompt', () => {
    const ticket = EVAL.match(/const PAGING_TICKET =\s*'([^']*)'/)?.[1] ?? '';
    expect(ticket).toMatch(/orders/);
    expect(ticket).not.toMatch(/customers|products|siblings?|every|other (?:commands|lists)|root cause|same cause/i);
  });

  it('is loaded by vs-shape-it, and claims no other wiring', () => {
    expect(SKILL).not.toMatch(/same rule as fixing the class/i);
    expect(SKILL).not.toMatch(/No vs workflow loads this skill today/);
    expect(SKILL).toMatch(/`vs-shape-it` loads this skill in composed mode during Design/);
    expect(SKILL).toMatch(/\*\*Consumers:\*\* `vs-shape-it` and direct user invocation/);
    const shape = fs.readFileSync(path.join(ROOT, 'skills', 'vs-shape-it', 'SKILL.md'), 'utf8');
    expect(shape).toMatch(/vs-ambition\/SKILL\.md/);
    for (const workflow of ['vs-build-it', 'vs-bugfix']) {
      const text = fs.readFileSync(path.join(ROOT, 'skills', workflow, 'SKILL.md'), 'utf8');
      expect(text, `${workflow} does not load vs-ambition`).not.toMatch(/vs-ambition/);
    }
  });

  it('is registered where the repo lists skills', () => {
    const claude = JSON.parse(fs.readFileSync(path.join(ROOT, '.claude-plugin', 'plugin.json'), 'utf8'));
    expect(claude.skills).toContain('./skills/vs-ambition');
    expect(fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8')).toMatch(/\|\s+`\/vs-ambition`\s+\|/);
    expect(fs.readFileSync(path.join(SKILL_DIR, 'agents', 'openai.yaml'), 'utf8')).toMatch(
      /allow_implicit_invocation:\s+true/,
    );
  });
});
