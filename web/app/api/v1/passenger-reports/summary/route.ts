import { connection } from "next/server";
import { rpc } from "@/lib/supabase";
import { ok, upstreamFailure } from "@/lib/http";
import { RATING_MIN_SAMPLE, RATING_WINDOW_MIN, type RatingSummary } from "@/lib/ratings";

/**
 * Avaliações dos passageiros dos últimos 30 min, por linha. O envio continua
 * pela função rate_line do banco (limite por aparelho e janela de 10 min).
 */
export async function GET() {
  // Sempre na hora do pedido (sem pré-render no build).
  await connection();
  try {
    const rows = await rpc<RatingSummary[]>("line_ratings_summary", { p_minutes: RATING_WINDOW_MIN });
    return ok(rows, { cache: 30, meta: { windowMinutes: RATING_WINDOW_MIN, minSample: RATING_MIN_SAMPLE } });
  } catch (e) {
    return upstreamFailure(e);
  }
}
