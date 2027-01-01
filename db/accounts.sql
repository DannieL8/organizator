-- Organizator: accounts. Each signed-in user belongs to at most one shared planner ("space"), as person a or b.
-- Everything lives in schema organizator; the app reaches it only through the functions below.
create table organizator.spaces (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now()
);
create table organizator.members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  space uuid not null references organizator.spaces (id) on delete cascade,
  person text not null check (person in ('a', 'b')),
  joined_at timestamptz not null default now(),
  unique (space, person)
);
-- One open invite per space. Only a hash of the code is stored; it works once and expires.
create table organizator.invites (
  code_hash bytea primary key,
  space uuid not null unique references organizator.spaces (id) on delete cascade,
  expires_at timestamptz not null
);
alter table organizator.spaces enable row level security;
alter table organizator.members enable row level security;
alter table organizator.invites enable row level security;
revoke all on organizator.spaces, organizator.members, organizator.invites from public, anon, authenticated;

create function organizator.my_space() returns uuid
language plpgsql stable security definer set search_path to '' as $$
declare s uuid;
begin
  select m.space into s from organizator.members m where m.user_id = (select auth.uid());
  if s is null then raise exception 'no_space'; end if;
  return s;
end $$;

create function public.org_me() returns jsonb
language sql stable security definer set search_path to '' as $$
  select jsonb_build_object('person', m.person, 'partner',
    exists (select 1 from organizator.members o where o.space = m.space and o.user_id <> m.user_id))
  from organizator.members m where m.user_id = (select auth.uid());
$$;

create function public.org_create(p_person text) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare u uuid := auth.uid(); s uuid;
begin
  if u is null then raise exception 'not_signed_in'; end if;
  if p_person is null or p_person not in ('a', 'b') then raise exception 'bad_person'; end if;
  if not exists (select 1 from organizator.members m where m.user_id = u) then
    insert into organizator.spaces default values returning id into s;
    insert into organizator.members (user_id, space, person) values (u, s, p_person);
  end if;
  return public.org_me();
end $$;

create function public.org_invite() returns text
language plpgsql security definer set search_path to '' as $$
declare s uuid := organizator.my_space(); c text := replace(gen_random_uuid()::text, '-', '');
begin
  if (select count(*) from organizator.members m where m.space = s) > 1 then raise exception 'full'; end if;
  insert into organizator.invites as i (code_hash, space, expires_at)
  values (sha256(convert_to(c, 'UTF8')), s, now() + interval '7 days')
  on conflict (space) do update set code_hash = excluded.code_hash, expires_at = excluded.expires_at;
  return c;
end $$;

-- p_replace: the caller agrees to give up the planner they have alone; it is deleted.
create function public.org_join(p_code text, p_replace boolean default false) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare u uuid := auth.uid(); s uuid; mine uuid; taken text;
begin
  if u is null then raise exception 'not_signed_in'; end if;
  select i.space into s from organizator.invites i
  where i.code_hash = sha256(convert_to(lower(trim(coalesce(p_code, ''))), 'UTF8')) and i.expires_at > now()
  for update;
  if s is null then raise exception 'bad_code'; end if;
  select m.space into mine from organizator.members m where m.user_id = u;
  if mine = s then return public.org_me(); end if;
  if mine is not null then
    if exists (select 1 from organizator.members m where m.space = mine and m.user_id <> u) then raise exception 'has_partner'; end if;
    if not coalesce(p_replace, false) then raise exception 'has_space'; end if;
    delete from organizator.kv where space = mine;
    delete from organizator.spaces where id = mine;
  end if;
  if (select count(*) from organizator.members m where m.space = s) > 1 then raise exception 'full'; end if;
  select m.person into taken from organizator.members m where m.space = s;
  insert into organizator.members (user_id, space, person) values (u, s, case when taken = 'a' then 'b' else 'a' end);
  delete from organizator.invites where space = s;
  return public.org_me();
end $$;

create function public.org_sync_pull(p_since bigint default 0)
returns table (k text, v jsonb, t bigint, seq bigint)
language plpgsql stable security definer set search_path to '' as $$
#variable_conflict use_column
declare s uuid := organizator.my_space();
begin
  return query select kv.k, kv.v, kv.t, kv.seq from organizator.kv kv
  where kv.space = s and kv.seq > coalesce(p_since, 0) order by kv.seq limit 5000;
end $$;

create function public.org_sync_push(p_rows jsonb) returns bigint
language plpgsql security definer set search_path to '' as $$
declare s uuid := organizator.my_space();
begin
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 2000 then raise exception 'invalid push'; end if;
  if octet_length(p_rows::text) > 4000000 then raise exception 'push too large'; end if;
  insert into organizator.kv as kv (space, k, v, t)
  select distinct on (r->>'k') s, r->>'k', r->'v', (r->>'t')::bigint
  from jsonb_array_elements(p_rows) r
  where length(r->>'k') <= 200 and r->>'t' is not null
  order by r->>'k', (r->>'t')::bigint desc
  on conflict (space, k) do update
    set v = excluded.v, t = excluded.t, seq = nextval('organizator.kv_seq')
    where kv.t < excluded.t;
  if (select count(*) from organizator.kv x where x.space = s) > 100000 then raise exception 'planner full'; end if;
  return (select coalesce(max(x.seq), 0) from organizator.kv x where x.space = s);
end $$;

revoke all on function organizator.my_space() from public, anon, authenticated;
revoke all on function public.org_me(), public.org_create(text), public.org_invite(), public.org_join(text, boolean),
  public.org_sync_pull(bigint), public.org_sync_push(jsonb) from public, anon;
grant execute on function public.org_me(), public.org_create(text), public.org_invite(), public.org_join(text, boolean),
  public.org_sync_pull(bigint), public.org_sync_push(jsonb) to authenticated;
