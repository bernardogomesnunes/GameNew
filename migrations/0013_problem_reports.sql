-- NOT APPLIED. Waits for the owner's yes.
--
-- "Report a problem" in the menu: what a player wrote, with the Age, the kind
-- of device ("iPhone, Safari") and the version of the game. No account, device
-- id, address or time of day is kept, only the day.
--
-- Additive: one new table and one new function. The game sends a report to
-- /api/report (api/report.js), which calls add_problem_report() with Neon
-- Auth's anonymous token. Without this function that call answers 404 and the
-- player is told that the report did not arrive.

create table public.problem_reports (
  id bigint generated always as identity primary key,
  day date not null default current_date,
  words text not null constraint problem_reports_words check (char_length(words) between 5 and 500),
  age smallint not null constraint problem_reports_age check (age between 0 and 12),
  device text not null constraint problem_reports_device check (char_length(device) <= 40),
  version text not null constraint problem_reports_version check (char_length(version) <= 40)
);
create index problem_reports_day on public.problem_reports (day);

-- New tables are opened to signed-in players by a default privilege of this
-- database. Nobody reads or writes this one directly.
alter table public.problem_reports enable row level security;
revoke all on public.problem_reports from public, anonymous, authenticated;

-- Keeps one report. Anyone can call this, so it is bounded: 300 a day, 180
-- days kept, and the same words once a day. Returns whether it was kept (true
-- as well for words already there).
create or replace function public.add_problem_report(p_words text, p_age integer, p_device text, p_version text)
  returns boolean
  language plpgsql
  security definer
  set search_path = public
  as $$
declare
  w text := btrim(left(coalesce(p_words, ''), 500));
begin
  if char_length(w) < 5 then return false; end if;
  delete from public.problem_reports where day < current_date - 180;
  if exists (select 1 from public.problem_reports where day = current_date and words = w) then return true; end if;
  if (select count(*) from public.problem_reports where day = current_date) >= 300 then return false; end if;
  insert into public.problem_reports (words, age, device, version)
    values (w, least(greatest(coalesce(p_age, 0), 0), 12), left(coalesce(p_device, ''), 40), left(coalesce(p_version, ''), 40));
  return true;
end;
$$;

revoke all on function public.add_problem_report(text, integer, text, text) from public, authenticated;
grant execute on function public.add_problem_report(text, integer, text, text) to anonymous;
