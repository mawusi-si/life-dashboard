# Rules the app follows

Taken from how the original behaves. Each line is a tested function in `public/js/rules/`.

## Goals over time
- `stepGoal`, `water`, `sleep`, `pages` and `fastGoal` count from the day they are set. Changing one never rewrites earlier days.
- If today's old goal is already met and the new one is higher and not met, the new goal starts tomorrow.

## Day facts
- Steps: the larger of typed and phone steps. Typed values win over an Apple Health import for sleep, weight and flow.
- Water: one glass is 0.5 litres. A day is "watered" when glasses reach the goal.
- Walked: ticked, or the step goal was reached.
- Lights out = wake time minus hours of sleep.

## XP
| Per day | XP | One-off | XP |
|---|---|---|---|
| Quiet time, step goal, tennis | 20 each | Top 3 task done | 10 |
| Walk, page goal | 15 each | Other task done | 5 |
| Wake, listen, water, sleep goal, lights out, photo, journal | 10 each | Full fast | 20 |
| Pray, mood, affirmation, weight, each own habit, each chore | 5 each | Bake | 25 |
| | | Book finished | 50 |
| | | Goal reached | 100 |

Level n starts at `100 * n * (n - 1)` XP. Levels above 12 keep the last name.

## Streaks
- Counted back from today, or from yesterday when today is not done yet.
- Reading: after this month's book is finished, days without reading neither break nor lengthen the streak.
- Badges at 7, 21 and 66 days.

## Glow score
Average of Top 3 done (skipped when there are none), habits done, water, sleep and mood logged. Out of 100. A 90-day challenge day counts from 70.

## Cycle
- A new period needs at least 15 days since the last one started.
- Length: the average of the last 6 gaps between 18 and 45 days, once there are 2. Otherwise the typed length.
- Ovulation day = length minus 14. Phases: period, follicular, ovulation (one day either side), luteal.
- Late = past the expected day with nothing logged. Future days are marked as estimates.
- Always shown with: estimates, not birth control.

## Fasting
- Around a period (3 days before until it ends, or up to 7 days late) a goal above 14 hours becomes 14, unless turned off.
- The eating window then opens earlier and closes at the usual time.
- A fast is full within 0.02 hours of its goal. More than 4 hours past the goal, the app asks if it was forgotten and says to eat.
- Fasts under 15 minutes are cancelled, not saved.
- Finished fasts earn XP only up to the chosen goal. Longer never earns more.

## Money
- A bill counts from its `from` month to its `to` month. A paid month keeps the amount paid, even if the bill changes later.
- Left = income + extra income - spending - unpaid bills - money put in jars.
- Shares: cost includes fees. The newest typed price is used.

## Calendar
- Yearly events on 29 February show on the 28th in other years. Monthly events and bills on the 31st use the last day of short months.
- The big clean repeats every 14 days.

## Meals
- A 14-day plan with three slots: open the fast, in between, last meal. Each meal can be swapped for that day only.
- The shopping list adds up Monday to Sunday from the plan, swaps included, plus anything typed in.

## Bible plan
- Our own plan: 365 days, three readings side by side (Old Testament, New Testament, Psalms and Proverbs), every chapter once. 29 February is a day to rest or catch up.
- Missed days count from the first day typed in the app, or from the last fresh start.

## Reading
- About 250 words a page. A page counts towards the day's goal only the first time it is read.

## Imports
- Files are read on the device. Books become plain text, and nothing inside them can run.
- Apple Health: the last 400 days. Steps use the larger of phone and watch, never the sum. Sleep after 6 pm belongs to the next morning.
- Calendar files: two months back to 400 days ahead. A repeat rule that cannot be followed exactly is reported and only its first date is kept.
