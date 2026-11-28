import Link from "next/link";
import { Flash, type SearchParams } from "@/components/Flash";
import { ProductConfigFields } from "@/components/ProductConfigFields";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { date, label, pct } from "@/lib/constants";
import { createProduct } from "./actions";

export default async function ProductsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const staff = await requireStaff();
  const supabase = await createClient();
  const { data: products } = await supabase
    .from("product")
    .select("id, name, family, is_active, product_config(id, version, effective_from, max_ltv_pct, max_ltgdv_pct, allowed_interest_types, default_fees)")
    .order("name");

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Product Configuration</h1>
          <p className="muted">Each change is a new dated version. Deals keep the version they were priced on.</p>
        </div>
      </div>
      <Flash params={params} />
      <div className="table-wrap">
        <table className="list">
          <thead>
            <tr>
              <th>Product</th>
              <th>Family</th>
              <th>Version</th>
              <th>Max LTV</th>
              <th>Max LTGDV</th>
              <th>Monthly rate</th>
              <th>Interest types</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {(products ?? []).map((p) => {
              const configs = [...(p.product_config ?? [])].sort((a, b) => b.version - a.version);
              const c = configs[0];
              const fees = (c?.default_fees ?? {}) as Record<string, number>;
              return (
                <tr key={p.id}>
                  <td>
                    <Link href={`/products/${p.id}`}>{p.name}</Link>
                  </td>
                  <td>{p.family ?? "–"}</td>
                  <td>{c ? `v${c.version} from ${date(c.effective_from)}` : "–"}</td>
                  <td>{pct(c?.max_ltv_pct)}</td>
                  <td>{pct(c?.max_ltgdv_pct)}</td>
                  <td>{pct(fees.monthly_rate_pct)}</td>
                  <td>{(c?.allowed_interest_types ?? []).map(label).join(", ") || "–"}</td>
                  <td>
                    <span className={`badge ${p.is_active ? "ok" : "neutral"}`}>{p.is_active ? "Active" : "Off"}</span>
                  </td>
                </tr>
              );
            })}
            {!products?.length && (
              <tr>
                <td colSpan={8} className="muted">
                  No products yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {staff.role === "admin" ? (
        <div className="panel">
          <h2>Add a product</h2>
          <form action={createProduct} className="stack">
            <div className="fields">
              <label className="f">
                Name
                <input name="name" required placeholder="e.g. Residential bridge" />
              </label>
              <label className="f">
                Family
                <input name="family" placeholder="e.g. Bridging, Development" />
              </label>
            </div>
            <ProductConfigFields />
            <div>
              <button>Create product</button>
            </div>
          </form>
        </div>
      ) : (
        <p className="muted small">Only an admin can add or change products.</p>
      )}
    </>
  );
}
