"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface SocialCardProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  /** Platform or profile name shown at the bottom of the card */
  name: string;
  /** Optional secondary line, e.g. a handle or follower count */
  subtitle?: string;
  /** Tailwind background classes for the card, e.g. "bg-gradient-to-br from-sky-400 to-blue-600" */
  gradient?: string;
  /** Tailwind text color classes for the title */
  textColor?: string;
  /** Tailwind background classes for the small icon tile */
  iconBg?: string;
  /** Large logo rendered blurred in the background */
  largeLogo: React.ReactNode;
  /** Small logo rendered in the icon tile */
  smallLogo: React.ReactNode;
}

export const SocialCard = React.forwardRef<HTMLButtonElement, SocialCardProps>(
  (
    {
      name,
      subtitle,
      gradient = "bg-gradient-to-br from-neutral-800 to-neutral-950",
      textColor = "text-white",
      iconBg = "bg-white/15",
      largeLogo,
      smallLogo,
      className,
      type = "button",
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        type={type}
        aria-label={subtitle ? `${name}, ${subtitle}` : name}
        className={cn(
          "group relative flex aspect-[34/35] w-full max-w-[340px] flex-col justify-between overflow-hidden rounded-3xl p-6 text-left",
          "shadow-md ring-1 ring-black/5 transition-[transform,box-shadow] duration-300 ease-out",
          "hover:-translate-y-1 hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
          "motion-reduce:transition-none motion-reduce:hover:translate-y-0",
          gradient,
          className
        )}
        {...props}
      >
        <div
          aria-hidden
          className={cn(
            "pointer-events-none absolute -bottom-10 -right-10 size-[260px] opacity-20 blur-sm transition-transform duration-500 ease-out group-hover:scale-110 group-hover:rotate-6 motion-reduce:transition-none [&_svg]:size-full",
            textColor
          )}
        >
          {largeLogo}
        </div>

        <div
          aria-hidden
          className={cn(
            "relative z-10 flex size-16 items-center justify-center rounded-2xl backdrop-blur-sm [&_svg]:size-9",
            iconBg,
            textColor
          )}
        >
          {smallLogo}
        </div>

        <div className={cn("relative z-10", textColor)}>
          <p className="text-3xl font-semibold tracking-tight">{name}</p>
          {subtitle && <p className="mt-1 text-sm opacity-75">{subtitle}</p>}
        </div>
      </button>
    );
  }
);
SocialCard.displayName = "SocialCard";

export default SocialCard;
