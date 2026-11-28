"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";
import { fail, str } from "@/lib/forms";

export async function createLegalFirm(fd: FormData) {
  await requireAdmin();
  const firm = str(fd, "firm");
  if (!firm) fail("/panels", "Enter the firm name.");
  const supabase = await createClient();
  const { error } = await supabase.from("legal_firm").insert({
    firm,
    contact_name: str(fd, "contact_name"),
    contact_email: str(fd, "contact_email"),
    panel_status: str(fd, "panel_status") ?? "on_panel",
  });
  if (error) fail("/panels", error.message);
  revalidatePath("/panels");
  redirect(`/panels?ok=${encodeURIComponent("Legal firm added.")}`);
}

export async function createValuer(fd: FormData) {
  await requireAdmin();
  const firm = str(fd, "firm");
  if (!firm) fail("/panels", "Enter the firm name.");
  const supabase = await createClient();
  const { error } = await supabase.from("valuer").insert({
    firm,
    rics_reg_no: str(fd, "rics_reg_no"),
    panel_status: str(fd, "panel_status") ?? "on_panel",
  });
  if (error) fail("/panels", error.message);
  revalidatePath("/panels");
  redirect(`/panels?ok=${encodeURIComponent("Valuer added.")}`);
}

export async function setPanelStatus(table: "legal_firm" | "valuer", id: string, fd: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from(table).update({ panel_status: str(fd, "panel_status") }).eq("id", id);
  if (error) fail("/panels", error.message);
  revalidatePath("/panels");
  redirect("/panels");
}
