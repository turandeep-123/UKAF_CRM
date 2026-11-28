-- UKAF CRM: initial schema
-- Based on the "SME lender CRM data model" board, plus deal stages, owner,
-- withdrawn flag, stage history, activities and documents.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Fixed lists
-- ---------------------------------------------------------------------------
create type deal_stage as enum (
  'initial_enquiry',
  'indicative_terms_issued',
  'legal_undertaking_paid',
  'valuation',
  'final_terms_issued',
  'signed_and_drawn'
);
create type deal_owner      as enum ('bdm', 'credit');
create type staff_role      as enum ('bdm', 'credit', 'committee', 'admin');
create type interest_type   as enum ('retained', 'rolled', 'interest_only', 'amortising');
create type approval_status as enum ('pending', 'approved', 'declined');
create type advance_status  as enum ('scheduled', 'requested', 'approved', 'drawn');
create type valuation_type  as enum ('indicative', 'rics');
create type property_category as enum ('initial', 'development');
create type deal_property_role as enum ('initial', 'development');
create type group_basis     as enum ('ownership', 'control');
create type activity_type   as enum ('note', 'call', 'email', 'meeting', 'task');

-- Keeps updated_at current on every table that has it.
create or replace function set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Partners and people
-- ---------------------------------------------------------------------------
create table staff (
  id           uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users (id) on delete set null,
  name         text not null,
  email        text not null unique,
  role         staff_role not null default 'bdm',
  is_active    boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table introducer (
  id            uuid primary key default gen_random_uuid(),
  firm          text not null,
  contact_name  text,
  contact_email text,
  contact_phone text,
  fca_no        text,
  bdm_id        uuid references staff (id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table legal_firm (
  id            uuid primary key default gen_random_uuid(),
  firm          text not null,
  contact_name  text,
  contact_email text,
  panel_status  text not null default 'on_panel',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table valuer (
  id           uuid primary key default gen_random_uuid(),
  firm         text not null,
  rics_reg_no  text,
  panel_status text not null default 'on_panel',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Products
-- ---------------------------------------------------------------------------
create table product (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique,
  family     text,
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- A dated version of a product. Deals point at the version they were priced on.
create table product_config (
  id                     uuid primary key default gen_random_uuid(),
  product_id             uuid not null references product (id) on delete cascade,
  version                integer not null,
  effective_from         date not null default current_date,
  max_ltv_pct            numeric(5,2),
  max_ltgdv_pct          numeric(5,2),
  allowed_interest_types interest_type[] not null default '{}',
  default_fees           jsonb not null default '{}'::jsonb,
  notes                  text,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  unique (product_id, version)
);

-- ---------------------------------------------------------------------------
-- Borrowers
-- ---------------------------------------------------------------------------
create table company (
  id                 uuid primary key default gen_random_uuid(),
  name               text not null,
  entity_type        text,
  sic_code           text,
  companies_house_no text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create table borrower_group (
  id              uuid primary key default gen_random_uuid(),
  group_name      text not null,
  lead_company_id uuid references company (id),
  bdm_id          uuid references staff (id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table group_member (
  id         uuid primary key default gen_random_uuid(),
  group_id   uuid not null references borrower_group (id) on delete cascade,
  company_id uuid not null references company (id) on delete cascade,
  basis      group_basis not null default 'ownership',
  valid_from date not null default current_date,
  valid_to   date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (valid_to is null or valid_to >= valid_from)
);

-- ---------------------------------------------------------------------------
-- Deal
-- ---------------------------------------------------------------------------
create sequence deal_reference_seq start 1;

create table deal (
  id                        uuid primary key default gen_random_uuid(),
  reference                 text not null unique
                              default 'UKAF-' || lpad(nextval('deal_reference_seq')::text, 4, '0'),
  deal_stage                deal_stage not null default 'initial_enquiry',
  owner                     deal_owner not null default 'bdm',
  is_withdrawn              boolean not null default false,
  withdrawn_reason          text,
  withdrawn_at              timestamptz,

  borrower_company_id       uuid references company (id),
  borrower_group_id         uuid references borrower_group (id),
  product_config_id         uuid references product_config (id),
  introducer_id             uuid references introducer (id),
  bdm_id                    uuid references staff (id),
  borrower_solicitor_id     uuid references legal_firm (id),
  lender_solicitor_id       uuid references legal_firm (id),

  -- Terms
  interest_type             interest_type,
  retained_periods          integer,
  rolled_periods            integer,
  capitalised_fees          numeric(14,2),
  broker_fee                numeric(14,2),
  day_one_advance           numeric(14,2),
  day_one_ltv               numeric(6,2),  -- frozen at credit approval
  ltgdv                     numeric(6,2),  -- frozen at credit approval
  notes                     text,

  -- Workflow
  submission_date           date,
  credit_approval_status    approval_status not null default 'pending',
  credit_approval_date      date,
  credit_approver_id        uuid references staff (id),
  committee_approval_status approval_status not null default 'pending',
  committee_approval_date   date,
  committee_comments        text,

  created_by                uuid references staff (id),
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now(),

  constraint deal_has_borrower
    check (borrower_company_id is not null or borrower_group_id is not null),
  constraint deal_withdrawn_reason
    check (not is_withdrawn or withdrawn_at is not null)
);

create table scheduled_advance (
  id             uuid primary key default gen_random_uuid(),
  deal_id        uuid not null references deal (id) on delete cascade,
  advance_no     integer not null,
  scheduled_date date,
  amount         numeric(14,2) not null,
  milestone      text,
  status         advance_status not null default 'scheduled',
  approved_by    uuid references staff (id),
  drawn_date     date,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (deal_id, advance_no)
);

-- ---------------------------------------------------------------------------
-- Security and valuation
-- ---------------------------------------------------------------------------
create table property_type (
  id             uuid primary key default gen_random_uuid(),
  category       property_category not null,
  level          smallint not null check (level in (1, 2)),
  name           text not null,
  parent_type_id uuid references property_type (id),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check ((level = 1 and parent_type_id is null) or (level = 2 and parent_type_id is not null)),
  unique (category, parent_type_id, name)
);

create table property (
  id         uuid primary key default gen_random_uuid(),
  address    text not null,
  postcode   text,
  title_no   text,
  type_1_id  uuid references property_type (id),
  type_2_id  uuid references property_type (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table deal_property (
  id          uuid primary key default gen_random_uuid(),
  deal_id     uuid not null references deal (id) on delete cascade,
  property_id uuid not null references property (id) on delete cascade,
  role        deal_property_role not null default 'initial',
  charge_rank smallint not null default 1,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (deal_id, property_id)
);

create table valuation (
  id             uuid primary key default gen_random_uuid(),
  property_id    uuid not null references property (id) on delete cascade,
  valuer_id      uuid references valuer (id),
  value_type     valuation_type not null default 'indicative',
  valuation_date date not null default current_date,
  gdv            numeric(14,2) not null,
  mv1            numeric(14,2) not null,
  mv2            numeric(14,2),
  mv3            numeric(14,2),
  counts_for_ltv boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Added: history, activity, documents
-- ---------------------------------------------------------------------------
create table deal_stage_history (
  id          uuid primary key default gen_random_uuid(),
  deal_id     uuid not null references deal (id) on delete cascade,
  from_stage  deal_stage,
  to_stage    deal_stage not null,
  from_owner  deal_owner,
  to_owner    deal_owner not null,
  withdrawn   boolean not null default false,
  changed_by  uuid references staff (id),
  changed_at  timestamptz not null default now()
);

create table activity (
  id            uuid primary key default gen_random_uuid(),
  deal_id       uuid references deal (id) on delete cascade,
  introducer_id uuid references introducer (id) on delete cascade,
  activity_type activity_type not null default 'note',
  body          text not null,
  due_at        timestamptz,
  done_at       timestamptz,
  assigned_to   uuid references staff (id),
  created_by    uuid references staff (id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (deal_id is not null or introducer_id is not null)
);

create table document (
  id           uuid primary key default gen_random_uuid(),
  deal_id      uuid not null references deal (id) on delete cascade,
  storage_path text not null unique,
  file_name    text not null,
  doc_type     text,
  uploaded_by  uuid references staff (id),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- Indexes on the joins used most.
create index on deal (deal_stage, owner) where not is_withdrawn;
create index on deal (introducer_id);
create index on deal (borrower_company_id);
create index on deal (borrower_group_id);
create index on scheduled_advance (deal_id);
create index on deal_property (deal_id);
create index on valuation (property_id, valuation_date desc);
create index on deal_stage_history (deal_id, changed_at desc);
create index on activity (deal_id);
create index on activity (introducer_id);
create index on document (deal_id);

-- updated_at triggers
do $$
declare t text;
begin
  foreach t in array array[
    'staff','introducer','legal_firm','valuer','product','product_config','company',
    'borrower_group','group_member','deal','scheduled_advance','property_type','property',
    'deal_property','valuation','activity','document'
  ] loop
    execute format('create trigger %I_updated_at before update on %I
                    for each row execute function set_updated_at()', t, t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Who is signed in
-- ---------------------------------------------------------------------------
create or replace function current_staff_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from staff where auth_user_id = auth.uid() and is_active
$$;

create or replace function current_staff_role() returns staff_role
language sql stable security definer set search_path = public as $$
  select role from staff where auth_user_id = auth.uid() and is_active
$$;

create or replace function is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from staff where auth_user_id = auth.uid() and is_active)
$$;

create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(current_staff_role() = 'admin', false)
$$;

-- When an invited person accepts and their login is created, link it to their
-- staff record by email. Logins with no staff record get no access.
create or replace function link_staff_to_auth_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update staff set auth_user_id = new.id
   where lower(email) = lower(new.email) and auth_user_id is null;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function link_staff_to_auth_user();

-- ---------------------------------------------------------------------------
-- Live LTV: latest valuation that counts, per property, summed per deal
-- ---------------------------------------------------------------------------
create or replace view latest_valuation with (security_invoker = true) as
select distinct on (v.property_id) v.*
  from valuation v
 where v.counts_for_ltv
 order by v.property_id, v.valuation_date desc, v.created_at desc;

create or replace view deal_live_ltv with (security_invoker = true) as
select d.id as deal_id,
       sum(lv.mv1) filter (where dp.role = 'initial') as total_mv1,
       sum(lv.gdv)                                   as total_gdv,
       coalesce((select sum(a.amount) from scheduled_advance a where a.deal_id = d.id), 0)
         as total_scheduled_advances,
       case when sum(lv.mv1) filter (where dp.role = 'initial') > 0
            then round(d.day_one_advance * 100 / sum(lv.mv1) filter (where dp.role = 'initial'), 2)
       end as live_day_one_ltv,
       case when sum(lv.gdv) > 0
            then round((coalesce(d.day_one_advance, 0)
                        + coalesce((select sum(a.amount) from scheduled_advance a where a.deal_id = d.id), 0))
                       * 100 / sum(lv.gdv), 2)
       end as live_ltgdv
  from deal d
  left join deal_property dp on dp.deal_id = d.id
  left join latest_valuation lv on lv.property_id = dp.property_id
 group by d.id;

-- ---------------------------------------------------------------------------
-- Deal rules
-- ---------------------------------------------------------------------------
create or replace function deal_before_write() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_role staff_role := current_staff_role();
  live record;
begin
  if tg_op = 'INSERT' then
    new.created_by := coalesce(new.created_by, current_staff_id());
    new.bdm_id     := coalesce(new.bdm_id, current_staff_id());
    return new;
  end if;

  -- Withdrawn is terminal: it can be reversed only by an admin.
  if old.is_withdrawn and not new.is_withdrawn and v_role is distinct from 'admin' then
    raise exception 'Only an admin can reinstate a withdrawn deal';
  end if;
  if new.is_withdrawn and not old.is_withdrawn then
    new.withdrawn_at := coalesce(new.withdrawn_at, now());
  end if;

  -- Credit approval can be set only by Credit (or Admin).
  if new.credit_approval_status is distinct from old.credit_approval_status then
    if v_role not in ('credit', 'admin') then
      raise exception 'Only Credit can change credit approval';
    end if;
    new.credit_approver_id   := current_staff_id();
    new.credit_approval_date := coalesce(new.credit_approval_date, current_date);
  end if;

  -- Committee approval can be set only by Committee (or Admin).
  if new.committee_approval_status is distinct from old.committee_approval_status then
    if v_role not in ('committee', 'admin') then
      raise exception 'Only Committee can change committee approval';
    end if;
    new.committee_approval_date := coalesce(new.committee_approval_date, current_date);
  end if;

  -- Credit and committee approval both come before Final Terms Issued.
  if new.deal_stage in ('final_terms_issued', 'signed_and_drawn')
     and old.deal_stage not in ('final_terms_issued', 'signed_and_drawn')
     and (new.credit_approval_status <> 'approved' or new.committee_approval_status <> 'approved') then
    raise exception 'Credit and committee approval are needed before Final Terms Issued';
  end if;

  -- Freeze day-one LTV and LTGDV when credit approval is given.
  if new.credit_approval_status = 'approved' and old.credit_approval_status <> 'approved' then
    select * into live from deal_live_ltv where deal_id = new.id;
    new.day_one_ltv := coalesce(new.day_one_ltv, live.live_day_one_ltv);
    new.ltgdv       := coalesce(new.ltgdv, live.live_ltgdv);
  elsif old.credit_approval_status = 'approved' and new.credit_approval_status = 'approved'
        and (new.day_one_ltv is distinct from old.day_one_ltv or new.ltgdv is distinct from old.ltgdv) then
    raise exception 'Day-one LTV and LTGDV are frozen once credit has approved';
  end if;

  return new;
end $$;

create trigger deal_before_insert before insert on deal
  for each row execute function deal_before_write();
create trigger deal_before_update before update on deal
  for each row execute function deal_before_write();

create or replace function deal_log_stage() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT'
     or new.deal_stage is distinct from old.deal_stage
     or new.owner is distinct from old.owner
     or new.is_withdrawn is distinct from old.is_withdrawn then
    insert into deal_stage_history (deal_id, from_stage, to_stage, from_owner, to_owner, withdrawn, changed_by)
    values (new.id,
            case when tg_op = 'UPDATE' then old.deal_stage end, new.deal_stage,
            case when tg_op = 'UPDATE' then old.owner end, new.owner,
            new.is_withdrawn, current_staff_id());
  end if;
  return null;
end $$;

create trigger deal_after_write after insert or update on deal
  for each row execute function deal_log_stage();

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------
-- Reference data: every staff member reads, only admins write.
do $$
declare t text;
begin
  foreach t in array array['staff','product','product_config','property_type','legal_firm','valuer'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy "%s read" on %I for select to authenticated using (is_staff())', t, t);
    execute format('create policy "%s admin write" on %I for all to authenticated using (is_admin()) with check (is_admin())', t, t);
  end loop;
end $$;

-- Working data: every staff member reads and writes; only admins delete.
do $$
declare t text;
begin
  foreach t in array array[
    'introducer','company','borrower_group','group_member','deal','scheduled_advance',
    'property','deal_property','valuation','activity','document'
  ] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy "%s read" on %I for select to authenticated using (is_staff())', t, t);
    execute format('create policy "%s insert" on %I for insert to authenticated with check (is_staff())', t, t);
    execute format('create policy "%s update" on %I for update to authenticated using (is_staff()) with check (is_staff())', t, t);
    execute format('create policy "%s delete" on %I for delete to authenticated using (is_admin())', t, t);
  end loop;
end $$;

-- History is written only by the trigger.
alter table deal_stage_history enable row level security;
create policy "deal_stage_history read" on deal_stage_history
  for select to authenticated using (is_staff());

-- ---------------------------------------------------------------------------
-- Document storage
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('deal-documents', 'deal-documents', false)
on conflict (id) do nothing;

create policy "deal documents read" on storage.objects
  for select to authenticated using (bucket_id = 'deal-documents' and is_staff());
create policy "deal documents upload" on storage.objects
  for insert to authenticated with check (bucket_id = 'deal-documents' and is_staff());
create policy "deal documents delete" on storage.objects
  for delete to authenticated using (bucket_id = 'deal-documents' and is_admin());
