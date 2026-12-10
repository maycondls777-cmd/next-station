import data from "@/lib/basemap.json";
import type { Layout } from "@/lib/network";

// Fundo do mapa: limites municipais do IBGE, bem apagados, só para situar a
// rede na cidade. Projetado com a mesma função das estações, então acompanha
// os dois modos (no esquemático, distorce junto com a rede).

export const BASEMAP_CREDIT = "Limites municipais: IBGE";

type Ring = [number, number][];
const municipalities = data.municipalities as { code: string; capital: boolean; rings: Ring[] }[];

export function basemapPaths(project: Layout["project"]) {
  const toPath = (rings: Ring[]) =>
    rings
      .map(
        (ring) =>
          ring
            .map(([lon, lat], i) => {
              const p = project(lat, lon);
              return `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
            })
            .join("") + "Z",
      )
      .join("");
  return {
    capital: toPath(municipalities.filter((m) => m.capital).flatMap((m) => m.rings)),
    others: toPath(municipalities.filter((m) => !m.capital).flatMap((m) => m.rings)),
  };
}

/** Desenha no espaço do layout; o transform leva para a tela. */
export function Basemap({ paths, transform, ink }: { paths: ReturnType<typeof basemapPaths>; transform: string; ink: string }) {
  return (
    <g transform={transform} fill="none" strokeLinejoin="round" aria-hidden="true">
      <path d={paths.others} stroke={ink} strokeOpacity={0.07} strokeWidth={1} vectorEffect="non-scaling-stroke" />
      <path
        d={paths.capital}
        fill={ink}
        fillOpacity={0.025}
        stroke={ink}
        strokeOpacity={0.16}
        strokeWidth={1.2}
        vectorEffect="non-scaling-stroke"
      />
    </g>
  );
}
