import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';

const SKILL = fs.readFileSync(path.resolve(__dirname, '..', 'SKILL.md'), 'utf8');
const VISUAL = fs.readFileSync(path.resolve(__dirname, '..', 'references', 'visual-plan.md'), 'utf8');

describe('shape-it: design quality', () => {
  it(
    'prioritizes problem, boundary, and kill-criterion questions without asking by rote',
    () => {
      const opening = SKILL.slice(
        SKILL.indexOf('### 1. Opening interaction'),
        SKILL.indexOf('### 2. Independent shaping'),
      );

      expect(opening).toMatch(/problem.*outcome/i);
      expect(opening).toMatch(/system boundary.*ownership/i);
      expect(opening).toMatch(/kill criterion.*not worth building/i);
      expect(opening).toMatch(/do not ask all three by rote/i);
    },
  );

  it('covers failure behavior when the design crosses a runtime boundary', () => {
    const design = SKILL.slice(
      SKILL.indexOf('#### Design\n'),
      SKILL.indexOf('#### Record the decision'),
    );

    expect(design).toMatch(
      /failure modes,\s+degradation\/recovery,\s+and ownership/i,
    );
    expect(design).toMatch(/runtime or operational boundar/i);
  });

  it('self-reviews the integrated design after pushback and before closing', () => {
    const strategy = SKILL.indexOf('#### Design the execution strategy');
    const pushback = SKILL.indexOf('#### Stress-test with pushback');
    const review = SKILL.indexOf('#### Self-review the design');
    const closing = SKILL.indexOf('### 3. Closing interaction');
    const reviewText = SKILL.slice(review, closing);

    expect(pushback).toBeGreaterThan(strategy);
    expect(review).toBeGreaterThan(pushback);
    expect(closing).toBeGreaterThan(review);
    expect(reviewText).toMatch(/TBD,\s+TODO,\s+placeholder/i);
    expect(reviewText).toMatch(/internal consistency/i);
    expect(reviewText).toMatch(/scope check/i);
    expect(reviewText).toMatch(/ambiguity check/i);
  });

  it('closes with one saved plan page, never auto-opened', () => {
    const closing = SKILL.slice(SKILL.indexOf('### 3. Closing interaction'));
    expect(SKILL).toMatch(/Challenge hands the whole\s+session to pushback in interactive mode/);
    expect(SKILL).toMatch(/pushback composes the close-time\s+`\/vs-eli5`/);
    expect(closing).toMatch(/a screen or flow closes with one\s+HTMDX plan page/);
    expect(closing).toMatch(/only close artifact/);
    expect(closing).toMatch(/references\/visual-plan\.md/);
    expect(closing).toMatch(/\*\*No UI:\*\* the page is optional\. Skip it unless the user asks for one or picked\s+Show me/);
    expect(closing).toMatch(/`Plan page: skipped \(no UI\)`/);
    expect(closing).toMatch(/\*\*Screen or flow:\*\* skip it only for a single-surface change with no options and\s+no risks/);
    expect(closing).toMatch(/`Plan page: skipped \(single surface, no options or risks\)`/);
    expect(closing).toMatch(/`\/vs-eli5` is drill-down only here/);
    expect(closing).toMatch(/Do not compose it by default/);
    expect(closing).not.toMatch(/always compose \[`\/vs-eli5`\]/i);
    expect(closing).not.toMatch(/Do not skip the eli5/);
    expect(closing).toMatch(/Do not auto-open/i);
    expect(closing).toMatch(/do not run `open` or `xdg-open`/i);
    expect(closing).toMatch(/never a\s+replacement contract/);
    expect(closing).toMatch(/Do not paste\s+the Goal Contract/);
    expect(closing).toMatch(/Chat is only this exclusive 4-item close, in this order/);
    expect(closing).toMatch(/1\. The first sentence is the TLDR/);
    expect(closing).toMatch(/Do not write a second TLDR/);
    expect(closing).toMatch(/2\. The plan page path \(or the plan page skip line\)/);
    expect(closing).toMatch(/3\. Verdict-honest Handoff/);
    expect(closing).toMatch(
      /READY or READY_WITH_RISKS:\s*`Handoff: Goal Contract ready \| <N> open decisions`/,
    );
    const notReadyHandoff = closing.match(/NOT_READY:\s*`Handoff:[^`]+`/)?.[0] ?? '';
    expect(notReadyHandoff).toMatch(/Handoff: Goal Contract blocked/i);
    expect(notReadyHandoff).not.toMatch(/Goal Contract ready/i);
    expect(closing).toMatch(/Never write `Goal Contract ready` on a NOT_READY close/);
    expect(closing).toMatch(/4\. One `Your action`/);
    expect(closing).toMatch(/Cite .*explanation-surfaces\.md.*only for chat TLDR vs artifact/s);
    expect(closing).toMatch(/Do not print it in chat/);
    expect(closing).toMatch(/Write that block in the spec/);
    expect(closing).toMatch(/do not add a second proposal or eli5 page/);
    expect(SKILL).not.toMatch(/present it to the user as an HTMDX proposal page/);
    expect(SKILL).toMatch(/\*\*Relevant:\*\*.*\/vs-eli5/);
  });

  it('keeps the visual-plan detail in a reference, loaded only for a screen or flow', () => {
    const workflow = SKILL.slice(SKILL.indexOf('## Explore workflow'), SKILL.indexOf('### 1. Opening interaction'));
    expect(workflow).toMatch(/\*\*Screen or flow:\*\* read \[`references\/visual-plan\.md`\]/);
    expect(workflow).toMatch(/\*\*No UI\*\*.*do not read it/s);
    expect(workflow).toMatch(/`Mock: skipped \(no UI\)` and `Plan page: skipped \(no UI\)`/);
    const research = SKILL.slice(SKILL.indexOf('#### Research prior art'), SKILL.indexOf('#### Design'));
    expect(research).toMatch(/UI-pattern route/);
    expect(research).toMatch(/references\/visual-plan\.md/);
    const mock = SKILL.slice(SKILL.indexOf('#### Mock before approval'), SKILL.indexOf('#### Record the decision'));
    expect(mock).toMatch(/references\/visual-plan\.md/);
    expect(mock).toMatch(/never in the source tree/);
    expect(mock).toMatch(/`Mock: skipped \(no UI\)`/);
    // the detail itself must not sit in SKILL.md
    expect(SKILL).not.toMatch(/Mobbin MCP\*\*, when connected/);
    expect(SKILL).not.toMatch(/pre class="mermaid"/);
    expect(SKILL.split(/\s+/).length).toBeLessThan(7100);
  });

  it('puts UI research, mock and plan page detail in the reference', () => {
    expect(VISUAL).toMatch(/Load this only when the design changes a user-facing screen or flow/);
    expect(VISUAL).toMatch(/\*\*Mobbin MCP\*\*, when connected/);
    expect(VISUAL).toMatch(/\*\*OctoCode MCP\*\*, when connected/);
    expect(VISUAL).toMatch(/`UI research: Mobbin and OctoCode not connected — skipped`/);
    expect(VISUAL).toMatch(/Do not install or sign in/);
    expect(VISUAL).toMatch(/1-3 key states/);
    expect(VISUAL).toMatch(/inline-preview\.md/);
    expect(VISUAL).toMatch(/never in the\s+source tree/);
    expect(VISUAL).toMatch(/named for the\s+screen/);
    expect(VISUAL).toMatch(/\*\*Decision:\*\*[\s\S]*\*\*Diagram:\*\*[\s\S]*\*\*Risks:\*\*[\s\S]*\*\*Before\/after:\*\*/);
    expect(VISUAL).toMatch(/Never ASCII arrows/);
    expect(VISUAL).toMatch(/assets\/proposal\.html/);
    expect(VISUAL).toMatch(/`Plan page: skipped \(single surface, no options or risks\)`/);
  });
});
