import Link from "next/link";
import { NavLink } from "@/components/NavLink";
import { requireStaff } from "@/lib/auth";
import { BRAND_NAME, LOGO_URL } from "@/lib/brand";

export default async function CrmLayout({ children }: { children: React.ReactNode }) {
  const staff = await requireStaff();
  return (
    <div className="shell">
      <aside className="sidebar">
        <Link href="/deals" className="brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={LOGO_URL} alt={BRAND_NAME} width={400} height={40} />
          <div className="sub">CRM</div>
        </Link>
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
