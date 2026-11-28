"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/auth";
import { fail, str } from "@/lib/forms";

const fields = (fd: FormData) => ({
  firm: str(fd, "firm"),
  contact_name: str(fd, "contact_name"),
  contact_email: str(fd, "contact_email"),
  contact_phone: str(fd, "contact_phone"),
  fca_no: str(fd, "fca_no"),
  bdm_id: str(fd, "bdm_id"),
});

export async function createIntroducer(fd: FormData) {
  await requireStaff();
  const values = fields(fd);
  if (!values.firm) fail("/introducers", "Enter the firm name.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("introducer").insert(values).select("id").single();
  if (error || !data) fail("/introducers", error?.message ?? "Could not save.");
  revalidatePath("/introducers");
  redirect(`/introducers/${data.id}?ok=${encodeURIComponent("Introducer added.")}`);
}

export async function updateIntroducer(id: string, fd: FormData) {
  await requireStaff();
  const supabase = await createClient();
  const { error } = await supabase.from("introducer").update(fields(fd)).eq("id", id);
  if (error) fail(`/introducers/${id}`, error.message);
  revalidatePath(`/introducers/${id}`);
  redirect(`/introducers/${id}?ok=${encodeURIComponent("Saved.")}`);
}

export async function addIntroducerNote(id: string, fd: FormData) {
  const staff = await requireStaff();
  const body = str(fd, "body");
  if (!body) fail(`/introducers/${id}`, "Write a note first.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("activity")
    .insert({ introducer_id: id, body, activity_type: str(fd, "activity_type") ?? "note", created_by: staff.id });
  if (error) fail(`/introducers/${id}`, error.message);
  revalidatePath(`/introducers/${id}`);
  redirect(`/introducers/${id}`);
}
