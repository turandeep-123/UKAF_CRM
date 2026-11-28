import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Opens a deal document through a short-lived signed link. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string; docId: string }> }) {
  const { id, docId } = await params;
  const supabase = await createClient();
  const { data: doc } = await supabase
    .from("document")
    .select("storage_path, file_name")
    .eq("id", docId)
    .eq("deal_id", id)
    .maybeSingle();
  if (!doc) return NextResponse.redirect(new URL(`/deals/${id}?tab=documents&error=Document+not+found`, request.url));
  const { data, error } = await supabase.storage
    .from("deal-documents")
    .createSignedUrl(doc.storage_path, 60, { download: doc.file_name });
  if (error || !data) {
    return NextResponse.redirect(new URL(`/deals/${id}?tab=documents&error=Could+not+open+document`, request.url));
  }
  return NextResponse.redirect(data.signedUrl);
}
