import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

// Atalho com o ícone grande e desfocado ao fundo e o mesmo ícone num ladrilho
// de vidro (desenho inspirado no SocialCard), nas cores da marca.

const TONES = {
  brand: "bg-gradient-to-br from-[#4d8dff] via-[#1f6bff] to-[#1a4fc4] text-white shadow-[0_14px_32px_-14px_rgb(31_107_255/0.8)]",
  navy: "bg-gradient-to-br from-[#13265a] to-[#0a1430] text-white ring-1 ring-inset ring-white/10 hover:ring-[#4d8dff]/50",
} as const;

export interface GlowCardProps {
  href: string;
  title: string;
  sub?: string;
  Icon: LucideIcon;
  tone?: keyof typeof TONES;
  className?: string;
}

export function GlowCard({ href, title, sub, Icon, tone = "navy", className }: GlowCardProps) {
  return (
    <Link
      href={href}
      className={cn(
        "group relative flex min-h-[7.75rem] flex-col justify-between gap-4 overflow-hidden rounded-2xl p-3.5 transition-[transform,box-shadow] duration-300 ease-out hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-reduce:transition-none motion-reduce:hover:translate-y-0",
        TONES[tone],
        className,
      )}
    >
      <Icon
        aria-hidden
        strokeWidth={1.5}
        className="pointer-events-none absolute -bottom-7 -right-6 size-28 opacity-[0.14] blur-[1.5px] transition-transform duration-500 ease-out group-hover:rotate-6 group-hover:scale-110 motion-reduce:transition-none"
      />
      <span
        aria-hidden
        className="relative grid size-10 place-items-center rounded-xl bg-white/15 ring-1 ring-white/20 backdrop-blur-sm"
      >
        <Icon className="size-5" strokeWidth={1.75} />
      </span>
      <span className="relative min-w-0">
        <span className="block text-[15px] font-semibold leading-tight">{title}</span>
        {sub && <span className="mt-0.5 block truncate text-xs text-white/70">{sub}</span>}
      </span>
    </Link>
  );
}
