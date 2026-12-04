# Visual plan: UI research, mock, plan page

Load this only when the design changes a user-facing screen or flow. For backend,
CLI, data, infra, or docs work, do not read it: write `Mock: skipped (no UI)` and
`Plan page: skipped (no UI)` in the spec and stay on the Markdown close.

Everything here is a planning file saved outside the source tree, under
`~/.vs/$PROJECT_ID/`. It is not implementation, so "do not write code" does not
skip it. Run the three steps in order during independent shaping.

## 1. UI-pattern research

Run this on the screen or flow the design changes, even when other external
research is skipped. The opening-round offer and its skip rule in Research prior
art do not apply to it.

- **Mobbin MCP**, when connected: how shipping products lay out this screen or
  flow. Name 2-3 references and the pattern each one uses.
- **OctoCode MCP**, when connected: how open repos implement it. Follow
  [`../../vs-octocode/SKILL.md`](../../vs-octocode/SKILL.md); its CLI fallback
  counts as connected.

Check the host's tool list for a Mobbin or OctoCode tool and call it when one is
there. Do not install or sign in to anything. When only one is connected, use it
and name the missing one. When neither is connected, write exactly
`UI research: Mobbin and OctoCode not connected — skipped` in the spec and on the
plan page, then continue from repository evidence. A host web search may stand in,
labeled as such.

Research is evidence, not authority. Cite what changed the design.

## 2. Mock before approval

Build the 1-3 key states the design changes: the screen before and after, plus the
one state most likely to surprise (empty, error, or the new step). Reuse
`/vs-prototype`'s inline-preview route
([`inline-preview.md`](../../vs-internal-shared/references/inline-preview.md)).
When the host has no inline preview, write one standalone HTML mock, named for the
screen (for example `<screen>-mock.html`), under `~/.vs/$PROJECT_ID/`, never in the
source tree. Use the real labels and the real neighboring controls from the code
you read. The mock is throwaway: it shows what the user will see, not how it is
built.

When the user picked Show me on a UI question during the opening, that mock counts;
extend it instead of starting over. When a cheap prototype would answer a costly
design question beyond the look of the screen, recommend `/vs-prototype`.

## 3. Plan page

One HTMDX page of the spec, built with [`/vs-show-me`](../../vs-show-me/SKILL.md)
from its proposal shell (`assets/proposal.html`). It holds, in this order:

1. **Decision:** the recommendation in plain words, why it wins, and the
   alternatives it beat.
2. **Diagram:** one mermaid flow or state diagram of what changes, or `<Machine>`
   when each state has a screen. In plain HTML without the shell, a mermaid block
   is `<pre class="mermaid">flowchart LR ...</pre>` plus the mermaid ESM script, or
   draw inline SVG. Never ASCII arrows or a `<pre>` box drawing: that is prose, not
   a diagram.
3. **Risks:** the sharpest way it can fail, the pushback verdict, and the open
   decisions.
4. **Before/after:** the mock from step 2, in `<Mock>` or as matched stills.

Also show what UI research found, or its skip line. Link the Markdown spec, Goal
Contract, and any ADR: they stay the thing the user approves. The page is a short
review of the spec, not a replacement contract. Link the page and the mock in the
reply.

A screen or flow always gets the plan page, including a `NOT_READY` close, where the
page leads with the block. The only skip is a single-surface change with no options
and no risks, such as one label or one default. Then write
`Plan page: skipped (single surface, no options or risks)`, still make the mock, and
keep the 4-item close in chat.
