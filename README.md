# UKAF CRM

An internal CRM for UKAF's bridging finance business. Deals are the focal point. Each deal moves through six stages, sits either **With BDM** or **With Credit**, and can be marked **Withdrawn**.

Built with Next.js (TypeScript) and Supabase (Postgres, logins and document storage). It is designed to be hosted on Vercel.

## What's in it

| Screen | What it does |
| --- | --- |
| Introducers | Broker firms, their BDM, live and drawn deals, and notes. |
| Deals (home) | A board with one column per stage, filters for With BDM / With Credit / my deals / Bridging or Commercial Mortgage / introducer / withdrawn, and a table view. |
| Deal page | Stage bar, next-stage, Send to Credit / Back to BDM, and Withdraw buttons. Tabs: Terms, Security (properties and valuations, live LTV), Advances, Approvals, Parties, Activity, Documents, History. |
| New deal | One form: borrower, introducer, product and terms (with the loan calculator), first property. |
| Borrowers | Companies and borrower groups, with group membership over time. |
| Properties | All security, latest valuations, and the two-level property type list. |
| Panels | Solicitors and valuers. |
| Staff | Admin invites people by email and sets their role. |

### Rules the database enforces

- A deal needs a borrower company or a borrower group.
- Credit approval can be set only by Credit (or Admin), and committee approval only by Committee (or Admin).
- Both approvals are needed before a deal reaches Final Terms Issued.
- When Credit approves, the day-one LTV and LTGDV are frozen at the live figures and can't be changed afterwards.
- Every change of stage, owner or withdrawn status is written to the deal's history.
- Only an admin can reinstate a withdrawn deal, edit property types, panels or staff, or delete records.
- People without an active staff record see nothing, even if they manage to sign in.

## Setting it up

You only need to do this once. No keys or passwords need to be shared with anyone.

### 1. Create the database

1. Open your Supabase project, then **SQL Editor > New query**.
2. Paste in the whole of `supabase/migrations/20261128000001_init.sql` and click **Run**. Then do the same with `supabase/migrations/20261128000002_grants.sql` and `supabase/migrations/20261128000003_loan_terms.sql`.
3. Do the same with `supabase/seed.sql` (starter property types).
4. Open `supabase/first_admin.sql`, put your own name and email in it, and run it.

### 2. Set up logins

In Supabase, go to **Authentication**:

1. **Sign In / Providers**: keep **Email** on, and turn **Allow new users to sign up** off. Only people an admin invites can then log in.
2. **URL Configuration**: set **Site URL** to the CRM's address (for example `https://ukaf-crm.vercel.app`), and add `https://ukaf-crm.vercel.app/**` to **Redirect URLs**. Add `http://localhost:3000/**` too if you run it on your computer.
3. **Emails > Templates**: change the link in these templates so they work with the CRM:
   - **Invite user**: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite&next=/account/password`
   - **Magic link**: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email`
   - **Reset password**: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/account/password`
4. **Users > Add user > Send invitation** to the email you used in `first_admin.sql`. Accept the invite and set a password. You are now the first admin, and you can invite everyone else from the **Staff** screen.

Supabase's built-in email sender is limited to a few emails an hour. Before inviting the whole team, add your own email provider under **Authentication > Emails > SMTP Settings**.

### 3. Put it online (Vercel)

1. Sign in to [vercel.com](https://vercel.com) with GitHub and import the `UKAF_CRM` repository.
2. Under **Environment Variables**, add the four values from `.env.example`. You'll find the first three in Supabase under **Project Settings > API**:
   - `NEXT_PUBLIC_SUPABASE_URL`: the Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`: the `anon` / publishable key (safe to use in the browser)
   - `SUPABASE_SERVICE_ROLE_KEY`: the `service_role` / secret key. Keep this secret: paste it only into Vercel and never into chat, email or the code.
   - `NEXT_PUBLIC_SITE_URL`: the CRM's address, the same as the Site URL above
3. Click **Deploy**.

## How the loan calculator works

Each deal is either **Bridging** or **Commercial Mortgage**. The calculator is in section 3 of the new deal form and on the deal's Terms tab, and the figures are saved with the deal when you save. The code is in `lib/loan.ts`.

- Percentages are of the gross loan (bridging) or the loan amount (commercial mortgage). The rate is monthly.
- The arrangement fee and the additional one-off fees are capitalised: they sit inside the loan and come off the customer's advance.
- The broker fee is shown in pounds for information. It is not taken off the customer's advance.
- **Retained** interest is simple interest on the gross loan for the retained period: gross × rate × months.
- **Rolled** interest compounds monthly. A further advance in month *m* (months after day one) earns rolled interest for the rest of the rolled period. Its drawdown fee is capitalised with it.
- Bridging: day-one loan = gross loan − further advances (incl. fees) − interest, and day-one advance to customer = day-one loan − arrangement fee − other fees.
- Bridging monthly payment after the retained or rolled period = gross loan × monthly rate (interest serviced on the gross loan).
- Commercial mortgage: advance to customer = loan − arrangement fee − other fees. Interest only pays loan × rate a month. Amortising pays a level monthly amount that repays the loan over the amortisation period, and any balance left at the end of the term is shown.
- Live day-one LTV = day-one loan ÷ MV1 of the initial security. Live LTGDV = gross loan (or loan amount) ÷ total GDV.

## Running it on your computer

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev                  # opens on http://localhost:3000
```

## Changing the database later

Each change goes in a new, dated file in `supabase/migrations/`, which you run in the SQL editor in date order. Never edit a migration that has already been run.
