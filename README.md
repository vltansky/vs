# vs

vs is built for the handshake between humans and coding agents. It gives agents
the context and methods to run longer without getting stuck, then helps them
explain the result and ask for human input in a form people can quickly
understand.

The result is longer autonomous agent runs with clear points for humans to
review, align, and redirect the work.

![VS keeps agents working autonomously and brings humans back at focused alignment points](assets/human-agent-sync.png)

## Work in different rhythms

Agents and humans work on different timescales. An agent can stay inside a task
long enough to plan, implement, test, debug, and verify. Human attention moves
between projects, so context fades. When the agent needs direction, raw logs
and long explanations force the human to reconstruct the task.

vs improves both sides of that handshake. Between handshakes, it gives the
agent shared context and methods such as planning, TDD, debugging, review, QA,
and verification to keep moving for longer. At each handshake, the agent turns
its work into a short explanation and evidence the human can inspect, including
test results, diffs, screenshots, and video. It asks only the questions or
decisions needed for the next run.

The human brings wider context, priorities, judgment, and taste. They review
the evidence, align the direction, and focus the next stretch of work. The
result is longer autonomous agent runs and clearer, lower-effort human
involvement.

## How vs works

```mermaid
flowchart LR
    I[Idea] --> S["/vs-shape-it<br/>Decide"] --> B["/vs-build-it<br/>Build and verify"]
    B --> P["/vs-ship-it<br/>Publish and follow"]
    P --> O[Pull request]

    S -. composes .-> SC["/vs-ponytail · /vs-architect? · /vs-octocode?<br/>/vs-pushback · /vs-eli5 · /vs-eval?"]
    B -. composes .-> BC["/vs-ponytail · /vs-pushback · /vs-decide-for-me<br/>/vs-tdd · /vs-debug-mode?<br/>/vs-roast-code? · /vs-deslop?<br/>/vs-qa? · /vs-verify · /vs-before-after? · /vs-eval?"]
    P -. composes .-> PC["/vs-baby-sit"]
```

`?` means conditional. `/vs-ponytail` is both a public building block and an
always-on solution-size rule delivered to Claude, Codex, and Cursor sessions
by hooks.
Shape-it uses it to cut scope, build-it uses it while planning and implementing,
and roast-code uses it to identify removable machinery during review.

## Core workflows

### `/vs-shape-it`: turn intent into an approved direction

Turns an idea into an evidence-backed design for your approval.

```mermaid
flowchart TD
    I[Input] --> R{What did you bring?}
    R -- Vague idea --> E[Explore<br/>Up to 3 independent questions in one batch]
    R -- "Interview me" --> G[Guided Explore<br/>Up to 3 adaptive questions per round]
    R -- Formed plan --> C["Challenge<br/>/vs-pushback"]
    E --> S["Research and design<br/>/vs-octocode? · Mobbin? · /vs-architect? · /vs-eval?<br/>UI mock for a screen or flow"]
    G --> S
    S --> X["Stress-test<br/>/vs-pushback"]
    X --> D{Strategic decisions resolved?}
    C --> D
    D -- Yes --> M{Explore mode?}
    M -- Yes --> K["Plan page<br/>/vs-show-me: decision, diagram, risks, mock"] --> O[Approval-ready design]
    M -- No --> O
    K -. "approve" .-> B["/vs-build-it<br/>same run"]
    D -- No --> L[Living spec<br/>Open decisions and next decision]
    L -. Next session .-> S
```

### `/vs-build-it`: turn the direction into working code

Turns the approved direction into working, verified code.

```mermaid
flowchart TD
    I[Requested outcome] --> P{Approved plan?}
    P -- No --> A["Create plan<br/>/vs-architect?"]
    P -- Yes --> C["Challenge plan<br/>/vs-pushback"]
    A --> C
    C --> R{Ready to build?}
    R -- No --> S[Stop for strategic decision]
    R -- Yes --> E["Implement<br/>/vs-tdd · /vs-decide-for-me"]
    E --> D{Failure needs investigation?}
    D -- Yes --> G["Debug from evidence<br/>/vs-debug-mode"] --> E
    D -- No --> V["Review integrated diff<br/>/vs-roast-code? · /vs-deslop?"]
    V --> Q{Changed browser behavior?}
    Q -- Yes --> B["Focused browser QA<br/>/vs-qa"]
    Q -- No --> O["Verify<br/>/vs-verify"]
    B --> O
    O --> H["Handoff<br/>/vs-before-after? · /vs-eval?"]
```

### `/vs-ship-it`: publish and follow through

Publishes the scoped work and reports its CI and review status.

```mermaid
flowchart TD
    I[Permission to publish] --> D{PR or direct push?}
    D -- PR --> C["Check, commit, push<br/>/vs-eval for skill contracts"]
    C --> B["Prepare PR description<br/>feature_area: title<br/>One sentence and matched Before/After proof<br/>Risk badges, then the explanation (blocker action first)<br/>One expander for recordings and verification"]
    B --> M["Reuse or capture proof<br/>matched Before/After screenshots<br/>short video for interactions<br/>paired output, key diff hunk, optional mermaid"]
    M --> O[Create and verify a regular PR] --> W["Follow CI and GitHub review<br/>repairs go draft until the new head is green<br/>/vs-baby-sit"]
    D -- Direct push --> F[Check destination, commit, push] --> S[Verify remote SHA]
```

## Quick start

### Install

Run the unified installer. The same command installs vs the first time and
updates it on later runs for every supported coding agent it detects:

```bash
gh api repos/vltansky/vs/contents/install.sh -H "Accept: application/vnd.github.raw" | bash
```

On Windows:

```powershell
gh api repos/vltansky/vs/contents/install.ps1 -H "Accept: application/vnd.github.raw" | iex
```

Restart your agent session after installation or update.

### Use

```text
/vs-shape-it Add saved filters to search
/vs-build-it Implement the approved design
/vs-ship-it
```

## Other skills

Core workflows compose smaller skills automatically. Invoke another skill when
you want a different entry point or one specific phase.

| Layer | Skills | Use them for |
|---|---|---|
| Core workflows | `/vs-shape-it`, `/vs-build-it`, `/vs-ship-it` | Taking a change from idea to pull request |
| Advanced workflows | `/vs-improve`, `/vs-bugfix`, `/vs-fix-pr`, and others | Starting from a different situation or owning a specialized outcome |
| Building blocks | `/vs-tdd`, `/vs-debug-mode`, `/vs-qa`, `/vs-verify`, and others | Controlling one specific phase directly |

### Minimum solutions by default

VS chooses the smallest complete solution that meets the requirements. It does
not trade away security, accessibility, tests, or verification.
`/vs-ponytail` owns this rule: avoid new code when possible, then prefer
repository reuse, the standard library or native platform, an installed
dependency, and only then the smallest local implementation. Meaningful uses
show the chosen rung, machinery avoided, completeness proof, and deferred
scope.

Shape-it composes Ponytail into its proposed cut. Build-it applies it during
planning, implementation, and the final cleanup pass. Pushback applies it while
challenging scope, alternatives, and proposed machinery. Roast-code runs a
named Ponytail pass for both large and small reviews. Claude, Codex, and
Cursor also receive the canonical contract through session and subagent hooks,
so it applies outside explicit VS workflows. Codex dropped plugin-manifest
hooks, so the installer registers the hook in `~/.codex/hooks.json`; approve
it once when Codex asks for hook trust. Set `VS_PONYTAIL=off` to troubleshoot
the hook; `VS_MINIMUM_SOLUTION=off` remains a compatibility alias.

### Advanced workflows

| Skill | Use it to |
|---|---|
| `/vs-architect` | Find and compare evidence-backed ways to deepen a codebase's modules |
| `/vs-improve` | Audit a repo and write prioritized implementation plans without editing source |
| `/vs-bugfix` | Reproduce, fix, verify, and review a bug end to end |
| `/vs-fix-pr` | Evaluate and address PR feedback with approval before replies or resolution |
| `/vs-baby-sit` | Keep repairs draft until the current head earns ready-for-review and merge-ready evidence |
| `/vs-swarm` | Run a long multi-lane agent swarm that ships through one gated, serialized path and ends with a summary |

Architecture: /vs-architect -> /vs-shape-it -> /vs-build-it

### Building blocks

| Skill | Use it to |
|---|---|
| `/vs-ponytail` | Choose the smallest complete solution and expose what machinery it avoided |
| `/vs-ambition` | Fix a bug's cause at every site, or aim a task at its outcome, with a pass/fail check the model does not grade; skips small, clear tasks. `/vs-shape-it` loads it during Design. The ladder and audit modes have no behavior eval yet |
| `/vs-pushback` | Stress-test a formed proposal with evidence, a smaller Ponytail alternative, and targeted decision questions |
| `/vs-prototype` | Answer one UI or logic question with throwaway code |
| `/vs-octocode` | Find external GitHub examples, patterns, and prior art |
| `/vs-show-me` | Turn source material into one portable visual HTMDX artifact |
| `/vs-rfc-research` | Turn code and research evidence into an RFC, ADR, or proposal |
| `/vs-tdd` | Run a red-green-refactor loop |
| `/vs-debug-mode` | Find a root cause before proposing a fix |
| `/vs-roast-code` | Review a diff in two passes, with a second opinion for substantial changes |
| `/vs-ui` | Design, build, critique, and improve UI: layout, color, type, motion, and interaction feel |
| `/vs-qa` | Test a web interface in a browser, fix issues, and verify again |
| `/vs-verify` | Prove a change works with concrete evidence |
| `/vs-deslop` | Simplify bloated or repetitive code without changing behavior |
| `/vs-write` | Write or reshape clear prose without losing substance |
| `/vs-before-after` | Show the functional behavior before and after a diff |
| `/vs-tldr` | Compress the last explanation: shorter and simpler, same meaning |
| `/vs-explain-back` | Rewrite the user's messy explanation as a clean proposal, then ask clarifying questions |
| `/vs-eli5` | Explain from zero with big pictures and few words, via `/vs-show-me` |
| `/vs-explain-video` | Make a short narrated explainer video of a topic, code path, or PR |
| `/vs-explain-pr` | Make a narrated video of an open PR from its body and media, and add it to the PR (offered by `/vs-ship-it`) |
| `/vs-eval` | Write PathGrade static pins and live evals with exclusive contracts, not slogan mentions |
| `/vs-tune-skill` | Grade one named skill from local chats and propose a scratch diff |
| `/vs-perf` | Optimize performance against an explicit evaluator |
| `/vs-to-issues` | Turn a plan, spec, or RFC into vertical-slice GitHub issues |
| `/vs-steal` | Find ideas worth porting from another repository |
| `/vs-setup-adr` | Add an ADR convention and scaffolding to a repository |
| `/vs-decide-for-me` | Resolve tactical uncertainty before interrupting you |
| `/vs-ask` | Recommend the best currently installed VS skill for your goal without starting it |
| `/vs-next` | Decide whether the current work should continue, delegate, hand off, compact, clear, or stop |
| `/vs-search-threads` | Find and diagnose Codex, Claude Code, or Cursor conversations from transcript evidence |
| `/vs-recap` | Explain the current situation or recent changes from zero prior context, with next actions |
| `/vs-retro` | Extract session learnings and route them to durable destinations |
| `/vs-disk-cleanup` | Free disk space from stale agent worktrees, old `~/.vs` artifacts, and dev leftovers |
| `/vs-try-skill` | Blind-test a skill and compare its behavior with expectations |

## Other installation options

vs ships native plugin manifests for Claude Code, Codex, and Cursor. All three
load the same `SKILL.md` files under `skills/`.

### Unified installer

The primary installer uses your existing `gh` authentication and also works for
private clones:

```bash
gh api repos/vltansky/vs/contents/install.sh -H "Accept: application/vnd.github.raw" | bash
```

On Windows:

```powershell
gh api repos/vltansky/vs/contents/install.ps1 -H "Accept: application/vnd.github.raw" | iex
```

From a clone, run `./install.sh` or `npm run install-plugin` (Windows:
`./install.ps1` or `npm run install-plugin:windows`).

Re-run the installer to update every detected agent. It refreshes existing
marketplaces and plugins first, falling back to first-time installation when
they are not present.

### Flat skills from a clone

`npm run install-flat` (`./install-flat.sh`) replaces the plugin with skills
symlinked to the clone, so edits are live in every agent. Use it for hosts that
only read filesystem skills, such as T3 Code. It links into `~/.claude/skills`
and disables the Claude plugin, links into `~/.agents/skills` and removes the
Codex plugin (pointing Codex's `vs-artifact` MCP and Ponytail hook at the
clone), and links into `~/.gemini/config/skills` for Antigravity (`agy`) and
T3 Code's Antigravity provider (disabling the `agy` plugin if installed). Cursor
already reads `~/.claude/skills`. `./install-flat.sh --undo` restores the
plugins.

### Native marketplace installation

Use these platform-specific commands if you prefer startup-time automatic
updates instead of rerunning the unified installer.

#### Codex

```bash
codex plugin marketplace add vltansky/vs
codex plugin add vs@vs
```

Codex refreshes Git marketplaces and installed plugins automatically at startup.
The plugin includes a searchable VS artifact library and durable review comments,
with `comment.created` MCP Events for subscribed hosts. See the [MCP guide](mcp/README.md)
for tools, storage, event support, and host verification limits.

The plugin includes the bundled `vs-artifact` MCP server for `/vs-show-me` and
`/vs-eli5`.

Both presentation tools accept optional `findings` and `constraints` alongside
the saved HTMDX `path`. Include findings when the report has concrete next
actions for the reader to review:

```json
{
  "path": "/absolute/path/under/.vs/workflow-review.html",
  "reviewQuestion": "Which findings should the agent work on?",
  "findings": [{
    "id": "validation",
    "title": "Small repairs repeat broad checks",
    "summary": "The workflow reruns a broad suite after bounded repairs.",
    "request": "Draft a scoped validation command matrix.",
    "evidence": [{ "source": "Workflow review, turn 3", "quote": "Keep required CI unchanged." }]
  }],
  "constraints": "Keep required CI unchanged. Draft only."
}
```

Use unique IDs and at least one source per finding (up to 12 findings). The App
lets the reader select draft, investigate, disagree, or defer; add directions
and shared constraints; then preview and explicitly confirm the request before
sending it to the current chat. It uses the standard MCP Apps `ui/message`
handoff, and reports host rejection or uncertain delivery. Hosts without text
messaging get a copy/manual-paste fallback. Selecting findings does not send a
message or authorize implementation. The Artifact tab keeps the portable HTML
available; calls without findings retain the original display.

For a flat Codex install from a local checkout, run `./install.sh --codex-flat`
or `./install.ps1 --codex-flat` on Windows. This copies the VS skills and the
bundled server into `CODEX_HOME` and registers `vs-artifact` with `codex mcp`.
Restart Codex to load the new tools. Copying a skill directory alone does not
register MCP; the HTML, URL, screenshot, and chat summary fallback still works.

#### Claude Code

```text
/plugin marketplace add vltansky/vs
/plugin install vs@vs
```

Enable marketplace auto-update in `/plugin`, then restart Claude Code.

### Cursor

Cursor 2.5+ has no plugin-install CLI. For automatic updates, import
`vltansky/vs` through a team marketplace and turn on **Enable Auto Refresh**.
Otherwise, clone the plugin locally and reload Cursor:

```bash
git clone https://github.com/vltansky/vs ~/.cursor/plugins/local/vs
```

### Antigravity (`agy`)

Antigravity converts `.claude-plugin/plugin.json` directly on install (skills,
MCP servers, and `SessionStart` hook):

```bash
agy plugin install https://github.com/vltansky/vs
```

For T3 Code's Antigravity provider (which reads `~/.gemini/config/skills/`
rather than `~/.gemini/config/plugins/`), use `./install-flat.sh` above.

You can also copy any self-contained directory under `skills/` into your agent's
skills folder. Use the flat installer above when you want MCP App presentation.

## Included tooling

vs includes [octocode MCP](https://github.com/bgauryy/octocode-mcp) for
evidence-backed code research. It supports `/vs-octocode`,
`/vs-rfc-research`, `/vs-steal`, and prior-art passes in `/vs-shape-it` and
`/vs-pushback`. If a host does not load plugin MCP config, those skills fall
back to the [octocode CLI](https://octocode.ai/)
(`npx -y octocode@latest tools <name> --queries '<json>' --compact`), which
exposes the same tools.

Optional tools add capabilities without being required for the rest of vs:

- [dev-browser](https://github.com/anthropics/dev-browser) for browser QA
- [`gh`](https://cli.github.com/) for PR creation and review threads
- [Codex CLI](https://github.com/openai/codex) for cross-model review

## Developing skills

```text
skills/            skill definitions and supporting files
skills/vs-*/test/  PathGrade behavior evals and fixtures
adr/               architecture decision records
vitest.config.ts   PathGrade plugin configuration
```

Skill behavior is tested with
[`@wix/pathgrade`](https://github.com/wix-incubator/pathgrade), which runs a real
coding agent against each skill and scores the result. Evals live beside their
skills in `skills/vs-*/test/*.eval.ts`.

On macOS, PathGrade can reuse local Claude Code or Codex subscription credentials
from Keychain. Set `ANTHROPIC_API_KEY` or `OPENAI_API_KEY` only when you want to
use a key or proxy instead.

```bash
npm install
npm run typecheck
npm run eval:static
npm run eval
npm run eval -- skills/vs-shape-it/test
PATHGRADE_AGENT=codex npm run eval
npm run eval:preview
```

Use `npm run eval:static` as the default edit loop. Each behavior eval starts a
live agent, so the full `npm run eval` suite takes minutes and may require agent
credentials.

Prefer the `npm run eval*` scripts so PathGrade's Vitest timeouts and worker
caps stay consistent. On macOS, PathGrade reuses Claude Code Keychain OAuth
without copying `~/.claude.json` or enabling Claude.ai MCP connectors.

## Acknowledgements

vs builds on ideas from
[superpowers](https://github.com/obra/superpowers),
[Ponytail](https://github.com/dietrichgebert/ponytail),
[Matt Pocock's skills](https://github.com/mattpocock/skills),
[oh-my-claudecode](https://github.com/yeachan-heo/oh-my-claudecode),
[gstack](https://github.com/garrytan/gstack),
[shadcn/improve](https://github.com/shadcn/improve),
[OpenClaw's agent skills](https://github.com/openclaw/agent-skills), and
[Impeccable](https://github.com/pbakaus/impeccable).

The pipeline framing owes a lot to gstack. vs applies these ideas to repository
work with explicit skill layers, flow contracts, built-in review and testing,
and durable handoffs between humans and coding agents.

See [Third-party notices](THIRD_PARTY_NOTICES.md) for source and license details.

## License

MIT
