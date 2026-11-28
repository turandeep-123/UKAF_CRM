import Link from "next/link";
import { Flash, type SearchParams } from "@/components/Flash";
import { OwnerBadge } from "@/components/Badges";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getLookups } from "@/lib/lookups";
import { DEAL_CARD_SELECT, borrowerName, type DealCard } from "@/lib/deals";
import { DEAL_STAGES, date, gbp, stageLabel } from "@/lib/constants";

type Params = Record<string, string | string[] | undefined>;
const one = (p: Params, k: string) => (typeof p[k] === "string" ? (p[k] as string) : undefined);

/** Builds a link that keeps the current filters but changes one. */
function withParam(p: Params, key: string, value: string | undefined) {
  const next = new URLSearchParams();
  for (const [k, v] of Object.entries(p)) if (typeof v === "string" && k !== "ok" && k !== "error") next.set(k, v);
  if (value === undefined) next.delete(key);
  else next.set(key, value);
  const s = next.toString();
  return s ? `/deals?${s}` : "/deals";
}

export default async function DealsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const staff = await requireStaff();
  const owner = one(params, "owner");
  const mine = one(params, "mine") === "1";
  const showWithdrawn = one(params, "withdrawn") === "1";
  const product = one(params, "product");
  const introducer = one(params, "introducer");
  const company = one(params, "company");
  const group = one(params, "group");
  const view = one(params, "view") === "table" ? "table" : "board";

  const supabase = await createClient();
  const select = product ? DEAL_CARD_SELECT.replace("product_config(", "product_config!inner(product_id, ") : DEAL_CARD_SELECT;
  let query = supabase.from("deal").select(select).order("created_at", { ascending: false });
  if (owner === "bdm" || owner === "credit") query = query.eq("owner", owner);
  if (mine) query = query.or(`bdm_id.eq.${staff.id},credit_approver_id.eq.${staff.id}`);
  if (!showWithdrawn) query = query.eq("is_withdrawn", false);
  if (product) query = query.eq("product_config.product_id", product);
  if (introducer) query = query.eq("introducer_id", introducer);
  if (company) query = query.eq("borrower_company_id", company);
  if (group) query = query.eq("borrower_group_id", group);

  const [{ data, error }, lookups] = await Promise.all([query, getLookups()]);
  const deals = (data ?? []) as unknown as DealCard[];

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Deals</h1>
          <p className="muted">
            {deals.length} deal{deals.length === 1 ? "" : "s"} ·{" "}
            {gbp(deals.filter((d) => !d.is_withdrawn).reduce((s, d) => s + Number(d.day_one_advance ?? 0), 0))} day-one
            advances
          </p>
        </div>
        <div className="actions">
          <Link className={`chip ${view === "board" ? "on" : ""}`} href={withParam(params, "view", undefined)}>
            Board
          </Link>
          <Link className={`chip ${view === "table" ? "on" : ""}`} href={withParam(params, "view", "table")}>
            Table
          </Link>
          <Link className="btn" href="/deals/new">
            + New deal
          </Link>
        </div>
      </div>
      <Flash params={error ? { error: error.message } : params} />

      <div className="filters">
        <Link className={`chip ${!owner ? "on" : ""}`} href={withParam(params, "owner", undefined)}>
          Everyone
        </Link>
        <Link className={`chip ${owner === "bdm" ? "on" : ""}`} href={withParam(params, "owner", "bdm")}>
          With BDM
        </Link>
        <Link className={`chip ${owner === "credit" ? "on" : ""}`} href={withParam(params, "owner", "credit")}>
          With Credit
        </Link>
        <Link className={`chip ${mine ? "on" : ""}`} href={withParam(params, "mine", mine ? undefined : "1")}>
          My deals
        </Link>
        <Link
          className={`chip ${showWithdrawn ? "on" : ""}`}
          href={withParam(params, "withdrawn", showWithdrawn ? undefined : "1")}
        >
          Show withdrawn
        </Link>
        <form className="actions" action="/deals">
          {Object.entries(params)
            .filter(([k, v]) => typeof v === "string" && !["product", "introducer", "ok", "error"].includes(k))
            .map(([k, v]) => (
              <input key={k} type="hidden" name={k} value={v as string} />
            ))}
          <select name="product" defaultValue={product ?? ""} style={{ width: "auto" }}>
            <option value="">All products</option>
            {lookups.products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <select name="introducer" defaultValue={introducer ?? ""} style={{ width: "auto", maxWidth: 220 }}>
            <option value="">All introducers</option>
            {lookups.introducers.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
              </option>
            ))}
          </select>
          <button className="secondary">Filter</button>
        </form>
        {(company || group) && (
          <Link className="chip on" href={withParam({ ...params, group: undefined }, "company", undefined)}>
            Borrower filter ×
          </Link>
        )}
      </div>

      {view === "board" ? (
        <div className="board">
          {DEAL_STAGES.map((stage) => {
            const inStage = deals.filter((d) => d.deal_stage === stage.value);
            const total = inStage.filter((d) => !d.is_withdrawn).reduce((s, d) => s + Number(d.day_one_advance ?? 0), 0);
            return (
              <div key={stage.value} className="column">
                <div className="column-head">
                  <span>{stage.label}</span>
                  <span className="muted">{inStage.length}</span>
                </div>
                <div className="column-total">{gbp(total)}</div>
                {inStage.map((d) => (
                  <Link key={d.id} href={`/deals/${d.id}`} className={`card${d.is_withdrawn ? " withdrawn" : ""}`}>
                    <div className="ref">
                      {d.reference}
                      {d.product_config?.product?.name ? ` · ${d.product_config.product.name}` : ""}
                    </div>
                    <div className="who">{borrowerName(d)}</div>
                    <div className="row">
                      <span>{gbp(d.day_one_advance)}</span>
                      <OwnerBadge owner={d.owner} withdrawn={d.is_withdrawn} />
                    </div>
                    <div className="row muted">
                      <span>{d.introducer?.firm ?? "Direct"}</span>
                      <span>{d.bdm?.name ?? ""}</span>
                    </div>
                  </Link>
                ))}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="table-wrap">
          <table className="list">
            <thead>
              <tr>
                <th>Reference</th>
                <th>Borrower</th>
                <th>Stage</th>
                <th>Owner</th>
                <th>Day-one advance</th>
                <th>Product</th>
                <th>Introducer</th>
                <th>BDM</th>
                <th>Submitted</th>
              </tr>
            </thead>
            <tbody>
              {deals.map((d) => (
                <tr key={d.id}>
                  <td>
                    <Link href={`/deals/${d.id}`}>{d.reference}</Link>
                  </td>
                  <td>{borrowerName(d)}</td>
                  <td>{stageLabel(d.deal_stage)}</td>
                  <td>
                    <OwnerBadge owner={d.owner} withdrawn={d.is_withdrawn} />
                  </td>
                  <td>{gbp(d.day_one_advance)}</td>
                  <td>
                    {d.product_config?.product?.name ?? "–"}
                    {d.product_config ? ` v${d.product_config.version}` : ""}
                  </td>
                  <td>{d.introducer?.firm ?? "Direct"}</td>
                  <td>{d.bdm?.name ?? "–"}</td>
                  <td>{date(d.submission_date)}</td>
                </tr>
              ))}
              {!deals.length && (
                <tr>
                  <td colSpan={9} className="muted">
                    No deals match these filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
