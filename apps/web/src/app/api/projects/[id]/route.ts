import { NextRequest, NextResponse } from "next/server";
import {
  deleteProject,
  patchProject,
  type PatchProjectInput,
} from "@/lib/services/projects";
import { handle } from "@/lib/route-helpers";
import { toApiProject } from "@/lib/serialize";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return handle(async () => {
    const body = (await req.json()) as PatchProjectInput;
    const project = await patchProject(id, body);
    return toApiProject(project);
  });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  await deleteProject(id);
  return new NextResponse(null, { status: 204 });
}
