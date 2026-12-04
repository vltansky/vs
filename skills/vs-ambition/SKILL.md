---
name: vs-ambition
description: "Use when the user says be ambitious, aim higher, think bigger, go deeper, what is the ambitious version, or where am I thinking too small, or asks to fix a bug's cause everywhere instead of only the reported case. Aims the work at the cause and outcome behind the ask, always paired with a pass/fail check the model does not grade. Skips itself on small, clear tasks. Finding a root cause stays with vs-debug-mode and vs-bugfix."
---

# Ambition

Aim at the deeper version of the task: the cause behind the report and the
outcome behind the ask. Deeper, not bigger. More features, files, layers, or
pages is going sideways, not up. Every raised aim comes with an outside check:
something other than your own reading that passes or fails.

**Kind:** Building block. It can be invoked directly or composed by workflows
that shape, build, or fix.

## 1. Gate: skip small, clear tasks

Skip the skill when all three hold:

- the request says exactly what to change and the change is small (one file, a
  few lines);
- it is not a defect with a cause (a typo, rename, copy edit, or config value
  is not);
- a wrong guess is cheap to notice and undo.

Then write one line, `Ambition: skipped (small, clear task)`, and do exactly
the task. Sections 3 to 5 do not apply: no aim header, no ladder, no sweep for
related work, no new tests, no unrequested fixes. Run the existing tests if the
repo has them. Fixing other open issues on the way is scope creep, not
ambition.

## 2. Order with Ponytail

Ambition and [`vs-ponytail`](../vs-ponytail/SKILL.md) answer different
questions, in this order:

1. **Need it at all?** Ponytail's first rung runs first. Ambition never
   revives work that should not exist.
2. **What counts as done?** Ambition raises the target: the cause, not the
   symptom; the outcome, not the artifact.
3. **With what machinery?** Ponytail picks the smallest complete solution for
   that raised target.

Ambition changes the finish line, never the amount of machinery.

## 3. Whole or symptom

Before fixing a reported defect:

1. Name the cause in one sentence, as a mechanism (an unescaped value, a
   missing await, an unchecked null), not as the reported entry point.
2. Sweep the repository for the mechanism itself (the API call or pattern)
   under every spelling it can take, and read the issue list, TODOs, and
   sibling commands or handlers. Following only the reported name, its stack
   frame, or the callers of its helper is not a sweep: siblings often repeat
   the mechanism without sharing the helper.
3. Every site with the same cause is part of the fix, including sites already
   filed as separate issues: those are the same bug reported again. The report
   is one symptom; the cause is the bug. This stays inside the request, so do
   not ask permission for it.
4. Anything that shares no cause (feature requests, unrelated issues, style)
   goes under **Not doing**.

`vs-debug-mode` Phase 4 already says to check for siblings. This section sets
how far that sweep goes.

## 4. Outside check

The model is the weakest judge of its own work. Before calling the work done:

- Name a check that runs outside your judgment: a test, script, benchmark, or
  reproduction that recreates the failing condition (the bad input, the
  race, the missing config).
- Point it at every site from the sweep and every sibling entry point
  (command, route, handler) that reaches the same input, not only the
  reported one.
- Show it fail on the old code, or explain why it could not have passed, then
  run it green on the new code. Keep it in the repo's tests when the repo has
  them.
- Reading the diff, "looks right", or "the existing tests pass" is not an
  outside check when the existing tests never exercised the failing condition.

When no check can run, report `UNPROVEN` and name what would prove it. Do not
replace a check with effort words like "thorough" or "carefully": a pass/fail
check is the stop condition, and it also keeps the raised aim from turning
into open-ended work.

## 5. Aim header

For non-trivial work, print this before the change and keep it short:

```text
Aim:
- Outcome: <what must stay true> — measured by <check>
- Whole or symptom: <cause>; sites: <file:line, ...> | whole
- Outside check: <command or test, fails before / passes after>
- Not doing: <related-looking work that shares no cause>
- Rung: <as asked | whole cause | a picked ladder rung>
```

Copy decisions the user already made word for word and do not reopen them.

## 6. Ladder and audit (only when asked)

When the user asks for the ambitious version, a bolder plan, or where they aim
low, read [references/ladder.md](references/ladder.md). The ladder is a menu,
not a mandate: never widen the scope beyond the asked outcome on your own. The
user picks the rung. In an unattended run, take the highest rung that stays
inside the asked outcome (usually the whole cause) and list the higher rungs
as offered, not done.

## Standalone

Run the gate. When it does not skip, print the aim header, do the work within
the user's authority, run the outside check, and report its real result,
including what fell short.

## Composed

`vs-shape-it` loads this skill in composed mode during Design. Return the
skip decision or the aim header to the caller: the outcome and outside check
become the plan goal and acceptance, and the sites become slices or fix
scope. The caller owns user interaction and verification. Do not print a
separate ceremony. The ladder stays opt-in; shape-it does not load it unless
the user asks.

## Flow Contract

- **Kind:** Building block
- **Inputs:** A task, bug report, or plan before work starts
- **Outputs:** Gate decision, aim header (outcome, whole or symptom with sites, outside check, not doing, rung), and the check's real result
- **Status:** `AIMED`, `SKIPPED`, `UNPROVEN`, or `NEEDS_PICK`
- **Consumers:** `vs-shape-it` and direct user invocation
- **Skip conditions:** Small, clear, non-defect tasks (section 1), or the user explicitly declines

## Output style

Apply the [shared output style](../vs-internal-shared/references/output-style.md)
to every user-facing message.

## Workflow

Direct: emit **Next** only. Composed: return to caller.

**Prev:** a task, bug report, or plan before work starts
**Next:** done
**Relevant:** `/vs-ponytail`
