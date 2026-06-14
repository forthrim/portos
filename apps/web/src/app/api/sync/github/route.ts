import { syncGithub } from "@/lib/services/sync";
import { handle } from "@/lib/route-helpers";

export async function POST() {
  return handle(syncGithub);
}
