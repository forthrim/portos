import { notFound } from "next/navigation";
import { getDraft } from "@/lib/services/drafts";
import { getXPost } from "@/lib/services/x-thread";
import { toApiDraft, toApiXPost } from "@/lib/serialize";
import { DraftEditor } from "@/components/DraftEditor";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function DraftDetailPage({ params }: Props) {
  const { id } = await params;
  const draftId = Number(id);
  if (Number.isNaN(draftId)) notFound();

  const draft = await getDraft(draftId);
  if (!draft) notFound();
  const xPost = await getXPost(draftId);

  return (
    <DraftEditor
      initialDraft={toApiDraft(draft)}
      initialXPost={xPost ? toApiXPost(xPost) : null}
    />
  );
}
