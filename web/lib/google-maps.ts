/**
 * Carregamento da Maps JavaScript API para o Entorno das estações.
 *
 * - A chave é pública por natureza (vai para o navegador): proteja-a no
 *   Google Cloud restringindo-a ao domínio do site e à Maps JavaScript API.
 * - Sem chave, nada é carregado e o Entorno usa o OpenStreetMap.
 * - Falha de rede, tempo esgotado ou chave recusada (domínio não autorizado,
 *   cobrança desativada) viram erro tratado: quem chama volta ao OpenStreetMap.
 */
import { importLibrary, setOptions } from "@googlemaps/js-api-loader";

export const GOOGLE_MAPS_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() ?? "";
/** Opcional: Map ID do Google Cloud (marcador avançado e estilo na nuvem). */
export const GOOGLE_MAPS_MAP_ID = process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID?.trim() ?? "";

export const googleMapsEnabled = () => GOOGLE_MAPS_KEY.length > 0;

export interface GoogleMapsLibs {
  maps: google.maps.MapsLibrary;
  marker: google.maps.MarkerLibrary;
}

let loading: Promise<GoogleMapsLibs> | null = null;
let authFailed = false;
const authListeners = new Set<() => void>();

declare global {
  interface Window {
    gm_authFailure?: () => void;
  }
}

/** Avisa quando o Google recusa a chave (ele chama window.gm_authFailure). */
export function onGoogleMapsAuthFailure(listener: () => void) {
  if (authFailed) {
    listener();
    return () => {};
  }
  authListeners.add(listener);
  return () => authListeners.delete(listener);
}

function withTimeout<T>(promise: Promise<T>, ms: number) {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error("Google Maps não respondeu a tempo")), ms);
    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        window.clearTimeout(timer);
        reject(err);
      },
    );
  });
}

/** Carrega a API uma única vez por página; chamadas seguintes reutilizam a mesma promessa. */
export function loadGoogleMaps({ timeoutMs = 10000 } = {}): Promise<GoogleMapsLibs> {
  if (typeof window === "undefined") return Promise.reject(new Error("Google Maps só carrega no navegador"));
  if (!googleMapsEnabled()) return Promise.reject(new Error("Chave do Google Maps não configurada"));
  if (authFailed) return Promise.reject(new Error("Chave do Google Maps recusada"));
  if (loading) return loading;

  window.gm_authFailure = () => {
    authFailed = true;
    authListeners.forEach((fn) => fn());
    authListeners.clear();
  };

  setOptions({ key: GOOGLE_MAPS_KEY, v: "weekly", language: "pt-BR", region: "BR" });
  loading = withTimeout(
    Promise.all([importLibrary("maps"), importLibrary("marker")]).then(([maps, marker]) => ({ maps, marker })),
    timeoutMs,
  );
  // Não guarda uma promessa rejeitada para sempre por causa de uma falha de rede.
  loading.catch(() => {
    if (!authFailed) loading = null;
  });
  return loading;
}

/** Tema escuro do mapa, nas cores do Nextsampa (usado quando não há Map ID). */
export const NEXTSAMPA_DARK_STYLE: google.maps.MapTypeStyle[] = [
  { elementType: "geometry", stylers: [{ color: "#0a1430" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#93a6cc" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#050b1c" }] },
  { featureType: "administrative", elementType: "geometry.stroke", stylers: [{ color: "#1b2b55" }] },
  { featureType: "landscape.man_made", elementType: "geometry", stylers: [{ color: "#0d1a3d" }] },
  { featureType: "poi", elementType: "geometry", stylers: [{ color: "#0d1a3d" }] },
  { featureType: "poi", elementType: "labels.icon", stylers: [{ saturation: -60 }, { lightness: -20 }] },
  { featureType: "poi.park", elementType: "geometry", stylers: [{ color: "#0c2530" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#16285a" }] },
  { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#0a1430" }] },
  { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#1d3672" }] },
  { featureType: "road", elementType: "labels.text.fill", stylers: [{ color: "#b6c5e4" }] },
  { featureType: "transit.line", elementType: "geometry", stylers: [{ color: "#2a4a8f" }] },
  { featureType: "transit.station", elementType: "labels.text.fill", stylers: [{ color: "#dbe6ff" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#06213f" }] },
  { featureType: "water", elementType: "labels.text.fill", stylers: [{ color: "#4d6a99" }] },
];
