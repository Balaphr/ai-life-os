import { ok } from "@/lib/api";
import { getDbTools } from "@/lib/tools/service";

export async function GET() {
  const tools = getDbTools().filter((tool) => tool.enabled);
  return ok({ tools, count: tools.length });
}
