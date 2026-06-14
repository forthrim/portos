import { NextRequest } from "next/server";
import { createProject, type CreateProjectInput } from "@/lib/services/projects";
import { handle } from "@/lib/route-helpers";
import { toApiProject } from "@/lib/serialize";

export async function POST(req: NextRequest) {
  return handle(async () => {
    const body = (await req.json()) as CreateProjectInput;
    const project = await createProject(body);
    return toApiProject(project);
  });
}
