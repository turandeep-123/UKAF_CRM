-- Run in the Supabase SQL editor to make yourself an admin.
-- 1. Replace the name and email below with your own.
-- 2. Run this script. It works whether or not your Supabase login already exists.
-- 3. If you have no login yet: Authentication > Users > Add user > Create new user,
--    same email, a password, and tick "Auto confirm user". It links automatically.
insert into staff (name, email, role)
values ('Your Name', 'you@example.com', 'admin')
on conflict (email) do update set role = 'admin', is_active = true;

-- Link any staff record to a login that already exists with the same email.
update staff s
   set auth_user_id = u.id
  from auth.users u
 where lower(u.email) = lower(s.email)
   and s.auth_user_id is null;
