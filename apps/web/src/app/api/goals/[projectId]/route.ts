import { NextRequest } from "next/server";
import {
  createGoal,
  listGoalsForProject,
  patchGoal,
  type CreateGoalInput,
  type PatchGoalInput,
} from "@/lib/services/goals";
import { handle } from "@/lib/route-helpers";
import { toApiGoal } from "@/lib/serialize";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> },
) {
  const { projectId } = await params;
  return handle(async () => {
    const goals = await listGoalsForProject(projectId);
    return goals.map(toApiGoal);
  });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> },
) {
  const { projectId } = await params;
  return handle(async () => {
    const body = (await req.json()) as CreateGoalInput;
    return toApiGoal(await createGoal(projectId, body));
  });
}

// PATCH /api/goals/[goalId] — historical: this dynamic segment is goalId, not projectId
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> },
) {
  const { projectId: goalId } = await params;
  return handle(async () => {
    const body = (await req.json()) as PatchGoalInput;
    return toApiGoal(await patchGoal(goalId, body));
  });
}
