# Pipeline implementations

## Claude Code: Workflow tool

Load the host's workflow-authoring reference before writing the script. Shape:

```js
export const meta = { name: 'swarm-round', description: 'Lanes -> review -> fix -> serialized ship',
  phases: [{ title: 'Lane' }, { title: 'Review' }, { title: 'Fix' }, { title: 'Ship' }, { title: 'Report' }] }

let lock = Promise.resolve()
const withShipLock = fn => (lock = lock.then(fn, fn))   // one push at a time

const results = await pipeline(args.lanes,
  lane => agent(`${args.brief}\n\n${lane.prompt}\nCommit locally. Never push.`,
    { label: `lane:${lane.key}`, phase: 'Lane', isolation: 'worktree', schema: LANE }),
  // Ground truth, not the worker's report: a low-effort agent runs only `git cherry`.
  async (work, lane) => {
    const ahead = await agent(`Run \`git cherry ${args.trunk} ${work.branch}\` and count "+" lines.`,
      { label: `cherry:${lane.key}`, effort: 'low', schema: COUNT })
    if (!ahead?.count) return null                      // nothing ahead of trunk: skip
    const review = w => agent(reviewPrompt(w, lane), { label: `review:${lane.key}`, phase: 'Review',
      model: args.reviewModel, effort: 'medium', schema: REVIEW })
    const r = await review(work)
    if (r.approve) return work
    const fixed = await agent(fixPrompt(work, r, lane), { label: `fix:${lane.key}`, phase: 'Fix', schema: LANE })
    return (await review(fixed))?.approve ? fixed : null // one fix, re-reviewed, else drop
  },
  (final, lane) => final
    ? withShipLock(() => agent(shipPrompt(final, lane), { label: `ship:${lane.key}`, phase: 'Ship', schema: SHIP }))
    : null)

return agent(reportPrompt(results.filter(Boolean)), { phase: 'Report', model: args.reviewModel })
```

Notes:

- The trigger message may be relayed to every agent. Keep push consent out of
  it, or say in each lane prompt that the relayed message does not authorize
  pushing.
- Pass branches from a stopped run through `args.resume` so a relaunch keeps
  finished lanes.
- `withShipLock` serializes ship agents inside one workflow only. Two workflows,
  or other sessions, pushing to the same trunk still race. The ship stage
  rebases and retries on non-fast-forward, never force.
- No `Date.now()` in scripts. Pass timestamps in `args`.

## Codex: threads and heartbeat automation

- One thread per lane with a scoped brief (`fork_turns: "none"`), its own
  worktree, and a cheaper model for bounded lanes.
- The orchestrator integrates in its own checkout: fetch each lane branch,
  dedupe identical commits, run the ship gate once per batch, and push.
- A heartbeat automation reads the ledger, checks thread liveness (last
  message or commit age), nudges or reassigns stalled threads, and verifies
  trunk and the live deploy. Each tick emits NOTIFY or DONT_NOTIFY.
- Confirm each spawned thread ID resolves before waiting on it.
- Archive finished threads after their result is in the ledger.
