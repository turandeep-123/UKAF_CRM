import { notFound } from "next/navigation";
import { Flash, type SearchParams } from "@/components/Flash";
import { ProductConfigFields } from "@/components/ProductConfigFields";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { date, label, pct } from "@/lib/constants";
import { publishVersion, updateProduct } from "../actions";

export default async function ProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const staff = await requireStaff();
  const supabase = await createClient();
  const { data: product } = await supabase
    .from("product")
    .select("id, name, family, is_active, product_config(*)")
    .eq("id", id)
    .maybeSingle();
  if (!product) notFound();
  const configs = [...(product.product_config ?? [])].sort((a, b) => b.version - a.version);
  const isAdmin = staff.role === "admin";

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{product.name}</h1>
          <p className="muted">
            {product.family ?? "No family"} · {product.is_active ? "Active" : "Switched off"}
          </p>
        </div>
      </div>
      <Flash params={sp} />

      <h2>Versions</h2>
      <div className="table-wrap">
        <table className="list">
          <thead>
            <tr>
              <th>Version</th>
              <th>Effective from</th>
              <th>Max LTV</th>
              <th>Max LTGDV</th>
              <th>Fees</th>
              <th>Interest types</th>
              <th>Notes</th>
            </tr>
          </thead>
          <tbody>
            {configs.map((c) => (
              <tr key={c.id}>
                <td>v{c.version}</td>
                <td>{date(c.effective_from)}</td>
                <td>{pct(c.max_ltv_pct)}</td>
                <td>{pct(c.max_ltgdv_pct)}</td>
                <td>
                  {Object.entries((c.default_fees ?? {}) as Record<string, number>)
                    .map(([k, v]) => `${label(k.replace(/_pct$/, ""))} ${v}%`)
                    .join(", ") || "–"}
                </td>
                <td>{(c.allowed_interest_types ?? []).map(label).join(", ") || "–"}</td>
                <td>{c.notes ?? ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {isAdmin && (
        <div className="grid2">
          <div className="panel">
            <h2>Publish a new version</h2>
            <form action={publishVersion.bind(null, product.id)} className="stack">
              <ProductConfigFields config={configs[0]} />
              <div>
                <button>Publish version {(configs[0]?.version ?? 0) + 1}</button>
              </div>
            </form>
          </div>
          <div className="panel">
            <h2>Product details</h2>
            <form action={updateProduct.bind(null, product.id)} className="stack">
              <label className="f">
                Name
                <input name="name" defaultValue={product.name} required />
              </label>
              <label className="f">
                Family
                <input name="family" defaultValue={product.family ?? ""} />
              </label>
              <label className="check">
                <input type="checkbox" name="is_active" defaultChecked={product.is_active} /> Active (can be used on new
                deals)
              </label>
              <div>
                <button>Save</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
