import Link from "next/link";
import { NavLink } from "@/components/NavLink";
import { requireStaff } from "@/lib/auth";

export default async function CrmLayout({ children }: { children: React.ReactNode }) {
  const staff = await requireStaff();
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">UKAF CRM</div>
        <Link href="/deals/new" className="new-deal">
          + New deal
        </Link>
        <div className="section">Set-up</div>
        <NavLink href="/products">Product Configuration</NavLink>
        <div className="section">Pipeline</div>
        <NavLink href="/introducers">Introducers</NavLink>
        <NavLink href="/deals">Deals</NavLink>
        <div className="section">Records</div>
        <NavLink href="/borrowers">Borrowers</NavLink>
        <NavLink href="/properties">Properties</NavLink>
        <NavLink href="/panels">Panels</NavLink>
        {staff.role === "admin" && <NavLink href="/staff">Staff</NavLink>}
        <div className="me">
          <div>{staff.name}</div>
          <div className="muted">{staff.role.toUpperCase()}</div>
          <div className="actions" style={{ marginTop: 6 }}>
            <Link href="/account/password" style={{ color: "#8da0b6" }}>
              Password
            </Link>
            <form action="/auth/signout" method="post" className="inline">
              <button>Sign out</button>
            </form>
          </div>
        </div>
      </aside>
      <main className="main">{children}</main>
    </div>
  );
}
