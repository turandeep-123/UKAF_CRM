import { redirect } from "next/navigation";

/** Text field, or null when blank. */
export const str = (fd: FormData, key: string): string | null => {
  const v = fd.get(key);
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t === "" ? null : t;
};

/** Number field (commas and £ allowed), or null when blank. */
export const num = (fd: FormData, key: string): number | null => {
  const v = str(fd, key);
  if (v === null) return null;
  const n = Number(v.replace(/[£,\s]/g, ""));
  return Number.isFinite(n) ? n : null;
};

export const int = (fd: FormData, key: string): number | null => {
  const n = num(fd, key);
  return n === null ? null : Math.trunc(n);
};

export const bool = (fd: FormData, key: string) => fd.get(key) === "on" || fd.get(key) === "true";

/** Send the user back to `path` with an error banner. */
export function fail(path: string, message: string): never {
  const sep = path.includes("?") ? "&" : "?";
  redirect(`${path}${sep}error=${encodeURIComponent(message)}`);
}
