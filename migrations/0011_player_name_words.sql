-- LAUNCH-19. Not applied to production yet: it waits for the owner.
--
-- Refuses player names that hold a blocked word. The game already refuses
-- them (src/net/nameWords.js); this makes the database refuse them too, so a
-- request sent without the game cannot get round the list.
--
-- Additive: one new function and one trigger on player_names. Names already
-- chosen stay; the check runs when a name is claimed or changed. Undo:
--   drop trigger player_names_words on public.player_names;
--   drop function public.player_names_check_words();
--   drop function public.player_name_blocked(text);

create or replace function public.player_name_blocked(p_name text)
  returns boolean
  language plpgsql
  immutable
  set search_path = pg_catalog
  as $$
declare
  anywhere text[] := array['nigger', 'nigga', 'faggot', 'fuck', 'cunt', 'bitch', 'whore', 'pussy', 'porn', 'rapist', 'hitler', 'nazi', 'pedophile', 'kike', 'tranny', 'retard', 'asshole', 'shithead', 'bullshit', 'motherf', 'caralho', 'paneleiro', 'cabrao', 'viado', 'buceta'];
  whole text[] := array['ass', 'cock', 'dick', 'shit', 'cum', 'tits', 'slut', 'fag', 'rape', 'sex', 'spic', 'chink', 'coon', 'pedo', 'penis', 'vagina', 'anal', 'merda', 'foda', 'puta', 'cona', 'cu', 'admin', 'administrator', 'moderator', 'mod', 'staff', 'support', 'system', 'official', 'duilt'];
  words text[] := array_remove(regexp_split_to_array(translate(lower(coalesce(p_name, '')), '0134578', 'oieastb'), '[^a-z]+'), '');
  joined text := array_to_string(words, '');
  squeezed text := regexp_replace(joined, '(.)\1+', '\1', 'g');
  w text;
begin
  foreach w in array anywhere loop
    if position(w in joined) > 0 or position(w in squeezed) > 0 then return true; end if;
  end loop;
  if words && whole then return true; end if;
  return cardinality(words) > 1 and length(joined) = cardinality(words) and joined = any(whole);
end
$$;

create or replace function public.player_names_check_words()
  returns trigger
  language plpgsql
  set search_path = public
  as $$
begin
  if public.player_name_blocked(new.name) then
    raise exception 'blocked_name' using errcode = '22023';
  end if;
  return new;
end
$$;

create trigger player_names_words before insert or update of name on public.player_names
  for each row execute function public.player_names_check_words();

revoke all on function public.player_name_blocked(text) from public;
revoke all on function public.player_names_check_words() from public;
