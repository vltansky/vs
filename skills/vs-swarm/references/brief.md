# Shared brief template

Every worker reads the shared `BRIEF.md` plus its lane section. Workers do not
inherit the orchestrator's history, so anything they need goes here. Keep it
short: paths, not pasted logs.

```markdown
# Swarm brief: <goal>, <date>

Run directory: <abs path>   Baseline: <abs path>/baseline.md
Trunk: <branch>   Delivery: trunk | branch | PRs

## Rules for every lane
- Commit locally inside your owned paths. Never push. Only the ship stage pushes.
- Before each task: fetch trunk, re-check the ledger, claim the target.
  Skip a target already shipped or claimed.
- First milestone produces evidence before broad edits.
- Evidence goes to <run dir>/evidence/<lane>/, never to a build output folder.
- Perf = deterministic counts from <tool/command>. Frame time is not evidence.
- Known failing checks on trunk: see baseline.md. Do not chase them.
- Stop when: usage >= <n>%, disk < <n> GB, or <end time>.
- Return: tasks done, commits (SHA + one line each), evidence paths,
  budget before/after, open risks. A return without evidence counts as failed.

## Shared names and interfaces
<decided before fan-out: names, constants, data shapes, file layout>

## Lane: <name>
Objective: <one outcome>
Owned paths: <globs>
Read-only context: <paths>
Tasks (3-5, each one commit): ...
Done when: <observable check>
Budget gate: <counts that must not grow more than n%>
```

## Reviewer brief

Fresh context, read-only, detached HEAD on the lane branch. Check, in order:

1. Ownership: commits touch only owned paths.
2. Correctness bugs in the diff.
3. Evidence exists and matches the claim (open the before/after files).
4. Budget gate against `baseline.md`.

Return `approve`, `drop_commits[]`, or `fix_requests[]`. No style nits.
