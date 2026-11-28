-- Run once, in the Supabase SQL editor, to make yourself the first admin.
-- 1. Replace the name and email below with your own.
-- 2. Run this script.
-- 3. In Supabase: Authentication > Users > "Add user" > "Send invitation" to the same email.
--    When you accept the invite, your login is linked to this staff record automatically.
-- After that, add everyone else from the Staff screen in the CRM.
insert into staff (name, email, role)
values ('Your Name', 'you@example.com', 'admin')
on conflict (email) do update set role = 'admin', is_active = true;
