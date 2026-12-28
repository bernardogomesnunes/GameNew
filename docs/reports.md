# Crash and speed counts (LAUNCH-6)

The deployed game counts five things: worlds started and Ages reached, load time, frame rate after three minutes of play, crashes, and errors.
Each count is a day, a kind, a label and a number. No account, address or device id is kept, and a day is deleted after 180 days.

The path is `src/net/reports.js`, then `api/report.js`, then `add_game_reports()` from migration 0012.
Migration 0012 is live since 25 December 2026.

Settings, Graphics has the switch "Send anonymous crash and speed counts".

The last 7 days, most frequent first:

```sql
select kind, label, sum(n) as times, max(day) as last_day
from game_reports where day > current_date - 7
group by kind, label order by kind, times desc;
```

## Report a problem

Settings has "Report a problem". The card says what goes with the player's words: the Age, the kind of device and the version of the game.
The path is `src/net/problem.js`, then `api/report.js`, then `add_problem_report()` from migration 0013.
**Migration 0013 is not applied.** It waits for the owner's yes. Until then the card says that the report did not arrive and keeps the words.

Reading them, newest first:

```sql
select day, age, device, version, words from problem_reports order by id desc limit 100;
```
