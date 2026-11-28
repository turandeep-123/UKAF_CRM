import { OWNER_LABEL, label } from "@/lib/constants";

export function OwnerBadge({ owner, withdrawn }: { owner: string; withdrawn?: boolean }) {
  if (withdrawn) return <span className="badge withdrawn">Withdrawn</span>;
  return <span className={`badge ${owner}`}>{OWNER_LABEL[owner] ?? owner}</span>;
}

export function StatusBadge({ status }: { status: string | null }) {
  const cls = status === "approved" || status === "drawn" ? "ok" : status === "declined" ? "bad" : "neutral";
  return <span className={`badge ${cls}`}>{label(status) || "–"}</span>;
}
