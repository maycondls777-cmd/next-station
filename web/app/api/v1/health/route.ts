import { connection } from "next/server";
import { getCollectorHealth } from "@/lib/data";
import { ok, upstreamFailure } from "@/lib/http";

export async function GET() {
  // Sempre na hora do pedido (sem pré-render no build).
  await connection();
  try {
    const h = await getCollectorHealth();
    const ageMin = h.lastOkAt ? (Date.now() - new Date(h.lastOkAt).getTime()) / 60_000 : null;
    return ok({ collector: { ...h, healthy: ageMin !== null && ageMin < 10 } }, { cache: 30 });
  } catch (e) {
    return upstreamFailure(e);
  }
}
