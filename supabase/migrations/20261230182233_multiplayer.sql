-- Only the Edge Function reads the internal game. No state in the Realtime feed.
create table public.semero_rooms (
  code text primary key check (code ~ '^[A-Z2-9]{7}$'),
  channel uuid not null default gen_random_uuid(),
  rev int not null default 1,
  expires_at timestamptz not null default now() + interval '24 hours',
  state jsonb not null,
  seen jsonb not null default '{}'::jsonb
);
create index semero_expiry on public.semero_rooms (expires_at);
alter table public.semero_rooms enable row level security;
revoke all on public.semero_rooms from public, anon, authenticated;
grant select,insert,update,delete on public.semero_rooms to service_role;

-- A presence ping cannot overwrite a concurrent move. Only a verified
-- member is allowed to update their own timestamp.
create function public.semero_read(room_code text, device text)
returns setof public.semero_rooms language plpgsql security invoker
set search_path = '' as $$
declare
  seat text;
  snapshot public.semero_rooms;
begin
  select * into snapshot from public.semero_rooms
    where code=room_code and expires_at>now();
  if not found then return; end if;
  select (ord - 1)::text into seat from
    jsonb_array_elements_text(snapshot.state->'seats') with ordinality as x(token,ord)
    where token=device;
  if seat is not null and
    coalesce((snapshot.seen->>seat)::timestamptz,'epoch') < now() - interval '8 seconds' then
    update public.semero_rooms set seen=jsonb_set(seen,array[seat],to_jsonb(now()))
      where code=room_code and state->'seats'->>(seat::int)=device
      returning * into snapshot;
    if not found then return; end if;
  end if;
  return next snapshot;
end $$;
revoke all on function public.semero_read(text,text) from public,anon,authenticated;
grant execute on function public.semero_read(text,text) to service_role;

create schema if not exists semero_internal;
revoke all on schema semero_internal from public,anon,authenticated;
create function semero_internal.changed() returns trigger
  language plpgsql security invoker set search_path = '' as $$
begin
  perform realtime.send(jsonb_build_object('rev',new.rev),'changed',new.channel::text,false);
  return new;
end $$;
create trigger semero_changed after update of rev on public.semero_rooms
  for each row execute function semero_internal.changed();

-- Bound storage for a private seven-person game and expire old sessions.
create function public.semero_create(room_code text, initial jsonb)
returns setof public.semero_rooms language plpgsql security invoker
set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(7771727);
  delete from public.semero_rooms where expires_at<=now();
  if (select count(*) from public.semero_rooms)>=256 then return; end if;
  return query insert into public.semero_rooms(code,state) values (room_code,initial)
    on conflict do nothing returning *;
end $$;
revoke all on function public.semero_create(text,jsonb) from public,anon,authenticated;
grant execute on function public.semero_create(text,jsonb) to service_role;
