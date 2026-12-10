import { linesWithStatus } from "@/lib/api-views";
import { ok, upstreamFailure } from "@/lib/http";

export async function GET() {
  try {
    const { lines } = await linesWithStatus();
    return ok(lines, { cache: 30, meta: { count: lines.length } });
  } catch (e) {
    return upstreamFailure(e);
  }
}
