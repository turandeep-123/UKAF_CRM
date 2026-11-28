"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/auth";
import { bool, fail, str } from "@/lib/forms";

export async function inviteStaff(fd: FormData) {
  await requireAdmin();
  const name = str(fd, "name");
  const email = str(fd, "email")?.toLowerCase();
  const role = str(fd, "role") ?? "bdm";
  if (!name || !email) fail("/staff", "Enter a name and email.");

  // 1. The staff record decides what the person can do.
  const supabase = await createClient();
  const { error } = await supabase.from("staff").upsert({ name, email, role, is_active: true }, { onConflict: "email" });
  if (error) fail("/staff", error.message);

  // 2. Send the invite. Accepting it creates their login, which the database links to the staff record.
  const admin = createAdminClient();
  const { error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
    redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/confirm?next=/account/password`,
    data: { name },
  });
  if (inviteError) {
    fail("/staff", `Saved ${name}, but the invite email failed: ${inviteError.message}`);
  }
  revalidatePath("/staff");
  redirect(`/staff?ok=${encodeURIComponent(`Invite sent to ${email}.`)}`);
}

export async function updateStaff(id: string, fd: FormData) {
  const me = await requireAdmin();
  const supabase = await createClient();
  const isActive = bool(fd, "is_active");
  const role = str(fd, "role");
  if (id === me.id && (!isActive || role !== "admin")) {
    fail("/staff", "You can't remove your own admin access.");
  }
  const { error } = await supabase.from("staff").update({ role, is_active: isActive }).eq("id", id);
  if (error) fail("/staff", error.message);
  revalidatePath("/staff");
  redirect(`/staff?ok=${encodeURIComponent("Saved.")}`);
}
