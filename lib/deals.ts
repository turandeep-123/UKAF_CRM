export const DEAL_CARD_SELECT =
  "id, reference, deal_stage, owner, is_withdrawn, withdrawn_reason, day_one_advance, created_at, submission_date, " +
  "company(name), borrower_group(group_name), introducer(firm), bdm:staff!deal_bdm_id_fkey(name), loan_product, loan_amount";

export type DealCard = {
  id: string;
  reference: string;
  deal_stage: string;
  owner: string;
  is_withdrawn: boolean;
  withdrawn_reason: string | null;
  day_one_advance: number | null;
  created_at: string;
  submission_date: string | null;
  company: { name: string } | null;
  borrower_group: { group_name: string } | null;
  introducer: { firm: string } | null;
  bdm: { name: string } | null;
  loan_product: string | null;
  loan_amount: number | null;
};

export const borrowerName = (d: Pick<DealCard, "company" | "borrower_group">) =>
  d.company?.name ?? d.borrower_group?.group_name ?? "No borrower";
