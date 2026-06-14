import { NextRequest } from "next/server";
import { createDecision, type CreateDecisionInput } from "@/lib/services/decisions";
import { handle } from "@/lib/route-helpers";
import { toApiDecision } from "@/lib/serialize";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> },
) {
  const { projectId } = await params;
  return handle(async () => {
    const body = (await req.json()) as CreateDecisionInput;
    const decision = await createDecision(projectId, body);
    return toApiDecision(decision);
  });
}
