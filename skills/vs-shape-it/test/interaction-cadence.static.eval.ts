import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';

const SKILL = fs.readFileSync(path.resolve(__dirname, '..', 'SKILL.md'), 'utf8');

describe('shape-it: interaction cadence', () => {
  it('runs interaction, independent shaping, then interaction', () => {
    const opening = SKILL.indexOf('### 1. Opening interaction');
    const independent = SKILL.indexOf('### 2. Independent shaping');
    const closing = SKILL.indexOf('### 3. Closing interaction');

    expect(opening).toBeGreaterThan(-1);
    expect(independent).toBeGreaterThan(opening);
    expect(closing).toBeGreaterThan(independent);
  });

  it('expects the user early and protects the independent middle from question drip', () => {
    expect(SKILL).toMatch(/assume the user is available and engaged/i);
    expect(SKILL).toMatch(/assume the user may be away until the closing\s+interaction/i);
    expect(SKILL).toMatch(/do not\s+drip follow-up questions/i);
  });

  it('requires explicit alignment before independent shaping', () => {
    const opening = SKILL.slice(
      SKILL.indexOf('### 1. Opening interaction'),
      SKILL.indexOf('### 2. Independent shaping'),
    );

    expect(opening).toMatch(/explicit alignment checkpoint/i);
    expect(opening).toMatch(/least-supported expensive-to-reverse assumption/i);
    expect(opening).toMatch(/explicitly asks for no questions/i);
    expect(opening).toMatch(/outcome,\s+boundary,\s+and proof of success/i);
  });

  it('distinguishes a guided interview from adversarial plan review', () => {
    const routing = SKILL.slice(
      SKILL.indexOf('## Route the input'),
      SKILL.indexOf('## Long-horizon shaping'),
    );
    const interview = SKILL.slice(
      SKILL.indexOf('#### Guided Explore interview'),
      SKILL.indexOf('```markdown'),
    );

    expect(routing).toMatch(/grill this plan.*Challenge/is);
    expect(routing).toMatch(/grill me.*question me.*Guided Explore/is);
    expect(interview).toMatch(/up to 3 independent consequential strategic questions per round/i);
    expect(interview).toMatch(/next round.*answers/i);
    expect(interview).toMatch(/Accept `done`, `skip`, `back`, `\?`, `research`, `show`, and `eli5`/i);
    expect(interview).toMatch(/agent supplies facts, code reading, and recommendations/i);
  });

  it('shows a visual checkpoint with progress, subskills, and the shaping output', () => {
    const interview = SKILL.slice(
      SKILL.indexOf('#### Guided Explore interview'),
      SKILL.indexOf('For either cadence'),
    );

    expect(interview).toMatch(/Progress: <25\|50\|75\|100>%/i);
    expect(interview).toMatch(/Your input needed/i);
    expect(interview).toMatch(/Subskills completed:/i);
    expect(interview).toMatch(
      /Subskills completed:.*\/vs-\* → concrete contribution/is,
    );
    expect(interview).toMatch(/Output:.*Goal Contract.*Execution Strategy/is);
    expect(interview).toMatch(/resolved.*open decisions/i);
    expect(interview).toMatch(/Do not show.*time.*question count/is);
    expect(interview).toMatch(/Accept `done`, `skip`, `back`, `\?`, `research`, `show`, and `eli5`/i);
  });

  it('confirms the mental model before autonomy and ends with handoff readiness', () => {
    const opening = SKILL.slice(
      SKILL.indexOf('### 1. Opening interaction'),
      SKILL.indexOf('### 2. Independent shaping'),
    );
    const closing = SKILL.slice(
      SKILL.indexOf('### 3. Closing interaction'),
      SKILL.indexOf('## Confusion'),
    );

    expect(opening).toMatch(/mental model/i);
    expect(opening).toMatch(/no more than three bullets/i);
    expect(opening).not.toMatch(/fundamental.*ambiguous.*single confirmation/is);
    expect(opening).toMatch(/Do not start another question round/i);
    expect(closing).toMatch(/Goal Contract.*ready.*open decisions/is);
  });

  it('returns for approval with completed work and explicit strategic uncertainty', () => {
    expect(SKILL).toMatch(/Put the complete recommendation/i);
    expect(SKILL).toMatch(/in the linked files, not in chat/i);
    expect(SKILL).toMatch(/unresolved strategic/i);
    expect(SKILL).toMatch(/approval/i);
  });

  it('discovers operational context and keeps routing metadata subordinate to the design', () => {
    expect(SKILL).toMatch(/discover the active workspace, repository, and existing artifacts/i);
    expect(SKILL).toMatch(/ordinary navigation is not a strategic question/i);
    expect(SKILL).toMatch(/does not replace or\s+suppress the closing design/i);
  });

  it('gives every question a Why tldr of the user-world stake', () => {
    const opening = SKILL.slice(
      SKILL.indexOf('### 1. Opening interaction'),
      SKILL.indexOf('### 2. Independent shaping'),
    );
    expect(opening).toMatch(/\*\*Why:\*\*/);
    expect(opening).toMatch(/user-world stake if they pick\s+wrong/i);
    expect(opening).toMatch(/not a call to `\/vs-tldr`/);
  });

  it('ends every question with Research this and Show me, never Drill', () => {
    const opening = SKILL.slice(
      SKILL.indexOf('### 1. Opening interaction'),
      SKILL.indexOf('### 2. Independent shaping'),
    );
    expect(opening).toMatch(/D\. Research this — how\s+other products and repos solve it/);
    expect(opening).toMatch(/E\. Show me — a quick mock or\s+diagram of these options/);
    expect(opening).toMatch(/last two\s+options, same labels/);
    expect(opening).toMatch(/Always end with the same two options, Research this\s+and Show me/i);
    expect(opening).toMatch(/`1D` or `research` researches that question; `1E` or\s+`show` shows it/);
    expect(opening).not.toMatch(/\bDrill\b/);
    expect(opening).not.toMatch(/D\. Drill/);
  });

  it('keeps eli5 as drill-down only and makes research answers blocking', () => {
    const opening = SKILL.slice(
      SKILL.indexOf('### 1. Opening interaction'),
      SKILL.indexOf('### 2. Independent shaping'),
    );
    expect(opening).toMatch(/`\/vs-eli5` is drill-down only/);
    expect(opening).toMatch(/never by default/);
    expect(opening).toMatch(/`check how others do it`/);
    expect(opening).toMatch(/is blocking/);
    expect(opening).toMatch(/resolve it before the close/i);
    expect(opening).toMatch(/Do not fill it with a default/);
  });

  it('stops Guided Explore after one expensive call, not every expensive choice', () => {
    const interview = SKILL.slice(
      SKILL.indexOf('#### Guided Explore interview'),
      SKILL.indexOf('For either cadence'),
    );
    expect(interview).toMatch(/outcome, boundary, and one expensive-to-reverse\s+call/i);
    expect(interview).toMatch(/stated reversible default in the spec/i);
    expect(interview).toMatch(/Keep Why \+\s+Research this \+ Show me as the last options/i);
    expect(interview).not.toMatch(/expensive-to-reverse choices are clear/i);
    expect(interview).not.toMatch(/Stop interviewing once outcome, boundary, success proof/i);
    expect(interview).toMatch(/Do not keep grilling until all expensive choices are clear/i);
  });
});
