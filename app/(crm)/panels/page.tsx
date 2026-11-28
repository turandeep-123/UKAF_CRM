import { Flash, type SearchParams } from "@/components/Flash";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { label } from "@/lib/constants";
import { createLegalFirm, createValuer, setPanelStatus } from "./actions";

const STATUSES = ["on_panel", "probation", "suspended", "off_panel"];

function StatusCell({ table, id, status, isAdmin }: { table: "legal_firm" | "valuer"; id: string; status: string; isAdmin: boolean }) {
  if (!isAdmin) return <>{label(status)}</>;
  return (
    <form action={setPanelStatus.bind(null, table, id)} className="actions">
      <select name="panel_status" defaultValue={status} style={{ width: "auto" }}>
        {STATUSES.map((s) => (
          <option key={s} value={s}>
            {label(s)}
          </option>
        ))}
      </select>
      <button className="secondary">Set</button>
    </form>
  );
}

export default async function PanelsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const staff = await requireStaff();
  const isAdmin = staff.role === "admin";
  const supabase = await createClient();
  const [{ data: legal }, { data: valuers }] = await Promise.all([
    supabase.from("legal_firm").select("*").order("firm"),
    supabase.from("valuer").select("*").order("firm"),
  ]);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Panels</h1>
          <p className="muted">Solicitors and valuers. Only an admin can change the panels.</p>
        </div>
      </div>
      <Flash params={params} />
      <div className="grid2">
        <div>
          <h2>Legal firms</h2>
          <div className="table-wrap">
            <table className="list">
              <thead>
                <tr>
                  <th>Firm</th>
                  <th>Contact</th>
                  <th>Panel status</th>
                </tr>
              </thead>
              <tbody>
                {(legal ?? []).map((l) => (
                  <tr key={l.id}>
                    <td>{l.firm}</td>
                    <td>
                      {l.contact_name ?? "–"}
                      {l.contact_email && <div className="small muted">{l.contact_email}</div>}
                    </td>
                    <td>
                      <StatusCell table="legal_firm" id={l.id} status={l.panel_status} isAdmin={isAdmin} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {isAdmin && (
            <div className="panel">
              <h3>Add a legal firm</h3>
              <form action={createLegalFirm} className="stack">
                <div className="fields">
                  <label className="f">
                    Firm
                    <input name="firm" required />
                  </label>
                  <label className="f">
                    Contact name
                    <input name="contact_name" />
                  </label>
                  <label className="f">
                    Contact email
                    <input name="contact_email" type="email" />
                  </label>
                </div>
                <div>
                  <button>Add legal firm</button>
                </div>
              </form>
            </div>
          )}
        </div>
        <div>
          <h2>Valuers</h2>
          <div className="table-wrap">
            <table className="list">
              <thead>
                <tr>
                  <th>Firm</th>
                  <th>RICS reg no.</th>
                  <th>Panel status</th>
                </tr>
              </thead>
              <tbody>
                {(valuers ?? []).map((v) => (
                  <tr key={v.id}>
                    <td>{v.firm}</td>
                    <td>{v.rics_reg_no ?? "–"}</td>
                    <td>
                      <StatusCell table="valuer" id={v.id} status={v.panel_status} isAdmin={isAdmin} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {isAdmin && (
            <div className="panel">
              <h3>Add a valuer</h3>
              <form action={createValuer} className="stack">
                <div className="fields">
                  <label className="f">
                    Firm
                    <input name="firm" required />
                  </label>
                  <label className="f">
                    RICS reg no.
                    <input name="rics_reg_no" />
                  </label>
                </div>
                <div>
                  <button>Add valuer</button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
