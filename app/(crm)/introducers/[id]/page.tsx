import Link from "next/link";
import { notFound } from "next/navigation";
import { Flash, type SearchParams } from "@/components/Flash";
import { IntroducerFields } from "@/components/IntroducerFields";
import { OwnerBadge } from "@/components/Badges";
import { createClient } from "@/lib/supabase/server";
import { getLookups } from "@/lib/lookups";
import { date, gbp, label, stageLabel } from "@/lib/constants";
import { addIntroducerNote, updateIntroducer } from "../actions";

export default async function IntroducerPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const supabase = await createClient();
  const [{ data: intro }, { data: deals }, { data: notes }, lookups] = await Promise.all([
    supabase.from("introducer").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("deal")
      .select("id, reference, deal_stage, owner, is_withdrawn, day_one_advance, company(name), borrower_group(group_name)")
      .eq("introducer_id", id)
      .order("created_at", { ascending: false }),
    supabase
      .from("activity")
      .select("id, activity_type, body, created_at, author:staff!activity_created_by_fkey(name)")
      .eq("introducer_id", id)
      .order("created_at", { ascending: false }),
    getLookups(),
  ]);
  if (!intro) notFound();

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{intro.firm}</h1>
          <p className="muted">{[intro.contact_name, intro.contact_email, intro.contact_phone].filter(Boolean).join(" · ")}</p>
        </div>
        <Link className="btn" href={`/deals/new?introducer=${intro.id}`}>
          + New deal from {intro.firm}
        </Link>
      </div>
      <Flash params={sp} />

      <h2>Deals</h2>
      <div className="table-wrap">
        <table className="list">
          <thead>
            <tr>
              <th>Reference</th>
              <th>Borrower</th>
              <th>Stage</th>
              <th>Owner</th>
              <th>Day-one advance</th>
            </tr>
          </thead>
          <tbody>
            {(deals ?? []).map((d) => {
              const company = d.company as unknown as { name: string } | null;
              const group = d.borrower_group as unknown as { group_name: string } | null;
              return (
                <tr key={d.id}>
                  <td>
                    <Link href={`/deals/${d.id}`}>{d.reference}</Link>
                  </td>
                  <td>{company?.name ?? group?.group_name ?? "–"}</td>
                  <td>{stageLabel(d.deal_stage)}</td>
                  <td>
                    <OwnerBadge owner={d.owner} withdrawn={d.is_withdrawn} />
                  </td>
                  <td>{gbp(d.day_one_advance)}</td>
                </tr>
              );
            })}
            {!deals?.length && (
              <tr>
                <td colSpan={5} className="muted">
                  No deals from this introducer yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="grid2">
        <div className="panel">
          <h2>Details</h2>
          <form action={updateIntroducer.bind(null, intro.id)} className="stack">
            <IntroducerFields bdms={lookups.bdms} value={intro} />
            <div>
              <button>Save</button>
            </div>
          </form>
        </div>
        <div className="panel">
          <h2>Notes</h2>
          <form action={addIntroducerNote.bind(null, intro.id)} className="stack">
            <select name="activity_type" defaultValue="note">
              <option value="note">Note</option>
              <option value="call">Call</option>
              <option value="email">Email</option>
              <option value="meeting">Meeting</option>
            </select>
            <textarea name="body" placeholder="What happened?" required />
            <div>
              <button>Add note</button>
            </div>
          </form>
          <ul className="timeline">
            {(notes ?? []).map((n) => (
              <li key={n.id}>
                <div className="small muted">
                  {label(n.activity_type)} · {(n.author as unknown as { name: string } | null)?.name ?? "–"} ·{" "}
                  {date(n.created_at)}
                </div>
                <div style={{ whiteSpace: "pre-wrap" }}>{n.body}</div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </>
  );
}
