# Gate swarm pushes in the orchestration script

- Date: 2026-12-20

## Context

Two long autonomous multi-agent runs showed the same failures. One was an
overnight Claude Code Workflow run: five lanes, then three more, shipping
straight to trunk. The other was a two-day Codex run with 14 orchestrated
threads.

- The user's "push to main iteratively" was relayed to every workflow agent.
  Three lanes pushed on their own and bypassed review. Six review and ship
  agents then ran on empty diffs, at about 75k tokens each.
- One lane sat on a hung tool call for eight hours. The heartbeat left it
  running, and the rule "start the next round only when nothing runs" idled
  most of the budget.
- A build step wiped the evidence directory. Lanes rebuilt work another session
  had already pushed. No Wave 0 baseline existed, so every lane rediscovered
  the same flaky checks and a perf tool with a broken default path.
- One global validation lock queued 29 jobs behind one runner. Missions given
  mid-run were forgotten after compaction. Per-stage worktrees filled the disk.
- The gate checked desktop only, and a shipped change crashed on phones.

`vs-build-it` already requires disjoint write scopes and curated briefs. It
covers a single spec in one run, not hours of open-ended improvement that keeps
deploying.

## Decision

Add `vs-swarm`, a Workflow skill for long multi-lane runs:

- Control flow lives in a script. Only the ship stage pushes. The script skips
  review and ship when a branch has nothing ahead of trunk. A single ship lock
  serializes pushes onto the true trunk tip.
- Run state (brief, ledger with target claims, baseline, evidence, journal) is
  kept on disk outside build output and worktrees.
- Wave 0 baselines trunk before any lane starts.
- A heartbeat enforces a per-agent stall limit, verifies shipped SHAs on the
  remote, retries an agent that died on an API error once, and keeps rounds
  going while budget remains.
- The ship gate includes a budget gate on the weakest deploy target.
- The run ends with a one-page summary built from the ledger and the remote.

## Consequences

- Positive: review can no longer be skipped by a lane, and no-op stages cost
  nothing.
- Positive: hung lanes and dead agents are detected within one heartbeat.
- Negative: launch takes longer. Lanes, owned paths, stops, approvals and
  Wave 0 come before the first worker.
- Follow-up: a behavior eval that drives a small fixture swarm. This change
  ships only a static eval.

## Alternatives considered

- Extend `vs-build-it` with an overnight mode. Rejected: build-it ends at one
  spec's acceptance. A swarm has no single acceptance and needs heartbeat,
  budget and ledger machinery that build-it should not carry.
- Rely on prompt wording such as "never push". Rejected: the relayed user
  message overrode it in practice.
