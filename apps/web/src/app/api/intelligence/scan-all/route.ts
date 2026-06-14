import { scanAllFocus } from "@/lib/services/intelligence";
import { handle } from "@/lib/route-helpers";
import { toApiProject } from "@/lib/serialize";

export async function POST() {
  return handle(async () => {
    const projects = await scanAllFocus();
    return projects.map(toApiProject);
  });
}
