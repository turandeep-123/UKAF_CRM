import Link from "next/link";
import { Flash, type SearchParams } from "@/components/Flash";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getLookups } from "@/lib/lookups";
import { date, gbp, label } from "@/lib/constants";
import { createPropertyType } from "./actions";

export default async function PropertiesPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const staff = await requireStaff();
  const supabase = await createClient();
  const [{ data: properties }, { data: latest }, lookups] = await Promise.all([
    supabase
      .from("property")
      .select(
        "id, address, postcode, title_no, t1:property_type!property_type_1_id_fkey(name), t2:property_type!property_type_2_id_fkey(name), deal_property(deal(id, reference))",
      )
      .order("created_at", { ascending: false }),
    supabase.from("latest_valuation").select("property_id, value_type, valuation_date, gdv, mv1"),
    getLookups(),
  ]);
  const valByProperty = new Map((latest ?? []).map((v) => [v.property_id, v]));
  const level1 = lookups.propertyTypes.filter((t) => t.level === 1);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Properties</h1>
          <p className="muted">Security across all deals. Add properties and valuations from a deal&apos;s Security tab.</p>
        </div>
      </div>
      <Flash params={params} />
      <div className="table-wrap">
        <table className="list">
          <thead>
            <tr>
              <th>Address</th>
              <th>Title no.</th>
              <th>Type</th>
              <th>Latest valuation</th>
              <th>MV1</th>
              <th>GDV</th>
              <th>Deals</th>
            </tr>
          </thead>
          <tbody>
            {(properties ?? []).map((p) => {
              const v = valByProperty.get(p.id);
              const deals = (p.deal_property ?? []).map(
                (dp) => dp.deal as unknown as { id: string; reference: string },
              );
              return (
                <tr key={p.id}>
                  <td>
                    {p.address}
                    {p.postcode && <div className="small muted">{p.postcode}</div>}
                  </td>
                  <td>{p.title_no ?? "–"}</td>
                  <td>
                    {[(p.t1 as unknown as { name: string } | null)?.name, (p.t2 as unknown as { name: string } | null)?.name]
                      .filter(Boolean)
                      .join(" → ") || "–"}
                  </td>
                  <td>{v ? `${label(v.value_type)}, ${date(v.valuation_date)}` : "–"}</td>
                  <td>{gbp(v?.mv1)}</td>
                  <td>{gbp(v?.gdv)}</td>
                  <td>
                    {deals.map((d) => (
                      <div key={d.id}>
                        <Link href={`/deals/${d.id}?tab=security`}>{d.reference}</Link>
                      </div>
                    ))}
                  </td>
                </tr>
              );
            })}
            {!properties?.length && (
              <tr>
                <td colSpan={7} className="muted">
                  No properties yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <h2>Property types</h2>
      <div className="grid2">
        {(["initial", "development"] as const).map((cat) => (
          <div className="panel" key={cat}>
            <h3>{label(cat)}</h3>
            {level1.filter((t) => t.category === cat).length === 0 && (
              <p className="muted small">None yet{cat === "development" ? " (lists still to confirm)" : ""}.</p>
            )}
            <ul>
              {level1
                .filter((t) => t.category === cat)
                .map((t) => (
                  <li key={t.id}>
                    <strong>{t.name}</strong>
                    {": "}
                    {lookups.propertyTypes
                      .filter((c) => c.parent_type_id === t.id)
                      .map((c) => c.name)
                      .join(", ") || <span className="muted">no type 2 yet</span>}
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>
      {staff.role === "admin" && (
        <div className="panel" style={{ maxWidth: 640 }}>
          <h3>Add a property type</h3>
          <form action={createPropertyType} className="stack">
            <div className="fields">
              <label className="f">
                Category
                <select name="category" defaultValue="initial">
                  <option value="initial">Initial</option>
                  <option value="development">Development</option>
                </select>
              </label>
              <label className="f">
                Under (leave blank for a type 1)
                <select name="parent_type_id" defaultValue="">
                  <option value="">– (this is a type 1)</option>
                  {level1.map((t) => (
                    <option key={t.id} value={t.id}>
                      {label(t.category)}: {t.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="f">
                Name
                <input name="name" required />
              </label>
            </div>
            <p className="small muted">A type 2 takes the category of the type 1 it sits under.</p>
            <div>
              <button>Add type</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
