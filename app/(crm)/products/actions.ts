"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";
import { bool, fail, num, str } from "@/lib/forms";

function configFields(fd: FormData) {
  const fees: Record<string, number> = {};
  for (const key of ["arrangement_fee_pct", "exit_fee_pct", "broker_fee_pct", "monthly_rate_pct"]) {
    const v = num(fd, key);
    if (v !== null) fees[key] = v;
  }
  return {
    effective_from: str(fd, "effective_from") ?? new Date().toISOString().slice(0, 10),
    max_ltv_pct: num(fd, "max_ltv_pct"),
    max_ltgdv_pct: num(fd, "max_ltgdv_pct"),
    allowed_interest_types: fd.getAll("allowed_interest_types").map(String),
    default_fees: fees,
    notes: str(fd, "notes"),
  };
}

export async function createProduct(fd: FormData) {
  await requireAdmin();
  const name = str(fd, "name");
  if (!name) fail("/products", "Give the product a name.");
  const supabase = await createClient();
  const { data: product, error } = await supabase
    .from("product")
    .insert({ name, family: str(fd, "family") })
    .select("id")
    .single();
  if (error || !product) fail("/products", error?.message ?? "Could not save the product.");
  const { error: cErr } = await supabase
    .from("product_config")
    .insert({ product_id: product.id, version: 1, ...configFields(fd) });
  if (cErr) fail(`/products/${product.id}`, cErr.message);
  revalidatePath("/products");
  redirect(`/products/${product.id}?ok=${encodeURIComponent("Product created.")}`);
}

export async function publishVersion(productId: string, fd: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const { data: latest } = await supabase
    .from("product_config")
    .select("version")
    .eq("product_id", productId)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  const version = (latest?.version ?? 0) + 1;
  const { error } = await supabase
    .from("product_config")
    .insert({ product_id: productId, version, ...configFields(fd) });
  if (error) fail(`/products/${productId}`, error.message);
  revalidatePath(`/products/${productId}`);
  redirect(`/products/${productId}?ok=${encodeURIComponent(`Version ${version} published.`)}`);
}

export async function updateProduct(productId: string, fd: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase
    .from("product")
    .update({ name: str(fd, "name"), family: str(fd, "family"), is_active: bool(fd, "is_active") })
    .eq("id", productId);
  if (error) fail(`/products/${productId}`, error.message);
  revalidatePath("/products");
  redirect(`/products/${productId}?ok=${encodeURIComponent("Saved.")}`);
}
