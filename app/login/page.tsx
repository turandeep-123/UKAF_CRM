import { Flash, type SearchParams } from "@/components/Flash";
import { sendMagicLink, signIn } from "./actions";

export default async function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <h1>UKAF CRM</h1>
        <p className="muted">Sign in with the email your admin invited.</p>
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
