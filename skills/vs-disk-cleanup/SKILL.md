---
name: vs-disk-cleanup
description: "Audit and free disk space left behind by coding agents: stale git worktrees (t3code, Codex, Claude Code), old vs session artifacts under ~/.vs, and home-folder dev leftovers. Reconcile hidden macOS storage, APFS, snapshots, swap, or a suspected Spotlight index. Use for /vs-disk-cleanup, cleanup/prune/remove worktrees, clean ~/.vs, old vs reports or videos, disk full, no space left, free up space, or a disk cleanup plan."
---

# Disk Cleanup

Agent worktrees and session artifacts pile up fast (tens of GB). Delete only what is recoverable; everything else is the user's call.

When running bundled scripts, first resolve this skill directory and use it as
`$VS_DISK_CLEANUP_DIR`. In this repository the source path is
`skills/vs-disk-cleanup`; in an installed agent runtime, use the installed
skill directory exposed by that runtime.

Report in the shape defined by
[`../vs-internal-shared/references/output-style.md`](../vs-internal-shared/references/output-style.md).

## Start and resume

- First run `df -k /System/Volumes/Data` and record the free-space baseline for this run. On resume, check it again: another task may have freed space. Never attribute that change to this cleanup.
- Before the first inventory, read `~/.vs/cleanups/patterns.md` and the newest dated file beside it, if they exist. See [Cleanup history](#cleanup-history-vscleanups).
- An audit or cleanup plan authorizes measurement only. Stop after reporting candidates and their project impact, even if a classifier marks them `SAFE` or `STALE`.
- Keep inventories, selected-path manifests and command logs in one scratchpad. Record each background handle and final exit status. A missing handle is not completion: inspect its log, recheck the disk and refresh the affected inventory before removing anything.
- Wait for an inventory to exit successfully before consuming its TSV or JSON. A growing TSV is partial. Never run deletion while a storage scan is still measuring; it would make candidate sizes and growth comparisons stale.
- The reconciliation walk in step 0 can finish with access errors. Use its final root row only as partial accounting evidence, never as a removal manifest.
- For long commands, return control with the process still running, then wait for output using its handle. Avoid rapid polling; use the host's event wait or bounded waits of 30–60 seconds. Give a brief update at least every minute, without inventing a percentage or ETA. A permission error is not an empty result.
- Finish only after each cleanup command exits, check the removal log for skips or failures, and verify selected paths and fresh disk capacity. Keep estimated candidate sizes, measured free-space change and bytes moved to Trash separate. If space is sufficient, stop and leave further candidates as optional review items.

## Cleanup history (`~/.vs/cleanups/`)

Space tends to pile up in the same places, often ones the bundled scans skip. Each run leaves hints so the next one starts there.

| File | Holds |
|---|---|
| `patterns.md` | one section per place that fills up: path pattern, what grows and why, how to measure it, what to keep, and a dated line per run with size, outcome and what was left |
| `<YYYY-MM-DD>.md` | one run: free space before and after, what was removed, what the user chose to keep, what was offered but left undecided |

- **Start:** measure each `patterns.md` place that fits the request, alongside the normal steps. Report the ones that grew back first, compared with what the last run left. If neither file exists, say so in one line and continue; this run starts them.
- **A hint is a lead, never consent.** Paths, sizes and "safe" notes may be out of date. Re-measure and re-check use, and ask again even if the user approved the same place last time. Respect a recorded "keep" until the user changes it. The bundled scripts may not cover these places: once approved, move the exact paths to Trash with `trash`.
- **End:** before the report, also after an audit that removed nothing, write the dated file (append to it if today's exists) and merge what you learned into `patterns.md`. Update the matching section instead of adding a second one, and generalize dates and ids in paths (`~/tool/<date>/renders`). Add a new place only if it held 1 GB or more and could fill up again; with none, skip `patterns.md`. Delete a section whose place was gone or under 100 MB in two runs in a row, unless it records a "keep". When the user decides or a removal finishes after the report, update both files.
- Record measured numbers and say which are estimates. Size history of scanned items already lives in `~/disk-report/sizes.csv`; don't copy it.
- These files name private paths and projects. Never copy them into a repo, PR or issue.

## Entry points

| User names | Start at |
|---|---|
| hidden usage, reconciliation, System Data, APFS, snapshots, Spotlight | step 0 |
| worktrees | step 1 |
| `~/.vs`, vs reports, videos, artifacts | step 3 |
| home folder, dev leftovers report | step 6 |
| disk full, no space left, disk space in general | step 1, then 3; if space is still tight, run step 6's read-only scan and present its review rows |
| plain "cleanup" | step 1, then 3; if space is still tight, offer 4 and run step 6's read-only scan |

## 0. Reconcile macOS storage (read-only)

Use the [macOS reconciliation procedure](references/macos-reconciliation.md) for the APFS and file totals, diagnostics for protected usage, and project-safe candidate selection. If free space is critical, run the targeted inventory alongside the full-volume walk so a verified cleanup plan can be reported while accounting finishes. Wait for overlapping measurements to finish before any approved removal.

## 1. Inventory worktrees (read-only)

```bash
bash "$VS_DISK_CLEANUP_DIR/scripts/inventory.sh" > "<scratchpad>/wt.tsv"; df -h /System/Volumes/Data
```

- Options: `DAYS=7` (idle threshold) and `WT_ROOTS="dir1 dir2"` (override the scanned roots). The script prints TSV columns: `status path branch last_activity reason`.
- Use `/System/Volumes/Data`, not `/`, for disk numbers on macOS. On APFS, `/` is the sealed system volume and its free-space figure is misleading.
- It is slow because of `lsof` and many repos. Run it with a long timeout (300s+) or in the background, and **don't add `du`** to the same command, since `du` over 70G times out.

| Status | Rule | Action |
|---|---|---|
| `SAFE` | no tracked changes, 0 commits missing from remotes, idle >= DAYS, no process cwd inside, untracked files are only junk (`node_modules`, `build/`, `.playwright-mcp/`, logs...), no gitignored secrets (`.env*`, keys) | remove |
| `BUSY` | some process has its cwd inside | never touch |
| `RECENT` | last commit, or the newest changed or untracked non-junk file, within DAYS. The worktree root's own mtime doesn't count: any tool writing at the root bumps it | never touch |
| `DECIDE` | uncommitted changes, unpushed commits, real untracked files (ADRs, prototypes, docs, an uncommitted `.vs/verify-map/`), or gitignored secrets | ask the user |

## 2. Remove the SAFE worktrees

If there are 0 SAFE rows, skip this step.

The user asking to "cleanup" counts as consent for `SAFE` rows only. Before removing anything, state the list you are about to remove.

```bash
awk -F'\t' '$1=="SAFE"{print $2}' "<scratchpad>/wt.tsv" | bash "$VS_DISK_CLEANUP_DIR/scripts/remove.sh"
```

`remove.sh` re-runs the full classification from `checks.sh` on each path and skips anything that is no longer SAFE, then runs `git worktree remove --force`. It then deletes the local branch, which stays recoverable from the remote, runs `git worktree prune` on each main repo, and prints the MB freed. Use it rather than hand-written `rm`, because removing the directory alone leaves the branch and the git metadata behind.

## 3. vs session artifacts (`~/.vs`)

vs skills write reports, videos, prototypes and evidence to `~/.vs/<project>/<kind>/`. Most are one-session renderings; a few kinds are durable records later runs read back.

```bash
bash "$VS_DISK_CLEANUP_DIR/scripts/vs-artifacts.sh" > "<scratchpad>/vs.tsv"; du -sh ~/.vs
```

- Options: `DAYS=30` (idle threshold, by newest file mtime) and `VS_HOME` (default `~/.vs`). TSV columns: `status kb last_used path reason`.
- Render kinds are listed per entry, so one recent report doesn't shield stale ones beside it. All other kinds are listed as one row per kind dir.

| Status | Rule | Action |
|---|---|---|
| `STALE` | entry in a render kind (`videos`, `vs-show-me`, `build-it`, `ship-it`, `qa-reports`, `prototypes`, `explanations`, `eli5`, `reviews`, `verification`, `pushback`, `steals`, `thread-analysis`, `briefs`, `vs-octocode`, `pr-<N>`), idle >= DAYS | move to Trash |
| `RECENT` | render-kind entry used within DAYS | never touch |
| `KEEP` | durable kind (`specs`, `rfcs`, `issues`, `context`, `improve`), a regression `baseline.json`/`baseline.png`, or this skill's own `~/.vs/cleanups/` | never offered |
| `REVIEW` | `sessions/` handoffs, `perf/` baselines, unknown kinds, loose files | ask the user |

The user asking to clean `~/.vs` (or a plain "cleanup") counts as consent for `STALE` rows only. State the count and total MB by kind, largest first, then run:

```bash
awk -F'\t' '$1=="STALE"{print $4}' "<scratchpad>/vs.tsv" | bash "$VS_DISK_CLEANUP_DIR/scripts/vs-artifacts.sh" --remove
```

- `--remove` re-classifies each path, refuses anything outside `~/.vs/<project>/` or not `STALE` right now, and refuses a whole render-kind dir (it would sweep baselines). It moves entries to Trash (`trash`, else `~/.Trash`), then deletes the kind and project dirs left empty.
- Report that space remains allocated until the moved items are permanently deleted, and never empty Trash yourself.
- Never delete `KEEP` rows. A spec or RFC is a decision record; losing it is not recoverable by re-running a skill.

## 4. Slim DECIDE worktrees (when disk is still tight)

`node_modules`, `.cache` and native build dirs make up most of a worktree's size. Deleting them keeps every commit, change and untracked file, so it needs no per-worktree approval. But they just rebuild, so **propose it rather than doing it by default**. Offer only worktrees idle for 14 days or more (`DAYS=14` inventory), state the dry-run size, and run it on a yes:

```bash
awk -F'\t' '$1=="DECIDE"{print $2}' "<scratchpad>/wt.tsv" | bash "$VS_DISK_CLEANUP_DIR/scripts/slim.sh"
```

- Add `--dry-run` to list the sizes without deleting anything.
- The script requires `git check-ignore` to recognize the directory and skips tracked fixtures and BUSY worktrees. Never run it on RECENT or BUSY rows, because they may be in use.
- Deleting millions of files takes more than 10 minutes. Always run it in the background, then wait for the final `deleted N dirs; freed:` line.
- Expect to free about half of what `--dry-run`/`du` reports. pnpm hard-links files from its store, so `du` counts space that deleting doesn't free.
- `SKIP not-ignored .../node_modules` lines are expected. Some repos commit `node_modules` as test fixtures.
- Tell the user they need `pnpm install` (or the repo's package manager) before working in a slimmed worktree again.

## 5. Report

- Report the measured free-space change and capacity before and after this run, plus bytes moved to Trash from `~/.vs`. Values from `df -k` divided by 1024 are MiB, not decimal MB; concurrent activity can affect the measured change.
- Show a table of `DECIDE` worktrees grouped by reason (uncommitted N / unpushed N / untracked files / secrets), sorted by size, largest first. Measure them with `du -sk` on the DECIDE paths only.
- Call out `unpushed=N (upstream gone, likely merged)` rows separately. These branches were usually squash-merged, so they are the easiest ones to approve. The unpushed count uses local remote refs (no `git fetch`), so it can be stale.
- List `REVIEW` rows from `~/.vs` with size and last used.
- Offer options for `DECIDE` rows; don't act on them yet:
  - Save first, then remove: `... | bash "$VS_DISK_CLEANUP_DIR/scripts/remove.sh" --backup <dir>`. For each DECIDE row it writes `<dir>/<parent>-<name>.patch` (`git diff HEAD --binary`) and `.files.tgz` (untracked files plus ignored secrets, no `node_modules`). It then removes the worktree and keeps the local branch, so unpushed commits stay in the main repo. Without `--backup`, DECIDE rows are skipped.
  - Push the unpushed branch, then remove.
  - Remove anyway: needs explicit user approval per group.
- If space is still tight, go to step 6 instead of ad-hoc `du`. Places named in `patterns.md` or by the user are the exception: measure those directly.
- Save the run to `~/.vs/cleanups/` (see Cleanup history) and name the files you wrote.

## 6. Dev-leftovers report (beyond worktrees)

Read-only scan of the home folder: sizes only (`du`, `stat` mtimes), never file contents. It skips iCloud, Photos, external drives and TCC-protected folders (Desktop/Documents/Downloads, Mail, Messages, Safari, app Containers, Trash), so it raises no permission prompts.

```bash
node "$VS_DISK_CLEANUP_DIR/scripts/disk-report/scan.mts" > "<scratchpad>/scan.log" 2> "<scratchpad>/scan-progress.log"
```

- It reads `~/disk-report/sizes.csv` first, then appends this scan's rows. It flags items that grew by at least 100 MB and 5% since the previous scan. Lead the report with those, excluded ones included: they explain where space goes even though they are never offered.
- Run in the background. The scanner writes discovery and measurement progress to stderr, before each blocking probe; stdout contains the final summary. Inspect new progress or a bounded tail of the log, not the full log on every poll. Wait for exit 0 before using the report.
- Reuse: if `~/disk-report/latest.json` has a `scannedAt` less than 1 hour old and nothing was deleted since, reuse it instead of rescanning. After cleanup, label retained inventory sizes as pre-cleanup; refresh the affected inventory before proposing another removal. Do not restart the full home scan just to report a fresh `df` reading.
- Read `latest.json` with a small projection: `scannedAt`, item `id`, `label`, `group`, `kb`, growth and last-used fields. Filter and sort before printing; do not dump the full JSON or every generated command. Put exact paths in a manifest for the selected items and link it when the list is long.
- It writes `~/disk-report/index.html`: a treemap plus tables with path, size, last used and what happens if deleted. Ticking items there generates `cleanup.sh`. It also writes `~/disk-report/latest.json`, which `cleanup.mts` reads.
- Grouping rules:
  - **Excluded, never offered:** whole package-manager caches (npm, Yarn, pnpm, uv, pip, Gradle, CocoaPods, Cargo, Go, Bun, Homebrew, node-gyp, Electron). They refill on the next install. Also any *safe* item touched in the last 14 days (`ACTIVE_DAYS`), meaning it is in use and would just rebuild. Both stay in the CSV for growth tracking.
  - **Prune items, offered even while active:** the stale parts of those caches. `pnpm store prune` and `uv cache prune` (drop only unreferenced entries, often a fraction of the size shown), npx envs unused 30+ days, Yarn Berry zips unused 60+ days, Gradle versions (cache plus wrapper) no build ran for 30+ days, the newest kept. Also Codex update leftovers older than a day: `.codex/.tmp/marketplaces/.staging/*`, `marketplace-backup-*` and `.cache/codex-runtimes/codex-runtime-install-*`. Codex never deletes these, and they reach tens of GB.
  - **Let me review first:** sessions, models and Docker always go here, along with worktrees, `~/.vs` artifacts, simulators/AVDs, runtimes and unknown tools' caches. This group needs explicit per-item approval.
    - Hash-keyed build caches: any `~/.cache/<tool>[/<sub>]` holding 3+ dirs named by a content hash or fingerprint (32+ hex, or 12+ hex plus a suffix). Nothing reads an old hash again, so they grow one build per change. The row keeps the 2 newest by mtime and trashes the rest. If the cache comes from a repo script, suggest that the script prune on write.
    - Simulator runtimes: each iOS runtime is a 7-9 GB disk image Xcode never removes. A runtime is offered when a newer one of the same major exists or it is unused 60+ days; `xcrun simctl runtime delete` is asynchronous, so measure free space after its state leaves `Deleting`. Device data (`core-simulator`) is a separate, usually smaller row.
    - Colima: on each running profile, the clean command prunes stopped containers and unused images (`docker image prune -a`), then runs `fstrim` in the VM. The VM disk is a sparse file, so a prune without `fstrim` frees nothing on the Mac. Volumes are kept, and stopped profiles only get a `colima delete <profile>` suggestion. Before asking, list each profile's images with `docker --context colima[-<profile>] images`. Images that were built locally can't be pulled again.
  - **Safe to remove:** stale, regenerable items (old project `node_modules`/build dirs, Xcode DerivedData, iOS DeviceSupport).
- To remove, first show the exact batch, measured sizes, effect on active projects, and whether the operation moves files to Trash or permanently reclaims space. If several batches are on offer, a reply must identify which batch to act on. Once the user approves, generate the script with `--yes` (the y/N prompt would abort in a background run) and run it. Each item uses its tool's own clean command; the `~/.vs` item runs step 3's `vs-artifacts.sh` pipeline, never a whole-dir delete:
  ```bash
  node "$VS_DISK_CLEANUP_DIR/scripts/disk-report/cleanup.mts" --ids a,b --yes > "<scratchpad>/cleanup.sh"
  bash "<scratchpad>/cleanup.sh"   # long: run in the background
  ```
  - `rm_regen` (safe items) deletes permanently. Inside a git repo it requires an ignored path and zero tracked descendants.
  - `rm_safe` (review items) moves to Trash. Report the move as recoverable and measure actual free space separately. For an explicitly approved permanent removal of a staged batch, verify the exact item and use selective deletion. Honor any action-time confirmation required by the tool. Never empty the entire Trash.
  - The script prints the MB freed. As with slim, expect less than `du` reports because of pnpm hard links.
- Not dev, so not in the report: `~/Library/Application Support/com.apple.wallpaper` (Aerial wallpapers, tens of GB). Mention it if space is critical.

## Gotchas

- `git worktree remove` must run from the main repo. The script resolves it via `git rev-parse --git-common-dir`.
- `--force` also deletes gitignored files. That is why the inventory checks `git status --ignored` for `.env*` and key files. It marks a worktree DECIDE only when such a file is missing from the main checkout or differs from it; byte-identical setup copies don't count.
- An untracked `.vs/` inside a worktree is not junk: `.vs/verify-map/` is committed source-of-truth, so an uncommitted one is real work.
- `BUSY` often means an idle shell or agent left running. Point that out, but never kill processes.
- Detached-HEAD worktrees with 0 unpushed commits count as SAFE because their commit is already on a remote.
- Paths under `~/.codex/worktrees/<id>/` are left empty after removal. `remove.sh` deletes the empty parent dir.

## Workflow

Direct: emit **Next** only. Composed: return to caller.

**Prev:** disk full | after a run of agent sessions
**Next:** done
**Relevant:** none
