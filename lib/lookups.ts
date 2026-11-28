import { createClient } from "@/lib/supabase/server";

export type Option = { id: string; name: string };

/** Small lists used to fill dropdowns. */
export async function getLookups() {
  const supabase = await createClient();
  const [staff, introducers, companies, groups, legal, valuers, products, types] = await Promise.all([
    supabase.from("staff").select("id, name, role").eq("is_active", true).order("name"),
    supabase.from("introducer").select("id, firm, contact_name").order("firm"),
    supabase.from("company").select("id, name").order("name"),
    supabase.from("borrower_group").select("id, group_name").order("group_name"),
    supabase.from("legal_firm").select("id, firm").order("firm"),
    supabase.from("valuer").select("id, firm").order("firm"),
    supabase
      .from("product")
      .select("id, name, is_active, product_config(id, version, effective_from, max_ltv_pct, max_ltgdv_pct, allowed_interest_types)")
      .order("name"),
    supabase.from("property_type").select("id, category, level, name, parent_type_id").order("name"),
  ]);
  return {
    staff: (staff.data ?? []) as { id: string; name: string; role: string }[],
    bdms: (staff.data ?? []).filter((s) => s.role === "bdm" || s.role === "admin") as Option[],
    introducers: (introducers.data ?? []).map((i) => ({
      id: i.id,
      name: i.contact_name ? `${i.firm} (${i.contact_name})` : i.firm,
    })),
    companies: (companies.data ?? []) as Option[],
    groups: (groups.data ?? []).map((g) => ({ id: g.id, name: g.group_name })),
    legal: (legal.data ?? []).map((l) => ({ id: l.id, name: l.firm })),
    valuers: (valuers.data ?? []).map((v) => ({ id: v.id, name: v.firm })),
    products: (products.data ?? []) as {
      id: string;
      name: string;
      is_active: boolean;
      product_config: {
        id: string;
        version: number;
        effective_from: string;
        max_ltv_pct: number | null;
        max_ltgdv_pct: number | null;
        allowed_interest_types: string[];
      }[];
    }[],
    propertyTypes: (types.data ?? []) as {
      id: string;
      category: string;
      level: number;
      name: string;
      parent_type_id: string | null;
    }[],
  };
}

/** The newest config of each active product, for picking on a deal. */
export function currentConfigs(products: Awaited<ReturnType<typeof getLookups>>["products"]) {
  return products
    .filter((p) => p.is_active)
    .flatMap((p) => {
      const c = [...p.product_config].sort((a, b) => b.version - a.version)[0];
      return c ? [{ ...c, product_name: p.name }] : [];
    });
}
