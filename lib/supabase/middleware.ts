import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PUBLIC_PATHS = ["/login", "/auth"];

/** Names of required settings that are missing or don't look right. */
export function missingSettings(): string[] {
  const problems: string[] = [];
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url) problems.push("NEXT_PUBLIC_SUPABASE_URL is not set");
  else if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(url.trim()))
    problems.push("NEXT_PUBLIC_SUPABASE_URL should look like https://abcdefgh.supabase.co (the Project URL, nothing after it)");
  if (!key) problems.push("NEXT_PUBLIC_SUPABASE_ANON_KEY is not set");
  return problems;
}

function setupPage(problems: string[]) {
  const items = problems.map((p) => `<li>${p}</li>`).join("");
  const html = `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>UKAF CRM setup</title>
<style>body{font:15px/1.5 system-ui,sans-serif;max-width:640px;margin:48px auto;padding:0 16px;color:#1b2330}code{background:#eef1f5;padding:1px 4px;border-radius:4px}</style></head>
<body><h1>UKAF CRM needs its Supabase settings</h1>
<p>The site is running, but it can't reach the database yet:</p><ul>${items}</ul>
<p>In Vercel, open the project, then <b>Settings &gt; Environment Variables</b>, add the values from Supabase <b>Project Settings &gt; API</b>, and then <b>redeploy</b> (Deployments &gt; the latest one &gt; Redeploy). Settings starting <code>NEXT_PUBLIC_</code> only take effect after a redeploy.</p>
</body></html>`;
  return new NextResponse(html, { status: 503, headers: { "content-type": "text/html; charset=utf-8" } });
}

export async function updateSession(request: NextRequest) {
  const problems = missingSettings();
  if (problems.length) return setupPage(problems);

  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!.trim(),
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!.trim(),
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  let user = null;
  try {
    ({
      data: { user },
    } = await supabase.auth.getUser());
  } catch (e) {
    // Supabase unreachable or the key is wrong: treat as signed out rather than crash every page.
    console.error("Supabase auth check failed", e);
  }

  const isPublic = PUBLIC_PATHS.some((p) => request.nextUrl.pathname.startsWith(p));
  if (!user && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return response;
}
