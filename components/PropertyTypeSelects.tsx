type PType = { id: string; category: string; level: number; name: string; parent_type_id: string | null };

/** Type 1 and type 2 dropdowns. Type 2 options are grouped under their type 1. */
export function PropertyTypeSelects({
  types,
  prefix = "",
  category,
}: {
  types: PType[];
  prefix?: string;
  category?: string;
}) {
  const level1 = types.filter((t) => t.level === 1 && (!category || t.category === category));
  return (
    <>
      <label className="f">
        Type 1
        <select name={`${prefix}type_1_id`} defaultValue="">
          <option value="">–</option>
          {level1.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
      <label className="f">
        Type 2
        <select name={`${prefix}type_2_id`} defaultValue="">
          <option value="">–</option>
          {level1.map((p) => (
            <optgroup key={p.id} label={p.name}>
              {types
                .filter((t) => t.parent_type_id === p.id)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </label>
    </>
  );
}
