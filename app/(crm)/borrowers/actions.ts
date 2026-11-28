"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/auth";
import { fail, str } from "@/lib/forms";

const done = (msg: string): never => {
  revalidatePath("/borrowers");
  redirect(`/borrowers?ok=${encodeURIComponent(msg)}`);
};

export async function createCompany(fd: FormData) {
  await requireStaff();
  const name = str(fd, "name");
  if (!name) fail("/borrowers", "Enter the company name.");
  const supabase = await createClient();
  const { error } = await supabase.from("company").insert({
    name,
    entity_type: str(fd, "entity_type"),
    sic_code: str(fd, "sic_code"),
    companies_house_no: str(fd, "companies_house_no"),
  });
  if (error) fail("/borrowers", error.message);
  done("Company added.");
}

export async function createGroup(fd: FormData) {
  await requireStaff();
  const group_name = str(fd, "group_name");
  if (!group_name) fail("/borrowers", "Enter the group name.");
  const supabase = await createClient();
  const lead = str(fd, "lead_company_id");
  const { data, error } = await supabase
    .from("borrower_group")
    .insert({ group_name, lead_company_id: lead, bdm_id: str(fd, "bdm_id") })
    .select("id")
    .single();
  if (error || !data) fail("/borrowers", error?.message ?? "Could not save.");
  if (lead) await supabase.from("group_member").insert({ group_id: data.id, company_id: lead, basis: "control" });
  done("Group added.");
}

export async function addMember(fd: FormData) {
  await requireStaff();
  const group_id = str(fd, "group_id");
  const company_id = str(fd, "company_id");
  if (!group_id || !company_id) fail("/borrowers", "Pick a group and a company.");
  const supabase = await createClient();
  const { error } = await supabase.from("group_member").insert({
    group_id,
    company_id,
    basis: str(fd, "basis") ?? "ownership",
    valid_from: str(fd, "valid_from") ?? undefined,
  });
  if (error) fail("/borrowers", error.message);
  done("Company added to group.");
}

export async function endMembership(id: string) {
  await requireStaff();
  const supabase = await createClient();
  const { error } = await supabase
    .from("group_member")
    .update({ valid_to: new Date().toISOString().slice(0, 10) })
    .eq("id", id);
  if (error) fail("/borrowers", error.message);
  done("Membership ended today.");
}
