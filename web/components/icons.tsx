import type { Icon } from "@/lib/status";

const PATHS: Record<Icon, React.ReactNode> = {
  check: <path d="M4 8.5l2.5 2.5L12 5.5" />,
  slow: (
    <>
      <path d="M8 4.5V8l2 1.5" />
      <circle cx="8" cy="8" r="5.5" />
    </>
  ),
  partial: (
    <>
      <path d="M2.5 8h4M9.5 8h4" />
      <path d="M6.5 5.5v5M9.5 5.5v5" />
    </>
  ),
  stop: (
    <>
      <path d="M5.2 2.5h5.6l2.7 2.7v5.6l-2.7 2.7H5.2l-2.7-2.7V5.2z" />
      <path d="M6 6l4 4M10 6l-4 4" />
    </>
  ),
  info: (
    <>
      <circle cx="8" cy="8" r="5.5" />
      <path d="M8 7.5v3.5M8 5.2v.1" />
    </>
  ),
  moon: <path d="M12.5 9.5A5 5 0 016.5 3.5a5 5 0 106 6z" />,
  question: (
    <>
      <circle cx="8" cy="8" r="5.5" />
      <path d="M6.5 6.5a1.5 1.5 0 113 .2c0 1-1.5 1.1-1.5 2.1M8 11v.1" />
    </>
  ),
};

export function StatusIcon({ icon, className }: { icon: Icon; className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className ?? "size-4"}
    >
      {PATHS[icon]}
    </svg>
  );
}
