import { requirePageOwner } from "@/lib/page-owner";
import { BrowseIndex } from "@/components/browse/browse-index";
import { getDocumentsFolderUrl } from "@/lib/integrations/documents-folder";
import { loadBrowseIndex } from "@/lib/browse-data";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function BrowsePage() {
  await requirePageOwner();
  const { summaries, failed } = await loadBrowseIndex();
  return <BrowseIndex summaries={summaries} failed={failed} driveFolderUrl={getDocumentsFolderUrl()} />;
}
