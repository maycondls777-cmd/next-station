import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Nextsampa — Metrô e CPTM em tempo real",
    short_name: "Nextsampa",
    description: "Situação das linhas do Metrô e da CPTM, planejador de rotas e alertas da rede metropolitana de São Paulo.",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    lang: "pt-BR",
    background_color: "#060d22",
    theme_color: "#060d22",
    categories: ["travel", "navigation", "utilities"],
    // Permite ao site saber (Chrome no Android) se o próprio app já está instalado.
    related_applications: [{ platform: "webapp", url: "https://www.nextsampa.online/manifest.webmanifest" }],
    prefer_related_applications: false,
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Planejar rota", url: "/rotas" },
      { name: "Ocorrências", url: "/ocorrencias" },
      { name: "Mapa da rede", url: "/rede" },
    ],
  };
}
