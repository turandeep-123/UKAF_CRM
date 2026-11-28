-- Product and terms rework: Bridging / Commercial Mortgage with a loan calculator on each deal.
-- Removes Product Configuration (the product and product_config tables).
-- Run this in Supabase > SQL Editor, after the two earlier migrations. Safe to run more than once.

do $$ begin
  create type loan_product as enum ('bridging', 'commercial_mortgage');
exception when duplicate_object then null;
end $$;

alter table deal
  add column if not exists loan_product           loan_product,
  add column if not exists monthly_rate_pct       numeric(7,4),
  add column if not exists arrangement_fee_pct    numeric(7,4),
  add column if not exists broker_fee_pct         numeric(7,4),
  add column if not exists term_months            integer,
  add column if not exists amortisation_months    integer,
  add column if not exists loan_amount            numeric(14,2),  -- gross loan (bridging) or loan amount (commercial mortgage)
  add column if not exists further_advances       jsonb not null default '[]'::jsonb,  -- [{amount, month, fee}], bridging rolled only
  -- Calculated by the CRM when terms are saved
  add column if not exists arrangement_fee        numeric(14,2),
  add column if not exists day_one_loan           numeric(14,2),
  add column if not exists further_advances_total numeric(14,2),
  add column if not exists interest_amount        numeric(14,2),  -- retained or rolled interest
  add column if not exists monthly_payment        numeric(14,2);

comment on column deal.capitalised_fees is 'Additional one-off capitalised fees (£)';
comment on column deal.broker_fee is 'Broker fee (£), worked out from broker_fee_pct';
comment on column deal.day_one_advance is 'Net advance to the customer on day one (£)';

-- Existing deals: infer the product from the interest type already chosen.
update deal
   set loan_product = case when interest_type in ('retained', 'rolled') then 'bridging'::loan_product
                           else 'commercial_mortgage'::loan_product end
 where interest_type is not null and loan_product is null;

alter table deal drop constraint if exists deal_interest_type_fits_product;
alter table deal drop constraint if exists deal_further_advances_is_list;
alter table deal
  add constraint deal_interest_type_fits_product check (
    loan_product is null or interest_type is null
    or (loan_product = 'bridging' and interest_type in ('retained', 'rolled'))
    or (loan_product = 'commercial_mortgage' and interest_type in ('interest_only', 'amortising'))
  ),
  add constraint deal_further_advances_is_list check (jsonb_typeof(further_advances) = 'array');

create index if not exists deal_loan_product_idx on deal (loan_product);

-- Live LTV now uses the day-one loan and the gross loan when the calculator has been filled in.
create or replace view deal_live_ltv with (security_invoker = true) as
select d.id as deal_id,
       sum(lv.mv1) filter (where dp.role = 'initial') as total_mv1,
       sum(lv.gdv)                                   as total_gdv,
       coalesce((select sum(a.amount) from scheduled_advance a where a.deal_id = d.id), 0)
         as total_scheduled_advances,
       case when sum(lv.mv1) filter (where dp.role = 'initial') > 0
            then round(coalesce(d.day_one_loan, d.day_one_advance) * 100
                       / sum(lv.mv1) filter (where dp.role = 'initial'), 2)
       end as live_day_one_ltv,
       case when sum(lv.gdv) > 0
            then round(coalesce(d.loan_amount,
                                coalesce(d.day_one_advance, 0)
                                + coalesce((select sum(a.amount) from scheduled_advance a where a.deal_id = d.id), 0))
                       * 100 / sum(lv.gdv), 2)
       end as live_ltgdv
  from deal d
  left join deal_property dp on dp.deal_id = d.id
  left join latest_valuation lv on lv.property_id = dp.property_id
 group by d.id;

-- Remove Product Configuration.
alter table deal drop column if exists product_config_id;
drop table if exists product_config;
drop table if exists product;

-- Tell the API about the new columns straight away.
notify pgrst, 'reload schema';

select 'Loan terms migration done' as result;
