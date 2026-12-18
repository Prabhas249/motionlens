-- Daily counters for limits that must hold across server instances (guest runs, films).
-- Keys carry no raw IP: callers hash it first. Only the service role touches this.
create table if not exists public.rate_hits (
  key   text not null,
  day   date not null default (now() at time zone 'utc')::date,
  count integer not null default 0,
  primary key (key, day)
);
alter table public.rate_hits enable row level security;

-- Counts one hit and says whether it is within the limit. Atomic under concurrency.
create or replace function public.rate_hit(p_key text, p_limit integer)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare n integer;
begin
  insert into public.rate_hits as r (key, day, count)
  values (p_key, (now() at time zone 'utc')::date, 1)
  on conflict (key, day) do update set count = r.count + 1
  returning r.count into n;
  return n <= p_limit;
end;
$$;
revoke all on function public.rate_hit(text, integer) from public, anon, authenticated;
grant execute on function public.rate_hit(text, integer) to service_role;

-- Old days are worthless; keep the table small.
delete from public.rate_hits where day < (now() at time zone 'utc')::date - 7;
