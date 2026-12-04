# Ladder and audit

Read this only when the user asks for the ambitious version of a task, a bolder
plan, or where their work aims low. The method follows Felix Rieseberg's
altitude, depth, and range: climb to the outcome, work like the field's best
with its instruments, borrow methods from other fields.

## Ladder

Restate the task as asked (rung 0) and list what is on hand: files, data,
tools, access. Then offer up to three rungs:

| Rung | Moves toward | Example for "fix this crash" |
|---|---|---|
| 1 · Stretch | Same deliverable, the whole cause | Every code path with the same cause fixed, each covered by the reproduction |
| 2 · Bold | The outcome the deliverable serves | A CI check that fails any new instance of the cause |
| 3 · Audacious | Replace the thing that keeps producing the problem | Replay last month's crash reports against each build, beside the release, and alert on a regression |

Every rung must pass four tests; rewrite a rung that fails one rather than
padding it:

1. **A bigger result, not more process.** Say what the finished thing is.
2. **Startable now.** An agent could begin within minutes with what is on hand.
3. **Grounded.** It names the data, tools, and access it relies on, and marks
   each one have or set up.
4. **Judged from outside.** It names a check other than the model, with a
   number whenever one fits (a latency, a size, a lead time, a pass count).

Recommend one rung and say why. Stop with status `NEEDS_PICK`; the user picks.
When the top rung needs access nobody has, recommend the highest reachable rung
and name the one-time setup that unlocks the next.

## Audit

Look back over the conversation or repository and report the three lowest-aimed
spots, ranked by payoff, each with the move that raises it:

| Signal | Usually means | Move |
|---|---|---|
| The same kind of fix requested again and again | Fixing instances, not the cause | Sweep for the mechanism; add a guard check |
| Working from summaries or screenshots when the raw source exists | Pre-digested input | Go to the raw data |
| The model's own "looks good" is the only check | Self-grading | Add an outside check |
| "Faster" or "better" with no number | Soft target | Set a number and measure it |
| A people-facing problem attacked from one field | Narrow range | Name the verb and a field that does it well |

Audit is read-only. It proposes; it does not start the work.

## Traps

- Bigger is not deeper: more features, slides, or pages go sideways.
- Vocabulary is not method: "act as an expert" changes words, not instruments.
- Ambition is not exaggeration: hard targets drive effort; results are reported
  exactly as the check found them.
- Effort words are not checks: "be thorough" causes over-work; a pass/fail
  check ends the work.

## Credits

Mechanisms adapted, not copied: the altitude, depth, and range axes from Felix
Rieseberg's essay "How to be more ambitious: a tutorial for humans with
models"; the three-rung ladder with an outside judge and the audit mode from
ambitionhq/ambition; the whole-or-symptom line and the small-task skip from
WenyuChiou/aim-higher.
