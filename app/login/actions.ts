"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { fail, str } from "@/lib/forms";

export async function signIn(fd: FormData) {
  const email = str(fd, "email");
  const password = str(fd, "password");
  if (!email || !password) fail("/login", "Enter your email and password.");
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    const msg = /confirm/i.test(error.message)
      ? "This login hasn't been confirmed yet. In Supabase, open Authentication > Users and confirm it."
      : /invalid/i.test(error.message)
        ? "That email and password did not match."
        : `Sign-in failed: ${error.message}`;
    fail("/login", msg);
  }
  redirect("/deals");
}

export async function sendMagicLink(fd: FormData) {
  const email = str(fd, "email");
  if (!email) fail("/login", "Enter your email.");
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: false, // invite-only: no new logins from this page
      emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/confirm`,
    },
  });
  if (error) fail("/login", "We couldn't send a link to that email. Ask an admin to invite you.");
  redirect("/login?ok=" + encodeURIComponent("Check your email for a sign-in link."));
}
