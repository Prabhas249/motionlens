-- A repeat run of the same clip with the same settings returns the earlier analysis for free.
-- input_hash = sha256 of the clip bytes, mode, focus, screenshot and measured timings.
alter table public.analyses add column if not exists input_hash text;
create index if not exists analyses_user_input_hash_idx
  on public.analyses (user_id, input_hash)
  where input_hash is not null;
