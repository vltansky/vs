---
name: vs-swarm
description: "Use when the user asks for a swarm, many parallel agents or lanes, an overnight or AFK multi-agent run, or says 'you're the orchestrator' over several independent improvement areas that should keep shipping while they are away."
---

# Swarm

Kind: **Workflow**. Orchestrate many worker agents over hours across
independent lanes. Every change lands on trunk through one gated path, and
the run ends with a summary the user can read in five minutes.

A swarm is not the default. Multi-agent runs cost about 15x the tokens of a
single chat, and parallel writers make conflicting implicit decisions. Use one
when the work splits into lanes that write disjoint files and are each verifiable
on their own: separate places, subsystems, modules, unrelated bugs. A single
feature split by layer (DB / API / UI) is **not** a swarm. Hand that to
`/vs-build-it`.

The user asking for a swarm is the explicit opt-in that lifts the default child
budget in
[`../vs-internal-shared/references/subagents.md`](../vs-internal-shared/references/subagents.md).
Its brief, collection, and verify-every-claim rules still apply.

## Before launch

Settle these in one message, then get one approval. Do not trickle questions
through the night.

1. **Goal and lanes.** 3-6 lanes. Each lane has an objective, **owned paths**
   (globs no other lane writes), the evidence it must produce, and a
   definition of done. Two lanes that touch one file merge into one lane or run
   one after the other. Shared names and interfaces are decided now and written
   into every brief.
2. **Delivery mode.** `trunk` (each gated change is pushed to the default
   branch, which may deploy), `branch` (integration branch, no push), or `PRs`.
   Name what a push to trunk triggers. If trunk deploys to production while
   nobody is awake, recommend `branch` or `PRs` and let the user pick.
3. **Stops.** Usage ceiling (for example "hard stop 99%"; name which meter:
   session, weekly, or a token budget, and how the heartbeat reads it),
   wall-clock end time,
   disk floor, and a per-agent stall limit (default 45 min with no progress).
4. **Up-front approvals.** Anything a person must click (OAuth, deploy
   approval, review bypass, production flags). Ask for it before launch. A
   gate that needs a human at 03:00 stalls the lane until morning. Also agree
   on rollback: who may revert a bad deploy while the user is away (default: the
   orchestrator pushes a `git revert` of the bad SHA through the ship gate).
5. **Ship gate.** The repo's own validation (typecheck, lint, test, build, repo
   policies) **plus** a budget gate for whatever the deploy can break: perf
   counts, bundle size, and memory on the weakest target device. Count what the
   deploy can break: draw calls for a 3D app, request counts and bytes for a
   web app, binary size for a CLI. Read the gate from the repo (README,
   AGENTS.md, CI config), not from memory.

No approval, no launch. If the user leaves before answering, do not start
lanes that push. At most run Wave 0 and write the plan into the run directory.

## Wave 0: baseline on trunk

Before any lane starts, run the ship gate once on current trunk and record:

- known failing checks (they fail on trunk too, so lanes must not chase them);
- baseline budget counts (whatever the ship gate counts);
- whether the measuring tools work on this machine (default paths, timeouts).

Write it to the run directory (below) as `baseline.md`. Every brief links it.
If trunk already fails a required check, the gate compares against the
baseline (no new failures) and the summary names the inherited failure. If
trunk does not build at all, stop and tell the user.
Skipping Wave 0 makes every lane rediscover the same broken tools and flaky
tests.

## Run state lives on disk

Chat memory does not survive compaction or a machine restart. Create one run
directory **outside** any build-output folder and outside worktrees (a build
can wipe `dist/`, and cleanup can remove a worktree). Example:
`~/.swarm/<repo>-<date>/`. It holds:

- `BRIEF.md`: the shared brief (template:
  [references/brief.md](references/brief.md));
- `ledger.json`: one row per task with lane, target, owner, status
  (`claimed|done|shipped|dropped|held`), branch, trunk SHA, and evidence path;
- `baseline.md`, plus `evidence/<lane>/` for before/after shots and metrics;
- `journal.md`: one line per heartbeat decision.

Lanes **claim** a target before starting it, through the orchestrator, which
alone writes the ledger (no two writers, no lock needed). Lanes re-fetch trunk
before each task. Other sessions may push concurrently, so a lane that skips
the re-check rebuilds what someone already shipped. New missions the user adds
mid-run go into the ledger at once, not just into chat.

The next round takes tasks only from the ledger's open rows and the agreed
lanes. On an open-ended goal ("improve X"), a lane proposes new rows in its
result and the orchestrator adds them only inside that lane's owned paths.

## Pipeline

One script owns control flow. A model does not decide whether a stage may
push: the script gives push to the ship stage only. Default
shape (Claude Code Workflow tool or equivalent; Codex variant in
[references/pipeline.md](references/pipeline.md)):

```
for lane in lanes (pipeline, no barrier):
  work   = agent(lane brief, worktree, strong model)    # commits locally, never pushes
  if script: `git cherry trunk work.branch` is empty -> skip review and ship
  review = agent(fresh reviewer, cheaper model, read-only)  # ownership, bugs, evidence, budget gate
  if review rejects: work = agent(fix brief, same branch) once
                     review again; still rejected -> drop
  withShipLock:                                          # one push at a time
    ship = agent(rebase on fresh trunk, run full ship gate, push, verify SHA on remote)
  ledger.update(lane, ship.sha | dropped | held)
report = agent(summary from ledger + evidence)
```

Rules the script enforces, not the prompt:

- **Only the ship stage pushes.** Workers and reviewers get "commit locally,
  never push". Do not relay push consent from the user's message into worker
  prompts. Some harnesses forward the triggering user message to every
  workflow agent, and lanes then push on their own, bypassing review. When the
  harness allows it, block `git push` outside the ship stage with a hook or a
  wrapper.
- **Check for empty work before spawning.** Skip review and ship when the
  branch has no commits ahead of trunk. Check with `git cherry` (or a
  low-effort agent that only runs it), not with the worker's own report. Six no-op review and ship agents cost
  about 75k tokens each.
- **Serialize pushes, parallelize the rest.** One ship lock. The gate runs on
  the true trunk tip after a rebase. Tie every check result to the commit SHA
  it ran on, never to "the latest build".
- **Cap heavy checks to the machine, not the backlog.** Browsers, GPU
  emulation, and full suites compete for CPU. Allow about two concurrent
  heavy checks. One global validation lock over many lanes queues work for
  over an hour. Concurrent browser runs under load cause perf timeouts that
  look like regressions.
- **Set effort and model per stage.** Strong model for lanes and fixes, cheaper
  model for review and summary, low effort for mechanical checks. Use the
  model names the host offers; examples here are not requirements.
- **Reuse or remove worktrees.** One worktree per lane, reused by its review,
  fix, and ship stages, or removed after ship. Watch the disk floor. Dozens of
  per-stage worktrees with their own `node_modules` fill a laptop disk.

## Deterministic evidence

Judge end states, not claims.

- Perf is **counts** (calls, triangles, programs, geometries, bundle bytes,
  texture memory), not frame time. Frame time under software rendering or a
  loaded machine is noise.
- Visual changes need before and after captures from the same camera, light,
  and resolution, saved under `evidence/` **before** any build step that cleans
  output. The reviewer rejects a visual commit that has no shots.
- Check the weakest deploy target. A desktop-only gate let a swarm ship a
  change that crashed on phones. Mobile memory, texture sizes, and shader count
  go in the budget gate whenever trunk deploys to users.

## Heartbeat

Schedule a session heartbeat (cron or loop, every 30-60 min) in the
orchestrator session, and launch workflows in the background so the session
stays free to run ticks. A tick stops an agent through the host's task-stop
tool. Keep the host awake when the host offers that. Each tick:

1. Read usage. At or over the ceiling: stop workflows, write the summary, end.
2. For each running agent, check progress age (last commit, last tool result).
   Past the stall limit: stop it, record `stalled` in the ledger, and re-scope
   or reassign. Never leave a stalled lane running "because it is still
   running". One hung tool call held a lane for eight hours and blocked the
   next round.
3. Verify shipped rows on the remote: the SHA is on trunk, the deploy job is
   green, and the live artifact matches when there is one. A worker's "pushed"
   is a claim until the remote confirms it.
4. An agent that died on an API or network error is retried **once** with a
   re-scoped brief. Its partial commits are unreviewed until they pass review.
5. Budget left and no lane running: start the next round from the ledger. Do
   not idle the budget, and do not gate a new round on the slowest lane.
6. Append one line to `journal.md`. Notify the user only when something
   shipped, broke, or needs them, through the host's push notification or
   file-send tool. Quiet ticks stay quiet.

Do not start new work past the wall-clock end time. Leave room to write the
summary.

## Holding risky work

When trunk breaks, a user reports a problem, or a change looks risky (global
lighting, shared engine code, data migrations), send a **HOLD** to the ship
agent and mark the row `held`. A held branch is kept, revalidated, and shipped
only after the cause is cleared. Fixing the reported break comes before any
other ship: revert the offending SHA through the ship gate (never force-push),
then fix forward on a lane. Cross-cutting work (themes, global styles, shared
engine code) runs as its own lane after the lanes it touches, or is held for
the user when trunk auto-deploys.

## Summary

The run ends with one page (template:
[references/summary.md](references/summary.md)). Publish it as an artifact
when the host offers that:

- headline numbers: commits on trunk, lanes shipped, deploys green, rows held;
- a lane table: status, SHAs, the user-visible change in one line;
- before/after pairs for visual work;
- risks, tagged (`perf`, `evidence`, `qa`, `flaky`, `disk`, `mobile`), each
  with what was or was not measured;
- requests for the user or owners (decisions, access, assets);
- cleanup state: worktrees left, disk free, held branches.

Report what the remote shows, not what workers said.

## Guardrails

- Never force-push. Never bypass the ship gate to "unblock" a lane.
- Workers never delete evidence or other lanes' branches.
- Destructive or outward-facing steps (deploy flags, public posts, deleting
  data) stay with the user unless approved before launch.
- A user message mid-run about something else is a new mission: add it to the
  ledger, then answer. Do not let it silently replace the plan.

## Output style

Apply the [shared output style](../vs-internal-shared/references/output-style.md)
to every user-facing message.

## Workflow

Direct: emit **Next** only. Composed: return to caller.

**Prev:** standalone request for a swarm or overnight run
**Next:** done
**Relevant:** none
