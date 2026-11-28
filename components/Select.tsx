import type { Option } from "@/lib/lookups";

export function Select({
  name,
  options,
  value,
  blank = "–",
  required,
}: {
  name: string;
  options: readonly { id?: string; value?: string; name?: string; label?: string }[];
  value?: string | null;
  blank?: string | false;
  required?: boolean;
}) {
  return (
    <select name={name} defaultValue={value ?? ""} required={required}>
      {blank !== false && <option value="">{blank}</option>}
      {options.map((o) => {
        const v = (o.id ?? o.value)!;
        return (
          <option key={v} value={v}>
            {o.name ?? o.label}
          </option>
        );
      })}
    </select>
  );
}

export type { Option };
