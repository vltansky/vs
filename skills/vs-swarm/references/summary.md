# Summary page

One page, readable in five minutes. Facts come from the ledger and the remote,
not from worker reports.

1. **Headline.** Commits on trunk, lanes shipped/total, deploys green/total,
   rows held, and usage spent.
2. **Lanes.** Table: lane | status | SHAs | the change a user sees, one line.
3. **Before / after.** Image pairs for visual work, downscaled (about 900 px
   JPEG), same camera.
4. **Held and dropped.** Each with the reason and the exact command or
   condition to resume.
5. **Risks.** Tagged `perf` / `evidence` / `qa` / `flaky` / `disk` /
   `mobile`. State what was not measured.
6. **Needs you.** Decisions, access, assets, owner requests.
7. **Cleanup.** Worktrees left, disk free, branches to delete or keep.

Update the same page in place when held work ships later. Do not publish a
second page.
