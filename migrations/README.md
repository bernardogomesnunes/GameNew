# Database migrations

The live schema (Neon project `wispy-hat-39858552`, database `neondb`) used to
exist only in the database itself, changed by hand whenever something needed
it. Nothing in this repository recorded what those changes were, so the app
code and the database's actual rules could — and did — drift apart with
nothing to catch it. `worlds.size_x`/`worlds.size_z` being `NOT NULL` and
`worlds.mode` only allowing `'creative'` and `'campaign'` both went unnoticed
this way: nobody could see the constraint next to the code that violated it,
because only one of the two lived in git.

From here on, **every schema change is a new numbered file in this folder**,
applied deliberately — never a one-off `ALTER TABLE` typed straight at the
database. The number order is the history; each file says what it does and
why.

## Applying a migration

There is no runner script — the project is small enough that running the SQL
by hand (via the Neon SQL editor, `psql`, or the Neon MCP tools) and then
committing the file that describes what you ran is the whole process. What
matters is the ordering rule:

1. Write the migration file first, in this folder, numbered one higher than
   the last one.
2. Run it against the database.
3. Commit the file in the same change as any app code that depends on it.

A migration file is a historical record once it has run — never edit one
after it has been applied to the live database. If a change was wrong, write
a new migration that corrects it.

## Changing where existing data lives

`0003_worlds_duilt_worldgen_columns.sql` moved data (a Duilt world's bag,
an endless world's seed) out of the `economy` JSONB column into columns of
their own. The migration itself was safe — it only added columns. What
wasn't safe: the code that *reads* the new columns stopped falling back to
the old nested location, so a world saved before the migration — real,
already-played, sitting untouched in the database because nothing had
re-saved it yet — came back as if its bag had always been empty. Nothing
errored. It just quietly lost hours of somebody's play the first time that
row was opened, and by the time it was noticed, Neon's undo window had
already closed over it.

So: **a migration that changes where something is read from must ship
with a read-side fallback to the old location**, kept until nothing could
plausibly still be stored the old way — for this project, that means
every row, indefinitely, since there is no migration-runner sweep that
rewrites existing rows to the new shape. `NeonTransport.pullWorld()` is
the pattern to copy: try the new column, fall back to the JSONB key it
used to live under. A schema change is safe to ship the moment it stops
being possible for a real row to be read as emptier than it actually is.

## Files

`0001` to `0012` are all applied to the live database (25 December 2026).
`scripts/check-migrations.mjs` checks this.

- `0001_baseline.sql` — documents the schema as it already existed before
  this folder existed. **Do not run this against the live database** — it
  already has this schema; running it will fail on "already exists." It
  exists so the repo has one coherent starting point, and so a fresh
  database (a new environment, a local test database) can be built from
  scratch by running every file in order.
- `0002_worlds_allow_duilt_mode.sql` — already applied. Widens
  `worlds_mode_check` to allow `'duilt'`, the mode every Duilt-mode world
  actually saves under and the one value the original check constraint never
  allowed.
- `0003_worlds_duilt_worldgen_columns.sql` — already applied. Gives the
  Duilt game state and an endless world's seed their own columns instead of
  both being nested inside the `economy` JSONB column, which is how the
  `duilt` field went missing from the wire format in the first place — it
  was one more level of nesting for a mistake to hide in.
- `0004_save_failures.sql` — already applied. A small table that failed
  saves are best-effort logged to, so a broken save is visible by querying
  the database instead of only by a player noticing and reporting it.

- `0005_cloud_limits.sql` through `0007_world_sessions.sql`: see each file's header.
- `0008_world_chunks_player_id.sql` — TECH-14. Adds
  `world_chunks.player_id` (filled by a trigger from the owning world), an
  index, and a second select policy. Old builds keep working unchanged.
- `0009_delete_my_account_data.sql` — ACCT-5. One function,
  `delete_my_account_data(p_dry_run)`, that deletes the caller's worlds,
  chunks, progression, designs and player row. It takes no user id: it acts
  on `auth.user_id()` from the caller's own JWT.
- `0010_player_names.sql` — ACCT-11. Table `player_names`
  (keyed by auth user id, unique ignoring case) and functions
  `claim_player_name`, `my_player_name`, `player_name_available`. Writes go
  only through the claim function.
- `0006_atomic_world_saves.sql` — checked saves and a write limit, see [atomic-saves.md](atomic-saves.md).
- `0011_player_name_words.sql` — LAUNCH-19. A trigger that refuses names with a blocked word.
- `0012_game_reports.sql` — LAUNCH-6. Daily counts of crashes, load times and speed.

## Checking the live database

`scripts/check-migrations.mjs` lists the files here and says which the live
database is missing. It is read-only (SELECT probes from
`db/migration-probes.mjs`, sent as a read-only batch to Neon's SQL over HTTP
endpoint):

    MIGRATIONS_DATABASE_URL='postgresql://...' node scripts/check-migrations.mjs

Exit 0: all applied. 1: at least one missing. 2: could not check. `--list`
prints the files without connecting. Every new migration needs a probe in
`db/migration-probes.mjs`; a test fails otherwise.

## `db/schema.mjs`

Alongside the migrations, `db/schema.mjs` restates the specific constraints
the app's own code needs to honor (allowed `mode` values, which columns are
required). `tests/schema-contract.test.mjs` checks that file against this
folder's SQL text, so an app change that assumes a value this folder's
migrations don't actually allow fails a test — offline, before it ever
reaches a player — instead of failing in production the way the mode and
size bugs did.
