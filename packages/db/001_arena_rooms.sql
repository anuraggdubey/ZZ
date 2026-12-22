create table if not exists arena_rooms (
  code varchar(6) primary key,
  version integer not null default 1,
  expires_at timestamptz not null default (now() + interval '10 minutes'),
  state jsonb not null
);
create index if not exists arena_expiry on arena_rooms (expires_at);
