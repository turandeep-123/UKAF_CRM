import { createClient } from "@/lib/supabase/server";

export type Option = { id: string; name: string };

/** Small lists used to fill dropdowns. */
export async function getLookups() {
  const supabase = await createClient();
  const [staff, introducers, companies, groups, legal, valuers, types] = await Promise.all([
    supabase.from("staff").select("id, name, role").eq("is_active", true).order("name"),
    supabase.from("introducer").select("id, firm, contact_name").order("firm"),
    supabase.from("company").select("id, name").order("name"),
    supabase.from("borrower_group").select("id, group_name").order("group_name"),
    supabase.from("legal_firm").select("id, firm").order("firm"),
    supabase.from("valuer").select("id, firm").order("firm"),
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
    propertyTypes: (types.data ?? []) as {
      id: string;
      category: string;
      level: number;
      name: string;
      parent_type_id: string | null;
    }[],
  };
}
