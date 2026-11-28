import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Staff = { id: string; name: string; email: string; role: "bdm" | "credit" | "committee" | "admin" };

/** The signed-in staff member, or null if this login has no active staff record. */
export const getStaff = cache(async (): Promise<Staff | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase
    .from("staff")
    .select("id, name, email, role")
    .eq("auth_user_id", user.id)
    .eq("is_active", true)
    .maybeSingle();
  return (data as Staff) ?? null;
});

export async function requireStaff(): Promise<Staff> {
  const staff = await getStaff();
  if (!staff) redirect("/login?error=" + encodeURIComponent("You're signed in, but this email has no active staff record yet. An admin needs to add it (or run supabase/first_admin.sql for the first admin)."));
  return staff;
}

export async function requireAdmin(): Promise<Staff> {
  const staff = await requireStaff();
  if (staff.role !== "admin") redirect("/deals?error=" + encodeURIComponent("Only an admin can do that."));
  return staff;
}
