export const DEAL_STAGES = [
  { value: "initial_enquiry", label: "Initial Enquiry" },
  { value: "indicative_terms_issued", label: "Indicative Terms Issued" },
  { value: "legal_undertaking_paid", label: "Legal Undertaking Paid" },
  { value: "valuation", label: "Valuation" },
  { value: "final_terms_issued", label: "Final Terms Issued" },
  { value: "signed_and_drawn", label: "Signed and Drawn" },
] as const;

export type DealStage = (typeof DEAL_STAGES)[number]["value"];

export const stageLabel = (s: string | null | undefined) =>
  DEAL_STAGES.find((x) => x.value === s)?.label ?? s ?? "";

export const nextStage = (s: string): DealStage | null => {
  const i = DEAL_STAGES.findIndex((x) => x.value === s);
  return i >= 0 && i < DEAL_STAGES.length - 1 ? DEAL_STAGES[i + 1].value : null;
};

export const OWNER_LABEL: Record<string, string> = { bdm: "With BDM", credit: "With Credit" };

export const INTEREST_TYPES = [
  { value: "retained", label: "Retained" },
  { value: "rolled", label: "Rolled" },
  { value: "interest_only", label: "Interest only" },
  { value: "amortising", label: "Amortising" },
] as const;

export const STAFF_ROLES = [
  { value: "bdm", label: "BDM" },
  { value: "credit", label: "Credit" },
  { value: "committee", label: "Committee" },
  { value: "admin", label: "Admin" },
] as const;

export const APPROVAL_STATUSES = ["pending", "approved", "declined"] as const;
export const ADVANCE_STATUSES = ["scheduled", "requested", "approved", "drawn"] as const;

export const label = (s: string | null | undefined) =>
  s ? s.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase()) : "";

export const gbp = (n: number | string | null | undefined) =>
  n === null || n === undefined || n === ""
    ? "–"
    : new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 }).format(
        Number(n),
      );

export const pct = (n: number | string | null | undefined) =>
  n === null || n === undefined || n === "" ? "–" : `${Number(n).toFixed(2)}%`;

export const date = (d: string | null | undefined) =>
  d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "–";
