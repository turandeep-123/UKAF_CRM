import { INTEREST_TYPES } from "@/lib/constants";

type Config = {
  max_ltv_pct?: number | null;
  max_ltgdv_pct?: number | null;
  allowed_interest_types?: string[] | null;
  default_fees?: Record<string, number> | null;
  notes?: string | null;
};

export function ProductConfigFields({ config }: { config?: Config | null }) {
  const fees = config?.default_fees ?? {};
  const allowed = new Set(config?.allowed_interest_types ?? []);
  return (
    <>
      <div className="fields">
        <label className="f">
          Effective from
          <input name="effective_from" type="date" defaultValue={new Date().toISOString().slice(0, 10)} />
        </label>
        <label className="f">
          Max LTV %
          <input name="max_ltv_pct" inputMode="decimal" defaultValue={config?.max_ltv_pct ?? ""} />
        </label>
        <label className="f">
          Max LTGDV %
          <input name="max_ltgdv_pct" inputMode="decimal" defaultValue={config?.max_ltgdv_pct ?? ""} />
        </label>
        <label className="f">
          Monthly rate %
          <input name="monthly_rate_pct" inputMode="decimal" defaultValue={fees.monthly_rate_pct ?? ""} />
        </label>
        <label className="f">
          Arrangement fee %
          <input name="arrangement_fee_pct" inputMode="decimal" defaultValue={fees.arrangement_fee_pct ?? ""} />
        </label>
        <label className="f">
          Exit fee %
          <input name="exit_fee_pct" inputMode="decimal" defaultValue={fees.exit_fee_pct ?? ""} />
        </label>
        <label className="f">
          Broker fee %
          <input name="broker_fee_pct" inputMode="decimal" defaultValue={fees.broker_fee_pct ?? ""} />
        </label>
      </div>
      <div>
        <div className="small muted" style={{ fontWeight: 600, marginBottom: 4 }}>
          Allowed interest types
        </div>
        <div className="actions">
          {INTEREST_TYPES.map((t) => (
            <label key={t.value} className="check">
              <input
                type="checkbox"
                name="allowed_interest_types"
                value={t.value}
                defaultChecked={allowed.size === 0 || allowed.has(t.value)}
              />
              {t.label}
            </label>
          ))}
        </div>
      </div>
      <label className="f">
        Notes
        <textarea name="notes" defaultValue={config?.notes ?? ""} />
      </label>
    </>
  );
}
