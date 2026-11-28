-- Explicitly let signed-in users reach the CRM tables through the API.
-- Some Supabase projects don't grant this automatically for new tables.
-- Row-level security (in the first migration) still decides what each
-- person can see and change.
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
