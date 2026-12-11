import { STATUS, type Tone } from "@/lib/status";
import type { LineStatus } from "@/lib/types";
import { StatusIcon } from "./icons";

export const TONE_TEXT: Record<Tone, string> = {
  good: "text-good",
  warning: "text-warning",
  serious: "text-serious",
  critical: "text-critical",
  neutral: "text-neutral",
  muted: "text-ink-2",
};

export const TONE_BG: Record<Tone, string> = {
  good: "bg-good",
  warning: "bg-warning",
  serious: "bg-serious",
  critical: "bg-critical",
  neutral: "bg-neutral",
  muted: "bg-muted",
};

/** Ícone colorido + rótulo em tinta de texto. */
export function StatusPill({ status, size = "md" }: { status: LineStatus | null; size?: "md" | "lg" }) {
  const meta = status ? STATUS[status] : { label: "Sem leitura", tone: "muted" as const, icon: "question" as const };
  return (
    <span className={`inline-flex items-center gap-1.5 font-medium ${size === "lg" ? "text-lg" : "text-sm"}`}>
      <StatusIcon icon={meta.icon} className={`${size === "lg" ? "size-5" : "size-4"} ${TONE_TEXT[meta.tone]}`} />
      {meta.label}
    </span>
  );
}

/** Texto escuro sobre cores claras (ex.: Amarela), claro sobre as demais. */
function inkFor(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const luminance = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return luminance > 0.35 ? "#191919" : "#ffffff";
}

const BADGE_SIZE = {
  sm: "size-6 rounded text-xs",
  md: "size-9 rounded-md text-base",
  hero: "size-9 rounded-lg text-base sm:size-10 sm:text-[17px] shadow-[0_6px_16px_-8px_rgb(0_0_0/0.8)]",
  lg: "size-14 rounded-xl text-2xl",
};

export function LineBadge({ id, color, size = "md" }: { id: number; color: string; size?: keyof typeof BADGE_SIZE }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center font-bold tabular-nums ring-1 ring-inset ring-black/10 ${BADGE_SIZE[size]}`}
      style={{ backgroundColor: color, color: inkFor(color) }}
      aria-label={`Linha ${id}`}
    >
      {id}
    </span>
  );
}
