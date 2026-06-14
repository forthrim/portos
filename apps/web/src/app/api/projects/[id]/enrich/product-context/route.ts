import { NextRequest } from "next/server";
import { enrichProductContext } from "@/lib/services/intelligence";
import { handle } from "@/lib/route-helpers";
import { toApiProject } from "@/lib/serialize";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return handle(async () => toApiProject(await enrichProductContext(id)));
}
