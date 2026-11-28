"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";
import { fail, str } from "@/lib/forms";

export async function createPropertyType(fd: FormData) {
  await requireAdmin();
  const name = str(fd, "name");
  const category = str(fd, "category") ?? "initial";
  const parent = str(fd, "parent_type_id");
  if (!name) fail("/properties", "Enter a type name.");
  const supabase = await createClient();
  let cat = category;
  if (parent) {
    // A type 2 always takes the category of the type 1 above it.
    const { data: p } = await supabase.from("property_type").select("category").eq("id", parent).single();
    cat = p?.category ?? category;
  }
  const { error } = await supabase
    .from("property_type")
    .insert({ name, category: cat, level: parent ? 2 : 1, parent_type_id: parent });
  if (error) fail("/properties", error.message);
  revalidatePath("/properties");
  redirect(`/properties?ok=${encodeURIComponent("Property type added.")}`);
}
