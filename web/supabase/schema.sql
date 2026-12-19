-- Paste into the Supabase SQL editor once. Safe to run again.
-- Row level security is on with no policy: only the server's secret key can read or write.
do $$
declare t text;
begin
  foreach t in array array['visit_states','reports','drafts','approvals','follow_ups'] loop
    execute format('create table if not exists %I (
      id text primary key,
      visit_id text,
      data jsonb not null,
      updated_at timestamptz not null default now())', t);
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;
