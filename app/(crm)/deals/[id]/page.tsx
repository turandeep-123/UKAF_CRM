import Link from "next/link";
import { notFound } from "next/navigation";
import { Flash, type SearchParams } from "@/components/Flash";
import { OwnerBadge, StatusBadge } from "@/components/Badges";
import { PropertyTypeSelects } from "@/components/PropertyTypeSelects";
import { Select } from "@/components/Select";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { currentConfigs, getLookups } from "@/lib/lookups";
import { APPROVAL_STATUSES, DEAL_STAGES, INTEREST_TYPES, OWNER_LABEL, date, gbp, label, nextStage, pct, stageLabel } from "@/lib/constants";
import {
  addActivity,
  addAdvance,
  addProperty,
  addValuation,
  completeTask,
  moveToNextStage,
  progressAdvance,
  reinstateDeal,
  removeDealProperty,
  setCommitteeApproval,
  setCreditApproval,
  setOwner,
  setStage,
  updateParties,
  updateTerms,
  uploadDocument,
  withdrawDeal,
} from "../actions";

const TABS = [
  ["terms", "Terms"],
  ["security", "Security"],
  ["advances", "Advances"],
  ["approvals", "Approvals"],
  ["parties", "Parties"],
  ["activity", "Activity"],
  ["documents", "Documents"],
  ["history", "History"],
] as const;

const DEAL_SELECT = `*,
  company(id, name, entity_type, companies_house_no),
  borrower_group(id, group_name),
  introducer(id, firm, contact_name, contact_email),
  bdm:staff!deal_bdm_id_fkey(id, name),
  credit_approver:staff!deal_credit_approver_id_fkey(name),
  borrower_solicitor:legal_firm!deal_borrower_solicitor_id_fkey(firm),
  lender_solicitor:legal_firm!deal_lender_solicitor_id_fkey(firm),
  product_config(id, version, effective_from, max_ltv_pct, max_ltgdv_pct, allowed_interest_types, default_fees, product(name))`;

// Supabase returns loosely typed rows without generated types.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = any;

export default async function DealPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const tab = typeof sp.tab === "string" && TABS.some(([t]) => t === sp.tab) ? sp.tab : "terms";
  const staff = await requireStaff();
  const supabase = await createClient();

  const [{ data: deal }, { data: live }, lookups] = await Promise.all([
    supabase.from("deal").select(DEAL_SELECT).eq("id", id).maybeSingle(),
    supabase.from("deal_live_ltv").select("*").eq("deal_id", id).maybeSingle(),
    getLookups(),
  ]);
  if (!deal) notFound();
  const d = deal as Row;
  const cfg = d.product_config as Row;
  const next = nextStage(d.deal_stage);
  const stageIndex = DEAL_STAGES.findIndex((s) => s.value === d.deal_stage);
  const borrower = d.company?.name ?? d.borrower_group?.group_name ?? "No borrower";

  const ltvBreach =
    cfg?.max_ltv_pct && live?.live_day_one_ltv && Number(live.live_day_one_ltv) > Number(cfg.max_ltv_pct);
  const ltgdvBreach =
    cfg?.max_ltgdv_pct && live?.live_ltgdv && Number(live.live_ltgdv) > Number(cfg.max_ltgdv_pct);

  return (
    <>
      <div className="page-head">
        <div>
          <div className="small muted">
            <Link href="/deals">Deals</Link> / {d.reference}
          </div>
          <h1>{borrower}</h1>
          <div className="actions">
            <strong>{stageLabel(d.deal_stage)}</strong>
            <OwnerBadge owner={d.owner} withdrawn={d.is_withdrawn} />
            <span className="muted">
              {gbp(d.day_one_advance)} day one · {cfg?.product?.name ?? "No product"}
              {cfg ? ` v${cfg.version}` : ""} · {d.introducer?.firm ?? "Direct"} · BDM {d.bdm?.name ?? "–"}
            </span>
          </div>
        </div>
        {!d.is_withdrawn ? (
          <div className="actions">
            {next && (
              <form action={moveToNextStage.bind(null, d.id)}>
                <button>Move to {stageLabel(next)}</button>
              </form>
            )}
            <form action={setOwner.bind(null, d.id, d.owner === "bdm" ? "credit" : "bdm")}>
              <button className="secondary">{d.owner === "bdm" ? "Send to Credit" : "Back to BDM"}</button>
            </form>
          </div>
        ) : (
          staff.role === "admin" && (
            <form action={reinstateDeal.bind(null, d.id)}>
              <button className="secondary">Reinstate deal</button>
            </form>
          )
        )}
      </div>
      <Flash params={sp} />

      {d.is_withdrawn && (
        <div className="flash error">
          Withdrawn {date(d.withdrawn_at)} at {stageLabel(d.deal_stage)}: {d.withdrawn_reason}
        </div>
      )}
      {(ltvBreach || ltgdvBreach) && (
        <div className="flash error">
          Over the product limit:{" "}
          {ltvBreach ? `live LTV ${pct(live?.live_day_one_ltv)} vs max ${pct(cfg.max_ltv_pct)}. ` : ""}
          {ltgdvBreach ? `live LTGDV ${pct(live?.live_ltgdv)} vs max ${pct(cfg.max_ltgdv_pct)}.` : ""}
        </div>
      )}

      <div className="stagebar">
        {DEAL_STAGES.map((s, i) => (
          <div key={s.value} className={i < stageIndex ? "done" : i === stageIndex ? "current" : ""}>
            {s.label}
          </div>
        ))}
      </div>

      <nav className="tabs">
        {TABS.map(([t, name]) => (
          <Link key={t} href={`/deals/${d.id}?tab=${t}`} className={tab === t ? "on" : ""}>
            {name}
          </Link>
        ))}
      </nav>

      {tab === "terms" && <TermsTab d={d} live={live} lookups={lookups} />}
      {tab === "security" && <SecurityTab d={d} live={live} lookups={lookups} />}
      {tab === "advances" && <AdvancesTab d={d} canApprove={["credit", "admin"].includes(staff.role)} />}
      {tab === "approvals" && <ApprovalsTab d={d} role={staff.role} />}
      {tab === "parties" && <PartiesTab d={d} lookups={lookups} />}
      {tab === "activity" && <ActivityTab d={d} lookups={lookups} />}
      {tab === "documents" && <DocumentsTab d={d} />}
      {tab === "history" && <HistoryTab d={d} />}

      {!d.is_withdrawn && (
        <div className="grid2" style={{ marginTop: 24 }}>
          <div className="panel">
            <h3>Set stage directly</h3>
            <form action={setStage.bind(null, d.id)} className="actions">
              <Select name="deal_stage" options={DEAL_STAGES} value={d.deal_stage} blank={false} />
              <button className="secondary">Set stage</button>
            </form>
          </div>
          <div className="panel">
            <h3>Withdraw this deal</h3>
            <form action={withdrawDeal.bind(null, d.id)} className="actions">
              <input name="withdrawn_reason" placeholder="Reason, e.g. borrower went elsewhere" required style={{ flex: 1 }} />
              <button className="danger">Withdraw</button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

type Lookups = Awaited<ReturnType<typeof getLookups>>;

function TermsTab({ d, live, lookups }: { d: Row; live: Row; lookups: Lookups }) {
  const configs = currentConfigs(lookups.products);
  const current = d.product_config as Row;
  // Keep the deal's own (possibly older) version selectable.
  const options =
    current && !configs.some((c) => c.id === current.id)
      ? [{ ...current, product_name: current.product?.name ?? "Product" }, ...configs]
      : configs;
  const frozen = d.credit_approval_status === "approved";
  return (
    <div className="grid2">
      <div className="panel">
        <h2>Terms</h2>
        <form action={updateTerms.bind(null, d.id)} className="stack">
          <div className="fields">
            <label className="f">
              Product version
              <select name="product_config_id" defaultValue={current?.id ?? ""}>
                <option value="">– Not chosen yet</option>
                {options.map((c: Row) => (
                  <option key={c.id} value={c.id}>
                    {c.product_name} v{c.version}
                  </option>
                ))}
              </select>
            </label>
            <label className="f">
              Interest type
              <Select name="interest_type" options={INTEREST_TYPES} value={d.interest_type} />
            </label>
            <label className="f">
              Day-one advance (£)
              <input name="day_one_advance" defaultValue={d.day_one_advance ?? ""} inputMode="decimal" />
            </label>
            <label className="f">
              Capitalised fees (£)
              <input name="capitalised_fees" defaultValue={d.capitalised_fees ?? ""} inputMode="decimal" />
            </label>
            <label className="f">
              Broker fee (£)
              <input name="broker_fee" defaultValue={d.broker_fee ?? ""} inputMode="decimal" />
            </label>
            <label className="f">
              Retained periods
              <input name="retained_periods" defaultValue={d.retained_periods ?? ""} inputMode="numeric" />
            </label>
            <label className="f">
              Rolled periods
              <input name="rolled_periods" defaultValue={d.rolled_periods ?? ""} inputMode="numeric" />
            </label>
            <label className="f">
              Submission date
              <input name="submission_date" type="date" defaultValue={d.submission_date ?? ""} />
            </label>
          </div>
          <label className="f">
            Notes
            <textarea name="notes" defaultValue={d.notes ?? ""} />
          </label>
          <div>
            <button>Save terms</button>
          </div>
        </form>
      </div>
      <div className="panel">
        <h2>Loan to value</h2>
        <dl className="kv">
          <dt>Live day-one LTV</dt>
          <dd>{pct(live?.live_day_one_ltv)}</dd>
          <dt>Live LTGDV</dt>
          <dd>{pct(live?.live_ltgdv)}</dd>
          <dt>Product max LTV / LTGDV</dt>
          <dd>
            {pct(current?.max_ltv_pct)} / {pct(current?.max_ltgdv_pct)}
          </dd>
          <dt>Day-one LTV at approval</dt>
          <dd>{frozen ? pct(d.day_one_ltv) : <span className="muted">Set when Credit approves</span>}</dd>
          <dt>LTGDV at approval</dt>
          <dd>{frozen ? pct(d.ltgdv) : <span className="muted">Set when Credit approves</span>}</dd>
          <dt>Total MV1 (initial)</dt>
          <dd>{gbp(live?.total_mv1)}</dd>
          <dt>Total GDV</dt>
          <dd>{gbp(live?.total_gdv)}</dd>
          <dt>Scheduled advances</dt>
          <dd>{gbp(live?.total_scheduled_advances)}</dd>
        </dl>
        <p className="small muted">
          Live LTV uses the latest valuation that counts on each property. LTGDV = (day-one advance + scheduled advances)
          ÷ total GDV.
        </p>
      </div>
    </div>
  );
}

async function SecurityTab({ d, live, lookups }: { d: Row; live: Row; lookups: Lookups }) {
  const supabase = await createClient();
  const { data: links } = await supabase
    .from("deal_property")
    .select(
      "id, role, charge_rank, property(id, address, postcode, title_no, t1:property_type!property_type_1_id_fkey(name), t2:property_type!property_type_2_id_fkey(name), valuation(id, value_type, valuation_date, gdv, mv1, mv2, mv3, counts_for_ltv, valuer(firm)))",
    )
    .eq("deal_id", d.id)
    .order("charge_rank");
  return (
    <>
      <p className="muted">
        Live day-one LTV {pct(live?.live_day_one_ltv)} · live LTGDV {pct(live?.live_ltgdv)}
      </p>
      {(links ?? []).map((l: Row) => {
        const p = l.property;
        const vals = [...(p.valuation ?? [])].sort((a: Row, b: Row) => (a.valuation_date < b.valuation_date ? 1 : -1));
        return (
          <div key={l.id} className="panel">
            <div className="page-head" style={{ marginBottom: 8 }}>
              <div>
                <h2 style={{ marginBottom: 2 }}>{p.address}</h2>
                <div className="muted small">
                  {[p.postcode, p.title_no && `Title ${p.title_no}`, [p.t1?.name, p.t2?.name].filter(Boolean).join(" → ")]
                    .filter(Boolean)
                    .join(" · ")}{" "}
                  · {label(l.role)} · charge rank {l.charge_rank}
                </div>
              </div>
              <form action={removeDealProperty.bind(null, d.id, l.id)}>
                <button className="danger">Remove from deal</button>
              </form>
            </div>
            <div className="table-wrap">
              <table className="list">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Type</th>
                    <th>Valuer</th>
                    <th>GDV</th>
                    <th>MV1</th>
                    <th>MV2</th>
                    <th>MV3</th>
                    <th>Counts for LTV</th>
                  </tr>
                </thead>
                <tbody>
                  {vals.map((v: Row) => (
                    <tr key={v.id}>
                      <td>{date(v.valuation_date)}</td>
                      <td>{label(v.value_type)}</td>
                      <td>{v.valuer?.firm ?? "–"}</td>
                      <td>{gbp(v.gdv)}</td>
                      <td>{gbp(v.mv1)}</td>
                      <td>{gbp(v.mv2)}</td>
                      <td>{gbp(v.mv3)}</td>
                      <td>{v.counts_for_ltv ? "Yes" : "No"}</td>
                    </tr>
                  ))}
                  {!vals.length && (
                    <tr>
                      <td colSpan={8} className="muted">
                        No valuations yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <details>
              <summary style={{ cursor: "pointer", fontWeight: 600 }}>Add a valuation</summary>
              <form action={addValuation.bind(null, d.id, p.id)} className="stack" style={{ marginTop: 10 }}>
                <div className="fields">
                  <label className="f">
                    Type
                    <select name="value_type" defaultValue="indicative">
                      <option value="indicative">Indicative</option>
                      <option value="rics">RICS</option>
                    </select>
                  </label>
                  <label className="f">
                    Valuer
                    <Select name="valuer_id" options={lookups.valuers} />
                  </label>
                  <label className="f">
                    Date
                    <input name="valuation_date" type="date" defaultValue={new Date().toISOString().slice(0, 10)} />
                  </label>
                  <label className="f">
                    GDV (£, required)
                    <input name="gdv" required inputMode="decimal" />
                  </label>
                  <label className="f">
                    MV1 (£, required)
                    <input name="mv1" required inputMode="decimal" />
                  </label>
                  <label className="f">
                    MV2 (£)
                    <input name="mv2" inputMode="decimal" />
                  </label>
                  <label className="f">
                    MV3 (£)
                    <input name="mv3" inputMode="decimal" />
                  </label>
                </div>
                <label className="check">
                  <input type="checkbox" name="counts_for_ltv" defaultChecked /> Counts for live LTV
                </label>
                <div>
                  <button>Add valuation</button>
                </div>
              </form>
            </details>
          </div>
        );
      })}
      <div className="panel">
        <h2>Add a property</h2>
        <form action={addProperty.bind(null, d.id)} className="stack">
          <div className="fields">
            <label className="f">
              Address
              <input name="address" />
            </label>
            <label className="f">
              Postcode
              <input name="postcode" />
            </label>
            <label className="f">
              Title no.
              <input name="title_no" />
            </label>
            <PropertyTypeSelects types={lookups.propertyTypes} />
            <label className="f">
              Role
              <select name="role" defaultValue="initial">
                <option value="initial">Initial</option>
                <option value="development">Development</option>
              </select>
            </label>
            <label className="f">
              Charge rank
              <input name="charge_rank" defaultValue={1} inputMode="numeric" />
            </label>
          </div>
          <div>
            <button>Add property</button>
          </div>
        </form>
      </div>
    </>
  );
}

async function AdvancesTab({ d, canApprove }: { d: Row; canApprove: boolean }) {
  const supabase = await createClient();
  const { data: advances } = await supabase
    .from("scheduled_advance")
    .select("*, approver:staff!scheduled_advance_approved_by_fkey(name)")
    .eq("deal_id", d.id)
    .order("advance_no");
  const total = (advances ?? []).reduce((s: number, a: Row) => s + Number(a.amount), 0);
  const nextLabel: Record<string, string> = { scheduled: "Mark requested", requested: "Approve", approved: "Mark drawn" };
  return (
    <>
      <div className="table-wrap">
        <table className="list">
          <thead>
            <tr>
              <th>No.</th>
              <th>Scheduled</th>
              <th>Amount</th>
              <th>Milestone</th>
              <th>Status</th>
              <th>Approved by</th>
              <th>Drawn</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {(advances ?? []).map((a: Row) => (
              <tr key={a.id}>
                <td>{a.advance_no}</td>
                <td>{date(a.scheduled_date)}</td>
                <td>{gbp(a.amount)}</td>
                <td>{a.milestone ?? "–"}</td>
                <td>
                  <StatusBadge status={a.status} />
                </td>
                <td>{a.approver?.name ?? "–"}</td>
                <td>{date(a.drawn_date)}</td>
                <td>
                  {nextLabel[a.status] && (a.status !== "requested" || canApprove) && (
                    <form action={progressAdvance.bind(null, d.id, a.id)}>
                      <button className="secondary">{nextLabel[a.status]}</button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
            {!advances?.length && (
              <tr>
                <td colSpan={8} className="muted">
                  No scheduled advances.
                </td>
              </tr>
            )}
          </tbody>
          {!!advances?.length && (
            <tfoot>
              <tr>
                <td></td>
                <td>
                  <strong>Total</strong>
                </td>
                <td>
                  <strong>{gbp(total)}</strong>
                </td>
                <td colSpan={5}></td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      <div className="panel" style={{ maxWidth: 720 }}>
        <h2>Schedule an advance</h2>
        <form action={addAdvance.bind(null, d.id)} className="stack">
          <div className="fields">
            <label className="f">
              Amount (£)
              <input name="amount" required inputMode="decimal" />
            </label>
            <label className="f">
              Scheduled date
              <input name="scheduled_date" type="date" />
            </label>
            <label className="f">
              Milestone / purpose
              <input name="milestone" />
            </label>
          </div>
          <div>
            <button>Add advance</button>
          </div>
        </form>
      </div>
    </>
  );
}

function ApprovalsTab({ d, role }: { d: Row; role: string }) {
  const canCredit = role === "credit" || role === "admin";
  const canCommittee = role === "committee" || role === "admin";
  const statusOptions = APPROVAL_STATUSES.map((s) => ({ value: s, label: label(s) }));
  return (
    <>
      <p className="muted">Both approvals are needed before the deal can move to Final Terms Issued.</p>
      <div className="grid2">
        <div className="panel">
          <h2>Credit approval</h2>
          <dl className="kv" style={{ marginBottom: 12 }}>
            <dt>Status</dt>
            <dd>
              <StatusBadge status={d.credit_approval_status} />
            </dd>
            <dt>Date</dt>
            <dd>{date(d.credit_approval_date)}</dd>
            <dt>Approver</dt>
            <dd>{d.credit_approver?.name ?? "–"}</dd>
          </dl>
          {canCredit ? (
            <form action={setCreditApproval.bind(null, d.id)} className="stack">
              <div className="fields">
                <label className="f">
                  Decision
                  <Select name="status" options={statusOptions} value={d.credit_approval_status} blank={false} />
                </label>
                <label className="f">
                  Date
                  <input name="date" type="date" defaultValue={d.credit_approval_date ?? ""} />
                </label>
              </div>
              <p className="small muted">Approving freezes the day-one LTV and LTGDV at today&apos;s live figures.</p>
              <div>
                <button>Save credit decision</button>
              </div>
            </form>
          ) : (
            <p className="small muted">Only Credit can record this.</p>
          )}
        </div>
        <div className="panel">
          <h2>Committee approval</h2>
          <dl className="kv" style={{ marginBottom: 12 }}>
            <dt>Status</dt>
            <dd>
              <StatusBadge status={d.committee_approval_status} />
            </dd>
            <dt>Date</dt>
            <dd>{date(d.committee_approval_date)}</dd>
            <dt>Comments</dt>
            <dd style={{ whiteSpace: "pre-wrap" }}>{d.committee_comments ?? "–"}</dd>
          </dl>
          {canCommittee ? (
            <form action={setCommitteeApproval.bind(null, d.id)} className="stack">
              <div className="fields">
                <label className="f">
                  Decision
                  <Select name="status" options={statusOptions} value={d.committee_approval_status} blank={false} />
                </label>
                <label className="f">
                  Date
                  <input name="date" type="date" defaultValue={d.committee_approval_date ?? ""} />
                </label>
              </div>
              <label className="f">
                Comments
                <textarea name="comments" defaultValue={d.committee_comments ?? ""} />
              </label>
              <div>
                <button>Save committee decision</button>
              </div>
            </form>
          ) : (
            <p className="small muted">Only Committee can record this.</p>
          )}
        </div>
      </div>
    </>
  );
}

function PartiesTab({ d, lookups }: { d: Row; lookups: Lookups }) {
  return (
    <div className="panel" style={{ maxWidth: 900 }}>
      <h2>Parties</h2>
      <form action={updateParties.bind(null, d.id)} className="stack">
        <div className="fields">
          <label className="f">
            Borrower company
            <Select name="borrower_company_id" options={lookups.companies} value={d.borrower_company_id} />
          </label>
          <label className="f">
            Borrower group
            <Select name="borrower_group_id" options={lookups.groups} value={d.borrower_group_id} />
          </label>
          <label className="f">
            Introducer
            <Select name="introducer_id" options={lookups.introducers} value={d.introducer_id} blank="– Direct" />
          </label>
          <label className="f">
            BDM
            <Select name="bdm_id" options={lookups.bdms} value={d.bdm_id} />
          </label>
          <label className="f">
            Borrower&apos;s solicitor
            <Select name="borrower_solicitor_id" options={lookups.legal} value={d.borrower_solicitor_id} />
          </label>
          <label className="f">
            Lender&apos;s solicitor
            <Select name="lender_solicitor_id" options={lookups.legal} value={d.lender_solicitor_id} />
          </label>
        </div>
        <div className="actions">
          <button>Save parties</button>
          <Link href="/borrowers" className="small">
            Add a company or group
          </Link>
          <Link href="/panels" className="small">
            Manage solicitors
          </Link>
        </div>
      </form>
      {d.introducer && (
        <p className="small muted" style={{ marginTop: 12 }}>
          Introducer contact: {[d.introducer.contact_name, d.introducer.contact_email].filter(Boolean).join(" · ") || "–"}
        </p>
      )}
    </div>
  );
}

async function ActivityTab({ d, lookups }: { d: Row; lookups: Lookups }) {
  const supabase = await createClient();
  const { data: items } = await supabase
    .from("activity")
    .select(
      "id, activity_type, body, due_at, done_at, created_at, author:staff!activity_created_by_fkey(name), assignee:staff!activity_assigned_to_fkey(name)",
    )
    .eq("deal_id", d.id)
    .order("created_at", { ascending: false });
  return (
    <div className="grid2">
      <div className="panel">
        <h2>Add a note or task</h2>
        <form action={addActivity.bind(null, d.id)} className="stack">
          <div className="fields">
            <label className="f">
              Type
              <select name="activity_type" defaultValue="note">
                <option value="note">Note</option>
                <option value="call">Call</option>
                <option value="email">Email</option>
                <option value="meeting">Meeting</option>
                <option value="task">Task</option>
              </select>
            </label>
            <label className="f">
              Due (tasks)
              <input name="due_at" type="datetime-local" />
            </label>
            <label className="f">
              Assign to
              <Select name="assigned_to" options={lookups.staff} />
            </label>
          </div>
          <textarea name="body" required placeholder="What happened, or what needs doing?" />
          <div>
            <button>Add</button>
          </div>
        </form>
      </div>
      <div className="panel">
        <h2>Timeline</h2>
        <ul className="timeline">
          {(items ?? []).map((a: Row) => (
            <li key={a.id}>
              <div className="small muted">
                {label(a.activity_type)} · {a.author?.name ?? "–"} · {date(a.created_at)}
                {a.activity_type === "task" &&
                  ` · due ${date(a.due_at)}${a.assignee ? ` · for ${a.assignee.name}` : ""}`}
              </div>
              <div style={{ whiteSpace: "pre-wrap", textDecoration: a.done_at ? "line-through" : undefined }}>{a.body}</div>
              {a.activity_type === "task" && !a.done_at && (
                <form action={completeTask.bind(null, d.id, a.id)}>
                  <button className="secondary" style={{ marginTop: 4, padding: "2px 8px", fontSize: 12 }}>
                    Mark done
                  </button>
                </form>
              )}
            </li>
          ))}
          {!items?.length && <li className="muted">Nothing yet.</li>}
        </ul>
      </div>
    </div>
  );
}

async function DocumentsTab({ d }: { d: Row }) {
  const supabase = await createClient();
  const { data: docs } = await supabase
    .from("document")
    .select("id, file_name, doc_type, created_at, uploader:staff!document_uploaded_by_fkey(name)")
    .eq("deal_id", d.id)
    .order("created_at", { ascending: false });
  return (
    <>
      <div className="table-wrap">
        <table className="list">
          <thead>
            <tr>
              <th>File</th>
              <th>Type</th>
              <th>Uploaded by</th>
              <th>Date</th>
            </tr>
          </thead>
          <tbody>
            {(docs ?? []).map((doc: Row) => (
              <tr key={doc.id}>
                <td>
                  <a href={`/deals/${d.id}/documents/${doc.id}`}>{doc.file_name}</a>
                </td>
                <td>{doc.doc_type ?? "–"}</td>
                <td>{doc.uploader?.name ?? "–"}</td>
                <td>{date(doc.created_at)}</td>
              </tr>
            ))}
            {!docs?.length && (
              <tr>
                <td colSpan={4} className="muted">
                  No documents yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="panel" style={{ maxWidth: 640 }}>
        <h2>Upload a document</h2>
        <form action={uploadDocument.bind(null, d.id)} className="stack">
          <div className="fields">
            <label className="f">
              File (up to 20 MB)
              <input name="file" type="file" required />
            </label>
            <label className="f">
              Type
              <select name="doc_type" defaultValue="Other">
                <option>Indicative terms</option>
                <option>Final terms</option>
                <option>Valuation report</option>
                <option>ID / KYC</option>
                <option>Legal</option>
                <option>Other</option>
              </select>
            </label>
          </div>
          <div>
            <button>Upload</button>
          </div>
        </form>
      </div>
    </>
  );
}

async function HistoryTab({ d }: { d: Row }) {
  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("deal_stage_history")
    .select("id, from_stage, to_stage, from_owner, to_owner, withdrawn, changed_at, by:staff(name)")
    .eq("deal_id", d.id)
    .order("changed_at", { ascending: false });
  const list = (rows ?? []) as Row[];
  return (
    <div className="table-wrap">
      <table className="list">
        <thead>
          <tr>
            <th>When</th>
            <th>Change</th>
            <th>By</th>
            <th>Time at previous step</th>
          </tr>
        </thead>
        <tbody>
          {list.map((h, i) => {
            const prev = list[i + 1];
            const days = prev
              ? Math.round((new Date(h.changed_at).getTime() - new Date(prev.changed_at).getTime()) / 86_400_000)
              : null;
            let change: string;
            if (!h.from_stage) change = `Created at ${stageLabel(h.to_stage)}, ${OWNER_LABEL[h.to_owner]}`;
            else if (prev && h.withdrawn !== prev.withdrawn) change = h.withdrawn ? "Withdrawn" : "Reinstated";
            else if (h.from_stage !== h.to_stage) change = `${stageLabel(h.from_stage)} → ${stageLabel(h.to_stage)}`;
            else if (h.from_owner !== h.to_owner) change = `${OWNER_LABEL[h.from_owner]} → ${OWNER_LABEL[h.to_owner]}`;
            else change = h.withdrawn ? "Withdrawn" : "Reinstated";
            return (
              <tr key={h.id}>
                <td>{new Date(h.changed_at).toLocaleString("en-GB")}</td>
                <td>{change}</td>
                <td>{h.by?.name ?? "–"}</td>
                <td>{days === null ? "–" : `${days} day${days === 1 ? "" : "s"}`}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
