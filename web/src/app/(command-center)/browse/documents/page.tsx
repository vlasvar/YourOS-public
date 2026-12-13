import { requirePageOwner } from "@/lib/page-owner";
import { DocumentsScreen } from "@/components/browse/documents/documents-screen";
import { buildDocuments, type DocumentsListing } from "@/lib/documents";
import { athensToday } from "@/lib/insights/dates";
import { DRIVE_PAGE_SIZE, listStatementFiles } from "@/lib/integrations/drive";
import { getDocumentsFolderUrl } from "@/lib/integrations/documents-folder";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/** One Drive `files.list` (metadata only). No Sheets request. Demo mode serves the fixture. */
export default async function DocumentsPage() {
  await requirePageOwner();
  let listing: DocumentsListing;
  try {
    listing = await listStatementFiles();
  } catch {
    listing = { status: "error" };
  }
  const data = buildDocuments(listing, athensToday(new Date()), DRIVE_PAGE_SIZE);
  return <DocumentsScreen data={data} driveFolderUrl={getDocumentsFolderUrl()} />;
}
