// Contagem de visitas (sem cookies): regras puras usadas pela rota /api/hit.
// O banco guarda só totais por dia; veja supabase/migrations/*_site_usage.sql.

const BOT = /bot|crawl|spider|slurp|preview|fetch|headless|playwright|puppeteer|lighthouse|curl|wget|python|node|monitor|uptime/i;

/** Robôs, pré-visualizações de links e ferramentas não contam como visita. */
export function isBot(userAgent: string | null): boolean {
  return !userAgent || BOT.test(userAgent);
}

/** Só o caminho, sem query nem fragmento; null se não parecer um caminho do site. */
export function normalizePath(path: unknown): string | null {
  if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//")) return null;
  const clean = path.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  if (clean.length > 120 || !/^[\w\-/.%]+$/.test(clean)) return null;
  return clean;
}

/** Site de origem (ex.: www.instagram.com); null se for o próprio site ou inválido. */
export function referrerHost(referrer: unknown, ownHost: string): string | null {
  if (typeof referrer !== "string" || !referrer) return null;
  try {
    const host = new URL(referrer).hostname.toLowerCase();
    const own = ownHost.toLowerCase().replace(/^www\./, "");
    if (!host || host === own || host.endsWith(`.${own}`)) return null;
    return /^[a-z0-9.-]{1,80}$/.test(host) ? host : null;
  } catch {
    return null;
  }
}
