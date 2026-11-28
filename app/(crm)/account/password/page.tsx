import { redirect } from "next/navigation";
import { Flash, type SearchParams } from "@/components/Flash";
import { createClient } from "@/lib/supabase/server";
import { fail, str } from "@/lib/forms";

async function setPassword(fd: FormData) {
  "use server";
  const password = str(fd, "password");
  const confirm = str(fd, "confirm");
  if (!password || password.length < 10) fail("/account/password", "Use at least 10 characters.");
  if (password !== confirm) fail("/account/password", "The two passwords don't match.");
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) fail("/account/password", error.message);
  redirect("/deals?ok=" + encodeURIComponent("Password saved."));
}

export default async function PasswordPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Set your password</h1>
          <p className="muted">You can also sign in with an emailed link instead.</p>
        </div>
      </div>
      <Flash params={params} />
      <div className="panel" style={{ maxWidth: 420 }}>
        <form action={setPassword} className="stack">
          <label className="f">
            New password
            <input name="password" type="password" autoComplete="new-password" required minLength={10} />
          </label>
          <label className="f">
            Confirm password
            <input name="confirm" type="password" autoComplete="new-password" required />
          </label>
          <div>
            <button>Save password</button>
          </div>
        </form>
      </div>
    </>
  );
}
