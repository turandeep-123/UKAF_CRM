import Link from "next/link";
import { Flash, type SearchParams } from "@/components/Flash";
import { IntroducerFields } from "@/components/IntroducerFields";
import { createClient } from "@/lib/supabase/server";
import { getLookups } from "@/lib/lookups";
import { gbp } from "@/lib/constants";
import { createIntroducer } from "./actions";

export default async function IntroducersPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const supabase = await createClient();
  let query = supabase
    .from("introducer")
    .select("id, firm, contact_name, contact_email, fca_no, bdm:staff!introducer_bdm_id_fkey(name), deal(id, deal_stage, is_withdrawn, day_one_advance)")
    .order("firm");
  if (q) query = query.or(`firm.ilike.%${q.replace(/[%,()]/g, "")}%,contact_name.ilike.%${q.replace(/[%,()]/g, "")}%`);
  const [{ data: introducers, error }, lookups] = await Promise.all([query, getLookups()]);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Introducers</h1>
          <p className="muted">Brokers and introducer firms, with the deals they have sent.</p>
        </div>
        <form className="actions">
          <input name="q" placeholder="Search firm or contact" defaultValue={q} style={{ width: 240 }} />
          <button className="secondary">Search</button>
        </form>
      </div>
      <Flash params={error ? { error: error.message } : params} />
      <div className="table-wrap">
        <table className="list">
          <thead>
            <tr>
              <th>Firm</th>
              <th>Contact</th>
              <th>FCA no.</th>
              <th>BDM</th>
              <th>Live deals</th>
              <th>Drawn</th>
              <th>Total drawn (day one)</th>
            </tr>
          </thead>
          <tbody>
            {(introducers ?? []).map((i) => {
              const deals = (i.deal ?? []) as { deal_stage: string; is_withdrawn: boolean; day_one_advance: number | null }[];
              const drawn = deals.filter((d) => d.deal_stage === "signed_and_drawn" && !d.is_withdrawn);
              const live = deals.filter((d) => d.deal_stage !== "signed_and_drawn" && !d.is_withdrawn);
              const bdm = i.bdm as unknown as { name: string } | null;
              return (
                <tr key={i.id}>
                  <td>
                    <Link href={`/introducers/${i.id}`}>{i.firm}</Link>
                  </td>
                  <td>
                    {i.contact_name ?? "–"}
                    {i.contact_email && <div className="small muted">{i.contact_email}</div>}
                  </td>
                  <td>{i.fca_no ?? "–"}</td>
                  <td>{bdm?.name ?? "–"}</td>
                  <td>{live.length}</td>
                  <td>{drawn.length}</td>
                  <td>{gbp(drawn.reduce((s, d) => s + Number(d.day_one_advance ?? 0), 0))}</td>
                </tr>
              );
            })}
            {!introducers?.length && (
              <tr>
                <td colSpan={7} className="muted">
                  No introducers yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="panel">
        <h2>Add an introducer</h2>
        <form action={createIntroducer} className="stack">
          <IntroducerFields bdms={lookups.bdms} />
          <div>
            <button>Add introducer</button>
          </div>
        </form>
      </div>
    </>
  );
}
