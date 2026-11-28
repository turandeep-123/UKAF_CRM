export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export function Flash({ params }: { params: Record<string, string | string[] | undefined> }) {
  const error = typeof params.error === "string" ? params.error : null;
  const ok = typeof params.ok === "string" ? params.ok : null;
  if (!error && !ok) return null;
  return <div className={`flash ${error ? "error" : "ok"}`}>{error ?? ok}</div>;
}
