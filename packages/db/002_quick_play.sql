create table if not exists arena_queue (
  mode text not null check (mode in ('duel', 'squad')),
  ticket text not null,
  player text not null,
  queued_at timestamptz not null,
  expires_at timestamptz not null,
  peer text,
  confirming boolean not null default false,
  cancelled boolean not null default false,
  room_code varchar(6),
  primary key (mode, ticket)
);

create index if not exists arena_fifo on arena_queue (mode, queued_at)
  where room_code is null and peer is null and not cancelled;

create index if not exists arena_queue_expiry on arena_queue (mode, expires_at);

-- One short transaction per heartbeat. Serialize only the selected mode, never a game.
-- Tickets and player identities arrive as hashes. A proposal requires a fresh
-- check-in from the waiting player before either seat can enter a live room.
create or replace function arena_find(
  p_mode text, p_ticket text, p_player text, p_cancel boolean, p_code text
) returns text language plpgsql set search_path = public, pg_temp as $$
declare
  t timestamptz;
  me arena_queue%rowtype;
  other_ticket text;
begin
  perform pg_advisory_xact_lock(920104, case when p_mode='duel' then 1 else 2 end);
  t := clock_timestamp();
  delete from arena_queue where mode=p_mode and expires_at<=t;
  select * into me from arena_queue where mode=p_mode and ticket=p_ticket;

  -- Retrying a lost response or a late cancel must resolve to the same decision.
  if me.room_code is not null then return me.room_code; end if;
  if me.cancelled then return 'cancelled'; end if;
  if p_cancel then
    update arena_queue set peer=null, confirming=false
      where mode=p_mode and ticket=me.peer and peer=p_ticket;
    insert into arena_queue(mode,ticket,player,queued_at,expires_at,cancelled)
      values(p_mode,p_ticket,p_player,t,t+interval '60 seconds',true)
      on conflict(mode,ticket) do update set peer=null, confirming=false,
        cancelled=true, expires_at=excluded.expires_at;
    return 'cancelled';
  end if;

  insert into arena_queue(mode,ticket,player,queued_at,expires_at)
    values(p_mode,p_ticket,p_player,t,t+interval '8 seconds')
    on conflict(mode,ticket) do update set expires_at=excluded.expires_at
    returning * into me;

  if me.peer is not null then
    if exists (select from arena_queue where mode=p_mode and ticket=me.peer and peer=p_ticket) then
      if not me.confirming then return 'connecting'; end if;
      -- Keep the same bounded cleanup as private room creation.
      delete from arena_rooms where code in (
        select code from arena_rooms where expires_at<=t limit 32 for update skip locked
      );
      insert into arena_rooms(code,state,expires_at) values (p_code,
        jsonb_build_object('host',p_ticket,'guest',me.peer,'mode',p_mode,'quick',true,
                           'turns',jsonb_build_array(0,0)),t+interval '15 minutes')
        on conflict(code) do nothing;
      if not found then return 'connecting'; end if;
      update arena_queue set room_code=p_code,expires_at=t+interval '15 minutes',
        peer=null,confirming=false where mode=p_mode and ticket in (p_ticket,me.peer);
      return p_code;
    end if;
    update arena_queue set peer=null,confirming=false where mode=p_mode and ticket=p_ticket;
  end if;

  select ticket into other_ticket from arena_queue where mode=p_mode
    and room_code is null and peer is null and not cancelled and player<>me.player
    order by queued_at, ticket limit 1;
  if other_ticket is null then return 'waiting'; end if;
  update arena_queue set peer=other_ticket,confirming=false where mode=p_mode and ticket=p_ticket;
  update arena_queue set peer=p_ticket,confirming=true where mode=p_mode and ticket=other_ticket;
  return 'connecting';
end;
$$;
