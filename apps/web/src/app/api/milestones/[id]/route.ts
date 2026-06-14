import { NextRequest, NextResponse } from "next/server";
import {
  deleteMilestone,
  patchMilestone,
  type PatchMilestoneInput,
} from "@/lib/services/milestones";
import { handle } from "@/lib/route-helpers";
import { toApiMilestone } from "@/lib/serialize";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return handle(async () => {
    const body = (await req.json()) as PatchMilestoneInput;
    return toApiMilestone(await patchMilestone(id, body));
  });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  await deleteMilestone(id);
  return new NextResponse(null, { status: 204 });
}
