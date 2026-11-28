"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/auth";
import { fail, int, num, str } from "@/lib/forms";
import { DEAL_STAGES, nextStage, stageLabel } from "@/lib/constants";

const dealPath = (id: string, tab?: string) => `/deals/${id}${tab ? `?tab=${tab}` : ""}`;

function back(id: string, tab: string | undefined, ok?: string): never {
  revalidatePath(`/deals/${id}`);
  revalidatePath("/deals");
  const path = dealPath(id, tab);
  redirect(ok ? `${path}${tab ? "&" : "?"}ok=${encodeURIComponent(ok)}` : path);
}

/** Postgres raises our rule messages; show them as they are. */
const message = (e: { message: string }) => e.message;

// ---------------------------------------------------------------------------
// New deal
// ---------------------------------------------------------------------------
export async function createDeal(fd: FormData) {
  const staff = await requireStaff();
  const supabase = await createClient();
  const NEW = "/deals/new";

  // Borrower: an existing company or group, or a new company.
  let borrower_company_id = str(fd, "borrower_company_id");
  const borrower_group_id = str(fd, "borrower_group_id");
  const newCompany = str(fd, "new_company_name");
  if (!borrower_company_id && !borrower_group_id && newCompany) {
    const { data, error } = await supabase
      .from("company")
      .insert({ name: newCompany, entity_type: str(fd, "new_company_type"), companies_house_no: str(fd, "new_company_no") })
      .select("id")
      .single();
    if (error || !data) fail(NEW, error?.message ?? "Could not add the company.");
    borrower_company_id = data.id;
  }
  if (!borrower_company_id && !borrower_group_id) fail(NEW, "Pick a borrower company or group, or add a new company.");

  // Introducer: existing, or a new firm.
  let introducer_id = str(fd, "introducer_id");
  const newIntroducer = str(fd, "new_introducer_firm");
  if (!introducer_id && newIntroducer) {
    const { data, error } = await supabase
      .from("introducer")
      .insert({
        firm: newIntroducer,
        contact_name: str(fd, "new_introducer_contact"),
        contact_email: str(fd, "new_introducer_email"),
        bdm_id: staff.id,
      })
      .select("id")
      .single();
    if (error || !data) fail(NEW, error?.message ?? "Could not add the introducer.");
    introducer_id = data.id;
  }

  // Product version and interest type must fit together.
  const product_config_id = str(fd, "product_config_id");
  const interest_type = str(fd, "interest_type");
  if (product_config_id && interest_type) {
    const { data: cfg } = await supabase
      .from("product_config")
      .select("allowed_interest_types")
      .eq("id", product_config_id)
      .single();
    const allowed = (cfg?.allowed_interest_types ?? []) as string[];
    if (allowed.length && !allowed.includes(interest_type)) {
      fail(NEW, "That interest type isn't allowed on this product version.");
    }
  }

  const { data: deal, error } = await supabase
    .from("deal")
    .insert({
      borrower_company_id,
      borrower_group_id,
      introducer_id,
      product_config_id,
      interest_type,
      bdm_id: str(fd, "bdm_id") ?? staff.id,
      day_one_advance: num(fd, "day_one_advance"),
      capitalised_fees: num(fd, "capitalised_fees"),
      broker_fee: num(fd, "broker_fee"),
      retained_periods: int(fd, "retained_periods"),
      rolled_periods: int(fd, "rolled_periods"),
      submission_date: str(fd, "submission_date"),
      notes: str(fd, "notes"),
    })
    .select("id")
    .single();
  if (error || !deal) fail(NEW, error?.message ?? "Could not create the deal.");

  // Optional first property.
  const address = str(fd, "property_address");
  if (address) {
    const { data: prop, error: pErr } = await supabase
      .from("property")
      .insert({
        address,
        postcode: str(fd, "property_postcode"),
        type_1_id: str(fd, "property_type_1_id"),
        type_2_id: str(fd, "property_type_2_id"),
      })
      .select("id")
      .single();
    if (!pErr && prop) {
      await supabase.from("deal_property").insert({ deal_id: deal.id, property_id: prop.id, role: "initial", charge_rank: 1 });
    }
  }

  revalidatePath("/deals");
  redirect(`/deals/${deal.id}?ok=${encodeURIComponent("Deal created at Initial Enquiry, with BDM.")}`);
}

// ---------------------------------------------------------------------------
// Stage, owner, withdrawn
// ---------------------------------------------------------------------------
export async function moveToNextStage(id: string) {
  await requireStaff();
  const supabase = await createClient();
  const { data: deal } = await supabase.from("deal").select("deal_stage, is_withdrawn").eq("id", id).single();
  if (!deal) fail("/deals", "Deal not found.");
  if (deal.is_withdrawn) fail(dealPath(id), "This deal is withdrawn.");
  const next = nextStage(deal.deal_stage);
  if (!next) fail(dealPath(id), "This deal is already at the last stage.");
  const { error } = await supabase.from("deal").update({ deal_stage: next }).eq("id", id);
  if (error) fail(dealPath(id), message(error));
  back(id, undefined, `Moved to ${stageLabel(next)}.`);
}

export async function setStage(id: string, fd: FormData) {
  await requireStaff();
  const stage = str(fd, "deal_stage");
  if (!stage || !DEAL_STAGES.some((s) => s.value === stage)) fail(dealPath(id), "Pick a stage.");
  const supabase = await createClient();
  const { error } = await supabase.from("deal").update({ deal_stage: stage }).eq("id", id);
  if (error) fail(dealPath(id), message(error));
  back(id, undefined, `Stage set to ${stageLabel(stage)}.`);
}

export async function setOwner(id: string, owner: "bdm" | "credit") {
  await requireStaff();
  const supabase = await createClient();
  const { error } = await supabase.from("deal").update({ owner }).eq("id", id);
  if (error) fail(dealPath(id), message(error));
  back(id, undefined, owner === "credit" ? "Sent to Credit." : "Sent back to BDM.");
}

export async function withdrawDeal(id: string, fd: FormData) {
  await requireStaff();
  const reason = str(fd, "withdrawn_reason");
  if (!reason) fail(dealPath(id), "Give a reason for withdrawing.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("deal")
    .update({ is_withdrawn: true, withdrawn_reason: reason, withdrawn_at: new Date().toISOString() })
    .eq("id", id);
  if (error) fail(dealPath(id), message(error));
  back(id, undefined, "Deal withdrawn.");
}

export async function reinstateDeal(id: string) {
  await requireStaff();
  const supabase = await createClient();
  const { error } = await supabase
    .from("deal")
    .update({ is_withdrawn: false, withdrawn_reason: null, withdrawn_at: null })
    .eq("id", id);
  if (error) fail(dealPath(id), message(error));
  back(id, undefined, "Deal reinstated.");
}

// ---------------------------------------------------------------------------
// Terms and parties
// ---------------------------------------------------------------------------
export async function updateTerms(id: string, fd: FormData) {
  await requireStaff();
  const supabase = await createClient();
  const product_config_id = str(fd, "product_config_id");
  const interest_type = str(fd, "interest_type");
  if (product_config_id && interest_type) {
    const { data: cfg } = await supabase
      .from("product_config")
      .select("allowed_interest_types")
      .eq("id", product_config_id)
      .single();
    const allowed = (cfg?.allowed_interest_types ?? []) as string[];
    if (allowed.length && !allowed.includes(interest_type)) {
      fail(dealPath(id, "terms"), "That interest type isn't allowed on this product version.");
    }
  }
  const { error } = await supabase
    .from("deal")
    .update({
      product_config_id,
      interest_type,
      day_one_advance: num(fd, "day_one_advance"),
      capitalised_fees: num(fd, "capitalised_fees"),
      broker_fee: num(fd, "broker_fee"),
      retained_periods: int(fd, "retained_periods"),
      rolled_periods: int(fd, "rolled_periods"),
      submission_date: str(fd, "submission_date"),
      notes: str(fd, "notes"),
    })
    .eq("id", id);
  if (error) fail(dealPath(id, "terms"), message(error));
  back(id, "terms", "Terms saved.");
}

export async function updateParties(id: string, fd: FormData) {
  await requireStaff();
  const borrower_company_id = str(fd, "borrower_company_id");
  const borrower_group_id = str(fd, "borrower_group_id");
  if (!borrower_company_id && !borrower_group_id) fail(dealPath(id, "parties"), "A deal needs a borrower company or group.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("deal")
    .update({
      borrower_company_id,
      borrower_group_id,
      introducer_id: str(fd, "introducer_id"),
      bdm_id: str(fd, "bdm_id"),
      borrower_solicitor_id: str(fd, "borrower_solicitor_id"),
      lender_solicitor_id: str(fd, "lender_solicitor_id"),
    })
    .eq("id", id);
  if (error) fail(dealPath(id, "parties"), message(error));
  back(id, "parties", "Parties saved.");
}

// ---------------------------------------------------------------------------
// Security and valuation
// ---------------------------------------------------------------------------
export async function addProperty(id: string, fd: FormData) {
  await requireStaff();
  const supabase = await createClient();
  let property_id = str(fd, "existing_property_id");
  if (!property_id) {
    const address = str(fd, "address");
    if (!address) fail(dealPath(id, "security"), "Enter the property address.");
    const { data, error } = await supabase
      .from("property")
      .insert({
        address,
        postcode: str(fd, "postcode"),
        title_no: str(fd, "title_no"),
        type_1_id: str(fd, "type_1_id"),
        type_2_id: str(fd, "type_2_id"),
      })
      .select("id")
      .single();
    if (error || !data) fail(dealPath(id, "security"), error?.message ?? "Could not add the property.");
    property_id = data.id;
  }
  const { error } = await supabase.from("deal_property").insert({
    deal_id: id,
    property_id,
    role: str(fd, "role") ?? "initial",
    charge_rank: int(fd, "charge_rank") ?? 1,
  });
  if (error) fail(dealPath(id, "security"), message(error));
  back(id, "security", "Property added.");
}

export async function removeDealProperty(id: string, dealPropertyId: string) {
  await requireStaff();
  const supabase = await createClient();
  const { error } = await supabase.from("deal_property").delete().eq("id", dealPropertyId);
  if (error) fail(dealPath(id, "security"), message(error));
  back(id, "security", "Property removed from this deal.");
}

export async function addValuation(id: string, propertyId: string, fd: FormData) {
  await requireStaff();
  const gdv = num(fd, "gdv");
  const mv1 = num(fd, "mv1");
  if (gdv === null || mv1 === null) fail(dealPath(id, "security"), "GDV and MV1 are both required.");
  const supabase = await createClient();
  const { error } = await supabase.from("valuation").insert({
    property_id: propertyId,
    valuer_id: str(fd, "valuer_id"),
    value_type: str(fd, "value_type") ?? "indicative",
    valuation_date: str(fd, "valuation_date") ?? undefined,
    gdv,
    mv1,
    mv2: num(fd, "mv2"),
    mv3: num(fd, "mv3"),
    counts_for_ltv: fd.get("counts_for_ltv") === "on",
  });
  if (error) fail(dealPath(id, "security"), message(error));
  back(id, "security", "Valuation added.");
}

// ---------------------------------------------------------------------------
// Scheduled advances
// ---------------------------------------------------------------------------
export async function addAdvance(id: string, fd: FormData) {
  await requireStaff();
  const amount = num(fd, "amount");
  if (amount === null) fail(dealPath(id, "advances"), "Enter the amount.");
  const supabase = await createClient();
  const { data: last } = await supabase
    .from("scheduled_advance")
    .select("advance_no")
    .eq("deal_id", id)
    .order("advance_no", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { error } = await supabase.from("scheduled_advance").insert({
    deal_id: id,
    advance_no: (last?.advance_no ?? 0) + 1,
    amount,
    scheduled_date: str(fd, "scheduled_date"),
    milestone: str(fd, "milestone"),
  });
  if (error) fail(dealPath(id, "advances"), message(error));
  back(id, "advances", "Advance scheduled.");
}

const ADVANCE_FLOW: Record<string, string> = { scheduled: "requested", requested: "approved", approved: "drawn" };

export async function progressAdvance(id: string, advanceId: string) {
  const staff = await requireStaff();
  const supabase = await createClient();
  const { data: adv } = await supabase.from("scheduled_advance").select("status").eq("id", advanceId).single();
  const next = adv ? ADVANCE_FLOW[adv.status] : undefined;
  if (!next) fail(dealPath(id, "advances"), "This advance is already drawn.");
  if (next === "approved" && !["credit", "admin"].includes(staff.role)) {
    fail(dealPath(id, "advances"), "Only Credit can approve an advance.");
  }
  const patch: Record<string, unknown> = { status: next };
  if (next === "approved") patch.approved_by = staff.id;
  if (next === "drawn") patch.drawn_date = new Date().toISOString().slice(0, 10);
  const { error } = await supabase.from("scheduled_advance").update(patch).eq("id", advanceId);
  if (error) fail(dealPath(id, "advances"), message(error));
  back(id, "advances", `Advance marked ${next}.`);
}

// ---------------------------------------------------------------------------
// Approvals
// ---------------------------------------------------------------------------
export async function setCreditApproval(id: string, fd: FormData) {
  await requireStaff();
  const supabase = await createClient();
  const { error } = await supabase
    .from("deal")
    .update({ credit_approval_status: str(fd, "status"), credit_approval_date: str(fd, "date") })
    .eq("id", id);
  if (error) fail(dealPath(id, "approvals"), message(error));
  back(id, "approvals", "Credit decision saved.");
}

export async function setCommitteeApproval(id: string, fd: FormData) {
  await requireStaff();
  const supabase = await createClient();
  const { error } = await supabase
    .from("deal")
    .update({
      committee_approval_status: str(fd, "status"),
      committee_approval_date: str(fd, "date"),
      committee_comments: str(fd, "comments"),
    })
    .eq("id", id);
  if (error) fail(dealPath(id, "approvals"), message(error));
  back(id, "approvals", "Committee decision saved.");
}

// ---------------------------------------------------------------------------
// Activity and documents
// ---------------------------------------------------------------------------
export async function addActivity(id: string, fd: FormData) {
  const staff = await requireStaff();
  const body = str(fd, "body");
  if (!body) fail(dealPath(id, "activity"), "Write something first.");
  const supabase = await createClient();
  const due = str(fd, "due_at");
  const { error } = await supabase.from("activity").insert({
    deal_id: id,
    body,
    activity_type: str(fd, "activity_type") ?? "note",
    due_at: due ? new Date(due).toISOString() : null,
    assigned_to: str(fd, "assigned_to"),
    created_by: staff.id,
  });
  if (error) fail(dealPath(id, "activity"), message(error));
  back(id, "activity");
}

export async function completeTask(id: string, activityId: string) {
  await requireStaff();
  const supabase = await createClient();
  const { error } = await supabase
    .from("activity")
    .update({ done_at: new Date().toISOString() })
    .eq("id", activityId);
  if (error) fail(dealPath(id, "activity"), message(error));
  back(id, "activity");
}

export async function uploadDocument(id: string, fd: FormData) {
  const staff = await requireStaff();
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) fail(dealPath(id, "documents"), "Choose a file.");
  const safeName = file.name.replace(/[^\w.\- ]+/g, "_");
  const path = `${id}/${Date.now()}-${safeName}`;
  const supabase = await createClient();
  const { error: upErr } = await supabase.storage
    .from("deal-documents")
    .upload(path, file, { contentType: file.type || "application/octet-stream" });
  if (upErr) fail(dealPath(id, "documents"), upErr.message);
  const { error } = await supabase.from("document").insert({
    deal_id: id,
    storage_path: path,
    file_name: file.name,
    doc_type: str(fd, "doc_type"),
    uploaded_by: staff.id,
  });
  if (error) fail(dealPath(id, "documents"), message(error));
  back(id, "documents", "Document uploaded.");
}
