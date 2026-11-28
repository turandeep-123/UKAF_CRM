import { Flash, type SearchParams } from "@/components/Flash";
import { Select } from "@/components/Select";
import { requireStaff } from "@/lib/auth";
import { currentConfigs, getLookups } from "@/lib/lookups";
import { INTEREST_TYPES, label, pct } from "@/lib/constants";
import { PropertyTypeSelects } from "@/components/PropertyTypeSelects";
import { createDeal } from "../actions";

export default async function NewDealPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const staff = await requireStaff();
  const lookups = await getLookups();
  const configs = currentConfigs(lookups.products);
  const introducer = typeof params.introducer === "string" ? params.introducer : undefined;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>New deal</h1>
          <p className="muted">It starts at Initial Enquiry, with BDM. Everything except the borrower can be filled in later.</p>
        </div>
      </div>
      <Flash params={params} />
      <form action={createDeal} className="stack">
        <div className="panel">
          <h2>1. Borrower</h2>
          <div className="fields">
            <label className="f">
              Existing company
              <Select name="borrower_company_id" options={lookups.companies} />
            </label>
            <label className="f">
              or existing group
              <Select name="borrower_group_id" options={lookups.groups} />
            </label>
          </div>
          <p className="small muted" style={{ margin: "10px 0 6px" }}>
            Or add a new company:
          </p>
          <div className="fields">
            <label className="f">
              New company name
              <input name="new_company_name" />
            </label>
            <label className="f">
              Entity type
              <select name="new_company_type" defaultValue="Ltd">
                <option>Ltd</option>
                <option>SPV Ltd</option>
                <option>LLP</option>
                <option>PLC</option>
                <option>Individual</option>
                <option>Trust</option>
              </select>
            </label>
            <label className="f">
              Companies House no.
              <input name="new_company_no" />
            </label>
          </div>
        </div>

        <div className="panel">
          <h2>2. Introducer</h2>
          <div className="fields">
            <label className="f">
              Existing introducer
              <Select name="introducer_id" options={lookups.introducers} value={introducer} blank="– Direct / new below" />
            </label>
            <label className="f">
              or new firm
              <input name="new_introducer_firm" />
            </label>
            <label className="f">
              New firm contact
              <input name="new_introducer_contact" />
            </label>
            <label className="f">
              New firm email
              <input name="new_introducer_email" type="email" />
            </label>
          </div>
        </div>

        <div className="panel">
          <h2>3. Product and terms</h2>
          <div className="fields">
            <label className="f">
              Product
              <select name="product_config_id" defaultValue="">
                <option value="">– Not chosen yet</option>
                {configs.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.product_name} v{c.version} (max LTV {pct(c.max_ltv_pct)}
                    {c.allowed_interest_types?.length ? `; ${c.allowed_interest_types.map(label).join(", ")}` : ""})
                  </option>
                ))}
              </select>
            </label>
            <label className="f">
              Interest type
              <Select name="interest_type" options={INTEREST_TYPES} />
            </label>
            <label className="f">
              Day-one advance (£)
              <input name="day_one_advance" inputMode="decimal" />
            </label>
            <label className="f">
              Capitalised fees (£)
              <input name="capitalised_fees" inputMode="decimal" />
            </label>
            <label className="f">
              Broker fee (£)
              <input name="broker_fee" inputMode="decimal" />
            </label>
            <label className="f">
              Retained periods (months)
              <input name="retained_periods" inputMode="numeric" />
            </label>
            <label className="f">
              Rolled periods (months)
              <input name="rolled_periods" inputMode="numeric" />
            </label>
            <label className="f">
              Submission date
              <input name="submission_date" type="date" defaultValue={new Date().toISOString().slice(0, 10)} />
            </label>
            <label className="f">
              BDM
              <Select name="bdm_id" options={lookups.bdms} value={staff.id} blank={false} />
            </label>
          </div>
        </div>

        <div className="panel">
          <h2>4. Security (optional)</h2>
          <div className="fields">
            <label className="f">
              Property address
              <input name="property_address" />
            </label>
            <label className="f">
              Postcode
              <input name="property_postcode" />
            </label>
            <PropertyTypeSelects types={lookups.propertyTypes} prefix="property_" category="initial" />
          </div>
          <p className="small muted">Add valuations and more properties from the deal&apos;s Security tab.</p>
        </div>

        <div className="panel">
          <label className="f">
            Notes
            <textarea name="notes" placeholder="Purpose, exit strategy, anything Credit should know" />
          </label>
        </div>
        <div>
          <button>Create deal</button>
        </div>
      </form>
    </>
  );
}
