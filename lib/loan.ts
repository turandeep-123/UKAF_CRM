/**
 * Loan calculator for the two products: Bridging and Commercial Mortgage.
 * Pure functions, shared by the deal form (live figures) and the server (saved figures).
 *
 * Conventions (see README, "How the loan calculator works"):
 * - Rates are monthly and percentages are of the gross loan (bridging) or loan amount (commercial mortgage).
 * - Arrangement fee and other one-off fees are capitalised: they sit inside the loan and come off the advance.
 * - Broker fee is worked out for information and is not taken off the customer's advance.
 * - Retained interest is simple interest on the gross loan for the retained period.
 * - Rolled interest compounds monthly. A further advance in month m (m months after day one) accrues
 *   rolled interest for the rest of the rolled period, i.e. (period - m) months, and none if m >= period.
 * - After the retained or rolled period the borrower pays interest monthly on the gross loan.
 * - Commercial mortgage: interest only = loan x rate; amortising = a level monthly payment that repays the loan
 *   over the amortisation period, with any balance left at the end of the term repaid then.
 */

export const LOAN_PRODUCTS = [
  { value: "bridging", label: "Bridging" },
  { value: "commercial_mortgage", label: "Commercial Mortgage" },
] as const;
export type LoanProduct = (typeof LOAN_PRODUCTS)[number]["value"];

export const INTEREST_TYPES_FOR: Record<LoanProduct, { value: string; label: string }[]> = {
  bridging: [
    { value: "retained", label: "Retained" },
    { value: "rolled", label: "Rolled" },
  ],
  commercial_mortgage: [
    { value: "interest_only", label: "Interest only" },
    { value: "amortising", label: "Amortising" },
  ],
};

export const productLabel = (p: string | null | undefined) =>
  LOAN_PRODUCTS.find((x) => x.value === p)?.label ?? "No product";

export type FurtherAdvance = { amount: number; month: number; fee: number };

export type LoanInput = {
  product: LoanProduct | null;
  monthlyRatePct: number | null;
  arrangementFeePct: number | null;
  otherFees: number | null;
  brokerFeePct: number | null;
  termMonths: number | null;
  interestType: string | null;
  /** Retained or rolled period in months (bridging). */
  periodMonths: number | null;
  /** Commercial mortgage, amortising only. */
  amortisationMonths: number | null;
  /** Gross loan (bridging) or loan amount (commercial mortgage). */
  loanAmount: number | null;
  /** Bridging, rolled only. */
  furtherAdvances: FurtherAdvance[];
};

export type LoanResult = {
  product: LoanProduct;
  arrangementFee: number;
  otherFees: number;
  brokerFee: number;
  /** Net cash to the customer on day one. */
  advance: number;
  /** Bridging: advance + arrangement fee + other fees. */
  dayOneLoan: number | null;
  /** Bridging: further advances plus their drawdown fees. */
  furtherAdvances: number | null;
  /** Bridging: retained or rolled interest. */
  interest: number | null;
  /** Bridging gross loan, or the commercial mortgage loan amount. */
  grossLoan: number;
  /** Bridging: payment after the retained / rolled period. Commercial mortgage: the monthly payment. */
  monthlyPayment: number | null;
  /** Commercial mortgage: balance still owed at the end of the term. */
  balanceAtTerm: number | null;
  warnings: string[];
};

const round2 = (n: number) => Math.round(n * 100) / 100;
const n0 = (n: number | null | undefined) => (n == null || !Number.isFinite(n) ? 0 : n);

/** Works out the figures, or returns null until the essentials (product, interest type, amount) are in. */
export function calcLoan(i: LoanInput): LoanResult | null {
  if (!i.product || !i.loanAmount || i.loanAmount <= 0 || !i.interestType) return null;
  const allowed = INTEREST_TYPES_FOR[i.product].map((t) => t.value);
  if (!allowed.includes(i.interestType)) return null;

  const r = n0(i.monthlyRatePct) / 100;
  const L = i.loanAmount;
  const term = i.termMonths ?? null;
  const warnings: string[] = [];
  const arrangementFee = (n0(i.arrangementFeePct) / 100) * L;
  const otherFees = n0(i.otherFees);
  const brokerFee = (n0(i.brokerFeePct) / 100) * L;

  if (i.product === "bridging") {
    const P = Math.max(0, Math.trunc(n0(i.periodMonths)));
    if (term && P > term) warnings.push("The retained / rolled period is longer than the term.");
    let interest: number;
    let furtherTotal = 0;
    if (i.interestType === "retained") {
      interest = L * r * P;
    } else {
      // Gross = D(1+r)^P + sum over further advances of (amount + fee)(1+r)^(P-m); solve for day-one loan D.
      let furtherGrown = 0;
      for (const fa of i.furtherAdvances) {
        const cash = n0(fa.amount) + n0(fa.fee);
        if (cash <= 0) continue;
        const m = Math.max(0, Math.trunc(n0(fa.month)));
        if (term && m > term) warnings.push(`A further advance in month ${m} is after the end of the term.`);
        furtherTotal += cash;
        furtherGrown += cash * Math.pow(1 + r, Math.max(P - m, 0));
      }
      const D = (L - furtherGrown) / Math.pow(1 + r, P);
      interest = L - D - furtherTotal;
    }
    const dayOneLoan = L - furtherTotal - interest;
    const advance = dayOneLoan - arrangementFee - otherFees;
    if (advance < 0) warnings.push("Fees, interest and further advances add up to more than the gross loan.");
    const after = term == null || P < term;
    return {
      product: "bridging",
      arrangementFee: round2(arrangementFee),
      otherFees: round2(otherFees),
      brokerFee: round2(brokerFee),
      advance: round2(advance),
      dayOneLoan: round2(dayOneLoan),
      furtherAdvances: round2(furtherTotal),
      interest: round2(interest),
      grossLoan: round2(L),
      monthlyPayment: after ? round2(L * r) : 0,
      balanceAtTerm: null,
      warnings,
    };
  }

  // Commercial mortgage
  const advance = L - arrangementFee - otherFees;
  if (advance < 0) warnings.push("Fees add up to more than the loan amount.");
  let monthlyPayment: number | null;
  let balanceAtTerm: number | null = null;
  if (i.interestType === "interest_only") {
    monthlyPayment = L * r;
    balanceAtTerm = L;
  } else {
    const n = Math.trunc(n0(i.amortisationMonths));
    if (n <= 0) {
      monthlyPayment = null;
      warnings.push("Add the amortisation period to work out the monthly payment.");
    } else {
      monthlyPayment = r === 0 ? L / n : (L * r) / (1 - Math.pow(1 + r, -n));
      if (term != null) {
        const t = Math.min(term, n);
        const grown = Math.pow(1 + r, t);
        balanceAtTerm = Math.max(0, r === 0 ? L - monthlyPayment * t : L * grown - (monthlyPayment * (grown - 1)) / r);
      }
    }
  }
  return {
    product: "commercial_mortgage",
    arrangementFee: round2(arrangementFee),
    otherFees: round2(otherFees),
    brokerFee: round2(brokerFee),
    advance: round2(advance),
    dayOneLoan: null,
    furtherAdvances: null,
    interest: null,
    grossLoan: round2(L),
    monthlyPayment: monthlyPayment == null ? null : round2(monthlyPayment),
    balanceAtTerm: balanceAtTerm == null ? null : round2(balanceAtTerm),
    warnings,
  };
}

/** The deal columns a calculation is saved into. */
export function loanColumns(i: LoanInput) {
  const res = calcLoan(i);
  const bridging = i.product === "bridging";
  const rolled = bridging && i.interestType === "rolled";
  return {
    loan_product: i.product,
    interest_type: i.interestType,
    monthly_rate_pct: i.monthlyRatePct,
    arrangement_fee_pct: i.arrangementFeePct,
    capitalised_fees: i.otherFees,
    broker_fee_pct: i.brokerFeePct,
    term_months: i.termMonths,
    retained_periods: bridging && i.interestType === "retained" ? i.periodMonths : null,
    rolled_periods: rolled ? i.periodMonths : null,
    amortisation_months: !bridging && i.interestType === "amortising" ? i.amortisationMonths : null,
    loan_amount: i.loanAmount,
    further_advances: rolled ? i.furtherAdvances.filter((f) => f.amount > 0 || f.fee > 0) : [],
    // Calculated
    day_one_advance: res?.advance ?? null,
    arrangement_fee: res?.arrangementFee ?? null,
    broker_fee: res?.brokerFee ?? null,
    day_one_loan: res ? (res.dayOneLoan ?? res.grossLoan) : null,
    further_advances_total: res?.furtherAdvances ?? null,
    interest_amount: res?.interest ?? null,
    monthly_payment: res?.monthlyPayment ?? null,
  };
}

/** Reads the calculator's inputs from a submitted form. */
export function loanInputFromForm(fd: FormData): LoanInput {
  const s = (k: string) => {
    const v = fd.get(k);
    return typeof v === "string" && v.trim() !== "" ? v.trim() : null;
  };
  const n = (k: string) => {
    const v = s(k);
    if (v === null) return null;
    const x = Number(v.replace(/[£,%\s]/g, ""));
    return Number.isFinite(x) ? x : null;
  };
  const product = s("loan_product") as LoanProduct | null;
  let furtherAdvances: FurtherAdvance[] = [];
  try {
    const raw = JSON.parse(s("further_advances") ?? "[]");
    if (Array.isArray(raw)) {
      furtherAdvances = raw.map((f) => ({
        amount: Number(f?.amount) || 0,
        month: Math.trunc(Number(f?.month) || 0),
        fee: Number(f?.fee) || 0,
      }));
    }
  } catch {
    furtherAdvances = [];
  }
  const interestType = s("interest_type");
  return {
    product: product && LOAN_PRODUCTS.some((p) => p.value === product) ? product : null,
    monthlyRatePct: n("monthly_rate_pct"),
    arrangementFeePct: n("arrangement_fee_pct"),
    otherFees: n("capitalised_fees"),
    brokerFeePct: n("broker_fee_pct"),
    termMonths: n("term_months") == null ? null : Math.trunc(n("term_months")!),
    interestType,
    periodMonths: n("period_months") == null ? null : Math.trunc(n("period_months")!),
    amortisationMonths: n("amortisation_months") == null ? null : Math.trunc(n("amortisation_months")!),
    loanAmount: n("loan_amount"),
    furtherAdvances,
  };
}

type DealTermsRow = Record<string, unknown>;

/** Rebuilds the calculator's inputs from a saved deal. */
export function loanInputFromDeal(d: DealTermsRow): LoanInput {
  const num = (k: string) => (d[k] == null ? null : Number(d[k]));
  const fa = Array.isArray(d.further_advances) ? (d.further_advances as FurtherAdvance[]) : [];
  return {
    product: (d.loan_product as LoanProduct | null) ?? null,
    monthlyRatePct: num("monthly_rate_pct"),
    arrangementFeePct: num("arrangement_fee_pct"),
    otherFees: num("capitalised_fees"),
    brokerFeePct: num("broker_fee_pct"),
    termMonths: num("term_months"),
    interestType: (d.interest_type as string | null) ?? null,
    periodMonths: num(d.interest_type === "retained" ? "retained_periods" : "rolled_periods"),
    amortisationMonths: num("amortisation_months"),
    loanAmount: num("loan_amount"),
    furtherAdvances: fa,
  };
}
