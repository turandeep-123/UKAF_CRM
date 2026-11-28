import { Flash, type SearchParams } from "@/components/Flash";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { STAFF_ROLES } from "@/lib/constants";
import { inviteStaff, updateStaff } from "./actions";

export default async function StaffPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  await requireAdmin();
  const supabase = await createClient();
  const { data: staff } = await supabase.from("staff").select("*").order("name");

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Staff</h1>
          <p className="muted">Only people added here can log in. Adding someone sends them an invite email.</p>
        </div>
      </div>
      <Flash params={params} />
      <div className="table-wrap">
        <table className="list">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Login</th>
              <th>Role and access</th>
            </tr>
          </thead>
          <tbody>
            {(staff ?? []).map((s) => (
              <tr key={s.id}>
                <td>{s.name}</td>
                <td>{s.email}</td>
                <td>
                  {s.auth_user_id ? (
                    <span className="badge ok">Accepted</span>
                  ) : (
                    <span className="badge neutral">Invited</span>
                  )}
                </td>
                <td>
                  <form action={updateStaff.bind(null, s.id)} className="actions">
                    <select name="role" defaultValue={s.role} style={{ width: "auto" }}>
                      {STAFF_ROLES.map((r) => (
                        <option key={r.value} value={r.value}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                    <label className="check">
                      <input type="checkbox" name="is_active" defaultChecked={s.is_active} /> Active
                    </label>
                    <button className="secondary">Save</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="panel" style={{ maxWidth: 640 }}>
        <h2>Invite someone</h2>
        <form action={inviteStaff} className="stack">
          <div className="fields">
            <label className="f">
              Name
              <input name="name" required />
            </label>
            <label className="f">
              Email
              <input name="email" type="email" required />
            </label>
            <label className="f">
              Role
              <select name="role" defaultValue="bdm">
                {STAFF_ROLES.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div>
            <button>Send invite</button>
          </div>
        </form>
      </div>
    </>
  );
}
