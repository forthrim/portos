import { NextRequest } from "next/server";
import { createMilestone, type CreateMilestoneInput } from "@/lib/services/milestones";
import { handle } from "@/lib/route-helpers";
import { toApiMilestone } from "@/lib/serialize";

// POST /api/goals/[goalId]/milestones — dynamic segment is the goalId
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> },
) {
  const { projectId: goalId } = await params;
  return handle(async () => {
    const body = (await req.json()) as CreateMilestoneInput;
    return toApiMilestone(await createMilestone(goalId, body));
  });
}
