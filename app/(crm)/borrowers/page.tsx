import Link from "next/link";
import { Flash, type SearchParams } from "@/components/Flash";
import { Select } from "@/components/Select";
import { createClient } from "@/lib/supabase/server";
import { getLookups } from "@/lib/lookups";
import { date, label } from "@/lib/constants";
import { addMember, createCompany, createGroup, endMembership } from "./actions";

export default async function BorrowersPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const supabase = await createClient();
  const [{ data: companies }, { data: groups }, lookups] = await Promise.all([
    supabase.from("company").select("id, name, entity_type, sic_code, companies_house_no, deal(id)").order("name"),
    supabase
      .from("borrower_group")
      .select(
        "id, group_name, lead:company!borrower_group_lead_company_id_fkey(name), bdm:staff(name), group_member(id, basis, valid_from, valid_to, company(id, name)), deal(id)",
      )
      .order("group_name"),
    getLookups(),
  ]);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Borrowers</h1>
          <p className="muted">Borrowing companies and the groups they belong to.</p>
        </div>
      </div>
      <Flash params={params} />

      <h2>Groups</h2>
      <div className="table-wrap">
        <table className="list">
          <thead>
            <tr>
              <th>Group</th>
              <th>Lead company</th>
              <th>BDM</th>
              <th>Members (current and past)</th>
              <th>Deals</th>
            </tr>
          </thead>
          <tbody>
            {(groups ?? []).map((g) => {
              const members = (g.group_member ?? []) as unknown as {
                id: string;
                basis: string;
                valid_from: string;
                valid_to: string | null;
                company: { id: string; name: string } | null;
              }[];
              return (
                <tr key={g.id}>
                  <td>
                    <Link href={`/deals?group=${g.id}`}>{g.group_name}</Link>
                  </td>
                  <td>{(g.lead as unknown as { name: string } | null)?.name ?? "–"}</td>
                  <td>{(g.bdm as unknown as { name: string } | null)?.name ?? "–"}</td>
                  <td>
                    {members.map((m) => (
                      <div key={m.id} className={m.valid_to ? "muted" : ""}>
                        {m.company?.name} · {label(m.basis)} · {date(m.valid_from)}
                        {m.valid_to ? ` to ${date(m.valid_to)}` : ""}
                        {!m.valid_to && (
                          <form action={endMembership.bind(null, m.id)} className="inline">
                            {" "}
                            <button className="secondary" style={{ padding: "0 6px", fontSize: 11 }}>
                              End
                            </button>
                          </form>
                        )}
                      </div>
                    ))}
                  </td>
                  <td>{(g.deal ?? []).length}</td>
                </tr>
              );
            })}
            {!groups?.length && (
              <tr>
                <td colSpan={5} className="muted">
                  No groups yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <h2>Companies</h2>
      <div className="table-wrap">
        <table className="list">
          <thead>
            <tr>
              <th>Company</th>
              <th>Entity type</th>
              <th>SIC code</th>
              <th>Companies House no.</th>
              <th>Deals</th>
            </tr>
          </thead>
          <tbody>
            {(companies ?? []).map((c) => (
              <tr key={c.id}>
                <td>
                  <Link href={`/deals?company=${c.id}`}>{c.name}</Link>
                </td>
                <td>{c.entity_type ?? "–"}</td>
                <td>{c.sic_code ?? "–"}</td>
                <td>{c.companies_house_no ?? "–"}</td>
                <td>{(c.deal ?? []).length}</td>
              </tr>
            ))}
            {!companies?.length && (
              <tr>
                <td colSpan={5} className="muted">
                  No companies yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="grid2">
        <div className="panel">
          <h2>Add a company</h2>
          <form action={createCompany} className="stack">
            <div className="fields">
              <label className="f">
                Name
                <input name="name" required />
              </label>
              <label className="f">
                Entity type
                <select name="entity_type" defaultValue="Ltd">
                  <option>Ltd</option>
                  <option>SPV Ltd</option>
                  <option>LLP</option>
                  <option>PLC</option>
                  <option>Sole trader</option>
                  <option>Partnership</option>
                  <option>Trust</option>
                  <option>Individual</option>
                </select>
              </label>
              <label className="f">
                SIC code
                <input name="sic_code" />
              </label>
              <label className="f">
                Companies House no.
                <input name="companies_house_no" />
              </label>
            </div>
            <div>
              <button>Add company</button>
            </div>
          </form>
        </div>
        <div className="panel">
          <h2>Add a group</h2>
          <form action={createGroup} className="stack">
            <div className="fields">
              <label className="f">
                Group name
                <input name="group_name" required />
              </label>
              <label className="f">
                Lead company
                <Select name="lead_company_id" options={lookups.companies} />
              </label>
              <label className="f">
                BDM
                <Select name="bdm_id" options={lookups.bdms} />
              </label>
            </div>
            <div>
              <button>Add group</button>
            </div>
          </form>
          <h3 style={{ marginTop: 18 }}>Add a company to a group</h3>
          <form action={addMember} className="stack">
            <div className="fields">
              <label className="f">
                Group
                <Select name="group_id" options={lookups.groups} required />
              </label>
              <label className="f">
                Company
                <Select name="company_id" options={lookups.companies} required />
              </label>
              <label className="f">
                Basis
                <select name="basis" defaultValue="ownership">
                  <option value="ownership">Ownership</option>
                  <option value="control">Control</option>
                </select>
              </label>
              <label className="f">
                From
                <input name="valid_from" type="date" />
              </label>
            </div>
            <div>
              <button>Add to group</button>
            </div>
          </form>
        </div>
      </div>
    </>
  );
}
