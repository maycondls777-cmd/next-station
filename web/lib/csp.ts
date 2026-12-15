/**
 * Content Security Policy do site, montada no build (next.config.ts).
 *
 * Sem nonce: com nonce toda página viraria dinâmica e o pré-render (PPR/cache)
 * deixaria de funcionar. Mesmo com 'unsafe-inline' (exigido pelos scripts
 * inline do Next), a política bloqueia scripts, frames e conexões de qualquer
 * outra origem.
 *
 * Os domínios do Google Maps só entram quando há chave configurada; sem ela o
 * Entorno usa o OpenStreetMap e a política continua tão fechada quanto antes.
 * Lista conforme o guia de CSP da Maps JavaScript API (versão por allowlist).
 *
 * Mapa 3D da rede: MapLibre (worker em blob:) com o mapa vetorial do
 * OpenFreeMap; só a origem dos mapas entra em connect-src.
 */
export const MAP_TILES_ORIGIN = "https://tiles.openfreemap.org";

export interface CspOptions {
  supabaseOrigin?: string;
  isDev?: boolean;
  googleMaps?: boolean;
}

const GOOGLE = {
  script: ["https://*.googleapis.com", "https://*.gstatic.com", "https://*.google.com", "https://*.ggpht.com", "https://*.googleusercontent.com", "blob:"],
  img: ["https://*.googleapis.com", "https://*.gstatic.com", "https://*.google.com", "https://*.googleusercontent.com", "https://*.ggpht.com"],
  connect: ["https://*.googleapis.com", "https://*.google.com", "https://*.gstatic.com", "data:", "blob:"],
  frame: ["https://*.google.com"],
  font: ["https://fonts.gstatic.com"],
  style: ["https://fonts.googleapis.com"],
  worker: ["blob:"],
};

export function buildCsp({ supabaseOrigin = "", isDev = false, googleMaps = false }: CspOptions = {}) {
  const g = (list: string[]) => (googleMaps ? list : []);
  const directive = (name: string, ...sources: (string | false | undefined)[]) =>
    [name, ...new Set(sources.filter((s): s is string => Boolean(s)))].join(" ");

  return [
    directive("default-src", "'self'"),
    directive("script-src", "'self'", "'unsafe-inline'", isDev && "'unsafe-eval'", ...g(GOOGLE.script)),
    directive("style-src", "'self'", "'unsafe-inline'", ...g(GOOGLE.style)),
    directive("img-src", "'self'", "data:", "blob:", ...g(GOOGLE.img)),
    directive("font-src", "'self'", ...g(GOOGLE.font)),
    directive("connect-src", "'self'", supabaseOrigin, MAP_TILES_ORIGIN, ...g(GOOGLE.connect)),
    // Entorno das estações: OpenStreetMap embutido (e o Street View do Google, se ativo).
    directive("frame-src", "https://www.openstreetmap.org", ...g(GOOGLE.frame)),
    directive("worker-src", "'self'", "blob:", ...g(GOOGLE.worker)),
    directive("manifest-src", "'self'"),
    directive("object-src", "'none'"),
    directive("base-uri", "'self'"),
    directive("form-action", "'self'"),
    directive("frame-ancestors", "'none'"),
    ...(isDev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}
