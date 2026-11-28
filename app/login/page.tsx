import { Flash, type SearchParams } from "@/components/Flash";
import { BRAND_NAME, LOGO_URL } from "@/lib/brand";
import { sendMagicLink, signIn } from "./actions";

export default async function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  return (
    <div className="auth-wrap">
      <div className="auth-card">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="logo" src={LOGO_URL} alt={BRAND_NAME} width={400} height={40} />
        <h1>CRM sign in</h1>
        <p className="muted">Use the email your admin invited.</p>
        <Flash params={params} />
        <form className="stack">
          <label className="f">
            Email
            <input name="email" type="email" autoComplete="email" required />
          </label>
          <label className="f">
            Password
            <input name="password" type="password" autoComplete="current-password" />
          </label>
          <div className="actions">
            <button formAction={signIn}>Sign in</button>
            <button formAction={sendMagicLink} className="secondary">
              Email me a link
            </button>
          </div>
        </form>
        <p className="small muted" style={{ marginTop: 16 }}>
          No account? Ask an admin to add you from the Staff screen.
        </p>
      </div>
    </div>
  );
}
