import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import type * as React from "react";
import { cn } from "@/lib/utils";

// Card com um recorte arredondado no canto inferior direito da capa e a seta
// de "abrir" encaixada nele (desenho inspirado no NotchedProjectCard). O
// recorte é uma máscara: fica transparente sobre qualquer fundo (degradê,
// pontos, foto), em vez de ser pintado na cor da página.

const SIZES = {
  sm: { disc: 40, block: 50, fillet: 16 },
  md: { disc: 56, block: 70, fillet: 22 },
} as const;

/** Máscara do canto: tudo visível menos o recorte e as curvas de concordância. */
function cornerMask(block: number, disc: number, fillet: number): React.CSSProperties {
  const s = block + fillet;
  const r = block - disc / 2;
  const cut = `M${s} 0A${fillet} ${fillet} 0 0 1 ${s - fillet} ${fillet}L${s - block + r} ${fillet}A${r} ${r} 0 0 0 ${fillet} ${s - block + r}L${fillet} ${s - fillet}A${fillet} ${fillet} 0 0 1 0 ${s}L${s} ${s}Z`;
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${s}' height='${s}'><path fill-rule='evenodd' d='M0 0H${s}V${s}H0Z${cut}'/></svg>`;
  const corner = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  const full = "linear-gradient(#000 0 0)";
  const mask = `${corner} right bottom / ${s}px ${s}px no-repeat, ${full} left top / calc(100% - ${s}px) 100% no-repeat, ${full} left top / 100% calc(100% - ${s}px) no-repeat`;
  return { mask, WebkitMask: mask };
}

export interface NotchedCardProps {
  href: string;
  title: string;
  sub?: string;
  /** Conteúdo da capa (degradê, ícone, imagem). Ocupa a capa inteira. */
  cover: React.ReactNode;
  size?: keyof typeof SIZES;
  /** Classes da capa: altura ou proporção e fundo. */
  coverClassName?: string;
  className?: string;
}

export function NotchedCard({ href, title, sub, cover, size = "md", coverClassName, className }: NotchedCardProps) {
  const { disc, block, fillet } = SIZES[size];
  return (
    <Link
      href={href}
      className={cn(
        "group flex flex-col rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background",
        className,
      )}
    >
      <div className="relative">
        <div
          className={cn("relative overflow-hidden rounded-2xl", size === "sm" ? "h-28" : "aspect-[4/3]", coverClassName)}
          style={cornerMask(block, disc, fillet)}
        >
          {cover}
        </div>
        <span
          aria-hidden
          className="absolute bottom-0 right-0 flex items-center justify-center rounded-full bg-secondary text-secondary-foreground ring-1 ring-white/10 transition-[background-color,color,scale] duration-300 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100 group-hover:bg-primary group-hover:text-primary-foreground group-focus-visible:bg-primary group-focus-visible:text-primary-foreground"
          style={{ width: disc, height: disc }}
        >
          <ArrowUpRight
            className={cn(
              "transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0 motion-reduce:group-hover:translate-y-0",
              size === "sm" ? "size-4" : "size-5",
            )}
          />
        </span>
      </div>
      <span className={cn("block text-balance font-semibold tracking-tight text-strong", size === "sm" ? "mt-3 text-[15px]" : "mt-4 text-xl")}>
        {title}
      </span>
      {sub && <span className="mt-0.5 block text-xs leading-relaxed text-ink-2">{sub}</span>}
    </Link>
  );
}
