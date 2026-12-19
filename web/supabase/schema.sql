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
    -- New Supabase projects grant nothing by default: give access to the server only, never to the public keys.
    execute format('revoke all on table %I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on table %I to service_role', t);
  end loop;
end $$;
