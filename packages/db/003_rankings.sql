create table if not exists arena_players (
  id uuid primary key default gen_random_uuid(),
  player_key text not null unique,
  name text not null check (name ~ '^[a-zA-Z0-9_]{3,14}$'),
  avatar int not null check (avatar between 0 and 15),
  wins int not null default 0,
  losses int not null default 0,
  draws int not null default 0,
  rating int not null default 1000
);

create unique index if not exists arena_names on arena_players(lower(name));

create index if not exists arena_ladder on arena_players(rating desc, lower(name))
  where wins+losses+draws>0;

-- A profile ID is public. Only the server knows the key used to edit it.
create or replace function arena_identity(k text) returns uuid
language plpgsql set search_path=public,pg_temp as $$
declare pid uuid;
begin
  loop
    select id into pid from arena_players where player_key=k;
    if found then return pid; end if;
    insert into arena_players(player_key,name,avatar)
      values (k, 'Ace_' || upper(left(gen_random_uuid()::text,8)), floor(random()*16)::int)
      on conflict do nothing returning id into pid;
    if found then return pid; end if;
  end loop;
end $$;

create or replace function arena_public(pid uuid) returns jsonb
language sql stable set search_path=public,pg_temp as $$
  select jsonb_build_object(
    'id',p.id,'name',p.name,'avatar',p.avatar,'wins',p.wins,'losses',p.losses,
    'draws',p.draws,'rating',p.rating,
    'rank',case when p.wins+p.losses+p.draws>0 then
      (select count(*)+1 from arena_players higher
       where higher.wins+higher.losses+higher.draws>0 and higher.rating>p.rating)
    end)
  from arena_players p where p.id=pid
$$;

create or replace function arena_standings(k text, nickname text, portrait integer) returns jsonb
language plpgsql set search_path=public,pg_temp as $$
declare pid uuid;
begin
  pid:=arena_identity(k);
  if nickname is not null then
    begin
      update arena_players set name=nickname, avatar=portrait where id=pid;
    exception when unique_violation then
      return jsonb_build_object('error','That name is taken.');
    end;
  end if;
  return jsonb_build_object('me',arena_public(pid),'leaders',
    (select coalesce(jsonb_agg(to_jsonb(t) order by rating desc,lower(name)),'[]'::jsonb)
      from (select id,name,avatar,wins,losses,draws,rating, rank() over(order by rating desc) as rank
        from arena_players where wins+losses+draws>0 order by rating desc,lower(name) limit 50) t));
end $$;

-- For ranked games resolve the players from the confirmed queue tickets.
-- Neither room participant can submit an opponent identity or rating.
create or replace function arena_pair(a text,b text,match_code text) returns jsonb
language plpgsql set search_path=public,pg_temp as $$
declare first_id uuid; second_id uuid;
begin
  if match_code is not null then
    select player into strict a from arena_queue where room_code=match_code and ticket=a;
    select player into strict b from arena_queue where room_code=match_code and ticket=b;
    if a=b then raise exception 'Duplicate player'; end if;
  end if;
  first_id:=arena_identity(a);
  second_id:=arena_identity(b);
  return jsonb_build_array(arena_public(first_id),arena_public(second_id));
end $$;

-- Persist the result and both Elo changes in one transaction. Room version
-- guards retries. Lock player rows in ID order across overlapping games.
create or replace function arena_finish(match_code text,expected_version integer,
  next_state jsonb,cutoff double precision) returns jsonb
language plpgsql set search_path=public,pg_temp as $$
declare
  old_state jsonb;
  a uuid; b uuid;
  ra int; rb int;
  victor int; delta int; result_score numeric;
  result_players jsonb;
begin
  select state into old_state from arena_rooms
    where code=match_code and version=expected_version and expires_at>clock_timestamp()
    for update;
  if not found or clock_timestamp()>=to_timestamp(cutoff/1000) or old_state ? 'changes' then
    return null;
  end if;
  if old_state->>'quick' is distinct from 'true' or
     jsonb_typeof(next_state#>'{game,result}') is distinct from 'object' then
    raise exception 'Missing ranked result';
  end if;
  a:=(old_state#>>'{players,0,id}')::uuid;
  b:=(old_state#>>'{players,1,id}')::uuid;
  if a is null or b is null or a=b then raise exception 'Missing players'; end if;
  perform id from arena_players where id in (a,b) order by id for update;
  select rating into strict ra from arena_players where id=a;
  select rating into strict rb from arena_players where id=b;
  victor:=(next_state#>>'{game,result,winner}')::int;
  result_score:=case victor when 0 then 1 when 1 then 0 else 0.5 end;
  delta:=floor(32*(result_score-1/(1+power(10::numeric,(rb-ra)/400.0)))+0.5);
  update arena_players set
    rating=rating+case when id=a then delta else -delta end,
    wins=wins+case when (id=a and victor=0) or (id=b and victor=1) then 1 else 0 end,
    losses=losses+case when (id=a and victor=1) or (id=b and victor=0) then 1 else 0 end,
    draws=draws+case when victor is null then 1 else 0 end
  where id in (a,b);
  result_players:=jsonb_build_object('players',jsonb_build_array(arena_public(a),arena_public(b)),
      'changes',jsonb_build_array(delta,-delta));
  update arena_rooms set state=next_state||result_players,version=version+1 where code=match_code;
  return result_players;
end $$;
