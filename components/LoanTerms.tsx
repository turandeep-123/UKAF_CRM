"use client";

import { useMemo, useState } from "react";
import { INTEREST_TYPES_FOR, LOAN_PRODUCTS, calcLoan, type LoanInput, type LoanProduct } from "@/lib/loan";

type Row = { amount: string; month: string; fee: string };

const toNum = (s: string) => {
  const t = s.replace(/[£,%\s]/g, "");
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
};
const str = (n: number | null | undefined) => (n == null ? "" : String(n));
const money = (n: number | null | undefined) =>
  n == null
    ? "–"
    : new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", minimumFractionDigits: 2 }).format(n);

/** Product and terms inputs with the live loan calculation. Used on the new deal form and the Terms tab. */
export function LoanTerms({ initial }: { initial?: Partial<LoanInput> }) {
  const [product, setProduct] = useState<LoanProduct | "">(initial?.product ?? "");
  const [rate, setRate] = useState(str(initial?.monthlyRatePct));
  const [arrPct, setArrPct] = useState(str(initial?.arrangementFeePct));
  const [other, setOther] = useState(str(initial?.otherFees));
  const [brokerPct, setBrokerPct] = useState(str(initial?.brokerFeePct));
  const [term, setTerm] = useState(str(initial?.termMonths));
  const [interestType, setInterestType] = useState(initial?.interestType ?? "");
  const [period, setPeriod] = useState(str(initial?.periodMonths));
  const [amort, setAmort] = useState(str(initial?.amortisationMonths));
  const [amount, setAmount] = useState(str(initial?.loanAmount));
  const [rows, setRows] = useState<Row[]>(
    (initial?.furtherAdvances ?? []).map((f) => ({ amount: str(f.amount), month: str(f.month), fee: str(f.fee) })),
  );

  const types = product ? INTEREST_TYPES_FOR[product] : [];
  const it = types.some((t) => t.value === interestType) ? interestType : "";
  const bridging = product === "bridging";
  const rolled = bridging && it === "rolled";
  const furtherAdvances = rows
    .map((r) => ({ amount: toNum(r.amount) ?? 0, month: Math.trunc(toNum(r.month) ?? 0), fee: toNum(r.fee) ?? 0 }))
    .filter((f) => f.amount > 0 || f.fee > 0);

  const res = useMemo(
    () =>
      calcLoan({
        product: product || null,
        monthlyRatePct: toNum(rate),
        arrangementFeePct: toNum(arrPct),
        otherFees: toNum(other),
        brokerFeePct: toNum(brokerPct),
        termMonths: toNum(term) == null ? null : Math.trunc(toNum(term)!),
        interestType: it || null,
        periodMonths: toNum(period) == null ? null : Math.trunc(toNum(period)!),
        amortisationMonths: toNum(amort) == null ? null : Math.trunc(toNum(amort)!),
        loanAmount: toNum(amount),
        furtherAdvances: rolled ? furtherAdvances : [],
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [product, rate, arrPct, other, brokerPct, term, it, period, amort, amount, rolled, JSON.stringify(furtherAdvances)],
  );

  const setRow = (i: number, k: keyof Row, v: string) => setRows(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const periodWord = it === "retained" ? "Retained" : it === "rolled" ? "Rolled" : "Retained / rolled";

  return (
    <div className="stack">
      <div className="fields">
        <label className="f">
          Product
          <select name="loan_product" value={product} onChange={(e) => setProduct(e.target.value as LoanProduct | "")}>
            <option value="">– Not chosen yet</option>
            {LOAN_PRODUCTS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
        <label className="f">
          Interest type
          <select name="interest_type" value={it} onChange={(e) => setInterestType(e.target.value)} disabled={!product}>
            <option value="">{product ? "– Choose" : "– Pick a product first"}</option>
            {types.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <label className="f">
          {bridging ? "Gross loan (£)" : "Loan amount (£)"}
          <input name="loan_amount" value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" />
        </label>
        <label className="f">
          Monthly rate %
          <input name="monthly_rate_pct" value={rate} onChange={(e) => setRate(e.target.value)} inputMode="decimal" />
        </label>
        <label className="f">
          Arrangement fee %
          <input name="arrangement_fee_pct" value={arrPct} onChange={(e) => setArrPct(e.target.value)} inputMode="decimal" />
        </label>
        <label className="f">
          Additional one-off capitalised fees (£)
          <input name="capitalised_fees" value={other} onChange={(e) => setOther(e.target.value)} inputMode="decimal" />
        </label>
        <label className="f">
          Broker fee %
          <input name="broker_fee_pct" value={brokerPct} onChange={(e) => setBrokerPct(e.target.value)} inputMode="decimal" />
        </label>
        <label className="f">
          Term (months)
          <input name="term_months" value={term} onChange={(e) => setTerm(e.target.value)} inputMode="numeric" />
        </label>
        {bridging && (
          <label className="f">
            {periodWord} period (months)
            <input name="period_months" value={period} onChange={(e) => setPeriod(e.target.value)} inputMode="numeric" />
          </label>
        )}
        {product === "commercial_mortgage" && it === "amortising" && (
          <label className="f">
            Amortisation period (months)
            <input name="amortisation_months" value={amort} onChange={(e) => setAmort(e.target.value)} inputMode="numeric" />
          </label>
        )}
      </div>

      {rolled && (
        <div>
          <div className="small muted" style={{ fontWeight: 600, marginBottom: 6 }}>
            Further advances (included in the gross loan)
          </div>
          {rows.length > 0 && (
            <div className="table-wrap">
              <table className="list">
                <thead>
                  <tr>
                    <th>Amount (£)</th>
                    <th>Month</th>
                    <th>Drawdown fee, capitalised (£)</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i}>
                      <td>
                        <input value={r.amount} onChange={(e) => setRow(i, "amount", e.target.value)} inputMode="decimal" aria-label="Amount" />
                      </td>
                      <td>
                        <input value={r.month} onChange={(e) => setRow(i, "month", e.target.value)} inputMode="numeric" aria-label="Month" />
                      </td>
                      <td>
                        <input value={r.fee} onChange={(e) => setRow(i, "fee", e.target.value)} inputMode="decimal" aria-label="Drawdown fee" />
                      </td>
                      <td>
                        <button type="button" className="secondary" onClick={() => setRows(rows.filter((_, j) => j !== i))}>
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <button type="button" className="secondary" onClick={() => setRows([...rows, { amount: "", month: "", fee: "" }])}>
            + Add further advance
          </button>
          <p className="small muted">Month is months after day one, so month 3 is drawn three months after completion.</p>
        </div>
      )}
      <input type="hidden" name="further_advances" value={JSON.stringify(rolled ? furtherAdvances : [])} />

      <div className="calc">
        <h3>Loan calculation</h3>
        {!res ? (
          <p className="small muted">Choose a product and interest type and enter the loan amount to see the figures.</p>
        ) : (
          <>
            <dl className="kv">
              {res.product === "bridging" ? (
                <>
                  <dt>Day-one advance to customer</dt>
                  <dd><strong>{money(res.advance)}</strong></dd>
                  <dt>Arrangement fee</dt>
                  <dd>{money(res.arrangementFee)}</dd>
                  <dt>Other capitalised fees</dt>
                  <dd>{money(res.otherFees)}</dd>
                  <dt>Day-one loan</dt>
                  <dd><strong>{money(res.dayOneLoan)}</strong></dd>
                  <dt>Further advances (incl. capitalised fees)</dt>
                  <dd>{money(res.furtherAdvances)}</dd>
                  <dt>{it === "retained" ? "Retained interest" : "Rolled interest"}</dt>
                  <dd>{money(res.interest)}</dd>
                  <dt>Gross loan</dt>
                  <dd><strong>{money(res.grossLoan)}</strong></dd>
                  <dt>Monthly payment after the {it} period</dt>
                  <dd>{res.monthlyPayment ? money(res.monthlyPayment) : "None: the period covers the whole term"}</dd>
                </>
              ) : (
                <>
                  <dt>Advance to customer</dt>
                  <dd><strong>{money(res.advance)}</strong></dd>
                  <dt>Arrangement fee</dt>
                  <dd>{money(res.arrangementFee)}</dd>
                  <dt>Other one-off fees</dt>
                  <dd>{money(res.otherFees)}</dd>
                  <dt>Loan amount</dt>
                  <dd><strong>{money(res.grossLoan)}</strong></dd>
                  <dt>Monthly payment</dt>
                  <dd><strong>{money(res.monthlyPayment)}</strong></dd>
                  <dt>Balance at end of term</dt>
                  <dd>{money(res.balanceAtTerm)}</dd>
                </>
              )}
              <dt>Broker fee (for information)</dt>
              <dd>{money(res.brokerFee)}</dd>
            </dl>
            {res.warnings.map((w) => (
              <p key={w} className="small" style={{ color: "var(--bad)", margin: "8px 0 0" }}>
                {w}
              </p>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
