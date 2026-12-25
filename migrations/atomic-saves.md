# Checked world saves (0006)

Live since 25 December 2026. The game uses it when it is built with
`VITE_ATOMIC_SAVES=true`, which `.env` sets. A database without the functions
answers 404 and the game saves the older way.

Before this, two devices could upload chunk pages between each other's requests.
The protocol stages each device's diff privately, then publishes the metadata and
all staged chunks in one PostgreSQL transaction:

1. `POST /rpc/begin_world_save`: a random save UUID, world UUID, last agreed
   revision, changed-chunk count, and the complete world metadata.
2. `POST /rpc/stage_world_save`: that save UUID and at most 100 changed chunks.
   Pages can be retried; coordinates upsert only within the private session.
3. `POST /rpc/commit_world_save`: locks the world UUID (including a not-yet-created
   world), locks/checks its row, rejects a stale revision or deleted world, then
   copies the chunks and metadata together. Constraint failures roll everything
   back. An idempotency receipt answers retries of the same commit.

Unchanged published chunks remain in place, preserving incremental saves. A
reader checks the revision again after its final page and retries the entire
download if a commit crossed it. Repeated concurrent changes produce a readable
conflict instead of accepting an inconsistent world. Atomic deletes use a
matching owner/revision check and invalidate unfinished sessions.

PostgreSQL supplies transaction visibility and row locks; the absent-row case
also takes an advisory transaction lock. The final upsert repeats ownership and
revision conditions as a second guard. See the [PostgreSQL locking
documentation](https://www.postgresql.org/docs/current/explicit-locking.html).

## Access and resource limits

Staging/budget tables have RLS enabled and no client grants or policies. Only
the four public RPC functions are executable by `authenticated`; internal
helpers are revoked. Every definer function uses a fixed `pg_catalog` search
path and explicitly checks the JWT identity against `public.players`.
The expected Data API role is `authenticated`, consistent with [Neon's RLS
documentation](https://neon.com/blog/higher-level-crud-abstraction-for-postgres-rls).
The real deployment's role and privileges still must be checked.

Restrictive RLS policies block **all direct authenticated writes to worlds and
world_chunks**, including old clients. Leaving those writes open would allow
the atomic protocol to be bypassed. Existing table reads remain unchanged.

SQL enforces a token bucket per JWT identity: 40-request burst, four successful
write requests per second thereafter, shared across RPCs and statement triggers
on players, progression, templates and save_failures. The identity key survives
deleting/recreating a player row. Rejected transactions do not consume a token
because PostgreSQL rolls their changes back; this is a successful-write quota,
not HTTP request/CPU denial-of-service protection. The client queue additionally
paces its own writes; server enforcement is independent of that queue.

Each player can hold four unfinished sessions (a fifth replaces the oldest), 64 MiB of staged chunks across
them, at most 16,384 changed chunks per session, and 8 MiB metadata per session.
Each chunk is at most 1 MiB and must decode to the declared chunk height with
valid bounded RLE values. A page is at most 4 MiB: a larger one is answered with
413 and the game sends it again in halves. Existing published-table
constraints still apply at commit, including the live migration 0005 limits.

Sessions expire after 30 minutes. Beginning a save clears up to 50 expired
sessions and 50 write limits unused for 7 days, whoever they belong to, and keeps
at most 256 receipts of the player's own. No scheduled job is needed. A receipt
holds no world data.

## What was checked on 25 December 2026

- `tools/test-atomic-sql.mjs` runs the migration in an in-memory PostgreSQL.
- On a Neon copy of production, as the `authenticated` role: all 1,125 stored
  chunks pass the format check. A world of 441 chunks was saved whole in 1.6 s and
  read back byte for byte. An old copy, a direct write and a bad name were
  refused. `delete_my_account_data` still works.
- Not checked: a save through the Data API with a real sign-in, and two real
  connections at the same moment. `save_failures` shows a failed save.

## Undo

Turning the flag off is not enough, because direct writes stay blocked. As a new
numbered migration: drop the six policies `worlds_atomic_*` and `chunks_atomic_*`,
then drop `begin_world_save`. The game then saves the older way by itself, and
two devices can overwrite each other again.
