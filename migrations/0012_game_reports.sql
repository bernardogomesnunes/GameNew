-- LAUNCH-6. Approved by the owner and applied on 25 December 2026.
--
-- Counts of what goes wrong and how fast the game runs, so a fault reaches us
-- before a player writes. Counts only: a row is "on this day, this happened n
-- times". No account, no device id, no address and no time of day is kept, so
-- a row cannot be led back to anyone.
--
-- Additive: one new table and one new function. The game sends reports to
-- /api/report (api/report.js), which calls add_game_reports() with Neon
-- Auth's anonymous token. Without this function that call answers 404 and
-- the report is dropped.
--
-- kind  label
-- age    'Age 1' (a new world) to 'Age 12' (reached)
-- load   'phone 5 to 10 s'        from opening the page to the title screen
-- speed  'phone 45 to 59 fps'     after three minutes of play
-- crash  the message and the code line, when the game stops
-- error  the same, when the game carries on

create table public.game_reports (
  day date not null default current_date,
  kind text not null constraint game_reports_kind check (kind in ('age', 'load', 'speed', 'crash', 'error')),
  label text not null constraint game_reports_label check (char_length(label) between 1 and 300),
  n integer not null default 1,
  primary key (day, kind, label)
);

-- New tables are opened to signed-in players by a default privilege of this
-- database. Nobody reads or writes this one directly.
alter table public.game_reports enable row level security;
revoke all on public.game_reports from public, anonymous, authenticated;

-- Adds one to each report in p_items, a list such as
--   [{"kind": "age", "label": "Age 2"}]
-- Anyone can call this, so it is bounded: 20 reports a call, 200 different
-- labels of a kind a day (a full day only adds to those already there), 180
-- days kept. Anything malformed is skipped.
create or replace function public.add_game_reports(p_items jsonb)
  returns integer
  language plpgsql
  security definer
  set search_path = public
  as $$
declare
  item jsonb;
  k text;
  l text;
  done integer := 0;
begin
  if jsonb_typeof(p_items) is distinct from 'array' then return 0; end if;
  delete from public.game_reports where day < current_date - 180;
  for item in select value from jsonb_array_elements(p_items) limit 20 loop
    k := item->>'kind';
    l := btrim(left(item->>'label', 300));
    continue when k is null or l is null or l = '' or k not in ('age', 'load', 'speed', 'crash', 'error');
    update public.game_reports set n = n + 1 where day = current_date and kind = k and label = l;
    if not found then
      continue when (select count(*) from public.game_reports where day = current_date and kind = k) >= 200;
      insert into public.game_reports (kind, label) values (k, l)
        on conflict (day, kind, label) do update set n = game_reports.n + 1;
    end if;
    done := done + 1;
  end loop;
  return done;
end;
$$;

revoke all on function public.add_game_reports(jsonb) from public, authenticated;
grant execute on function public.add_game_reports(jsonb) to anonymous;
