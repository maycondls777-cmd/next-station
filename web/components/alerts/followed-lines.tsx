"use client";

import { BellRing } from "lucide-react";
import Link from "next/link";
import { LineBadge, StatusPill } from "@/components/status";
import type { CurrentLine } from "@/lib/types";
import { useAlerts } from "./alerts-provider";

/** "Suas linhas": as linhas com alerta ligado neste aparelho e a situação agora. */
export function FollowedLines({ lines }: { lines: CurrentLine[] }) {
  const { prefs } = useAlerts();
  const mine = lines.filter((l) => prefs.lines.includes(l.line_id));
  if (!mine.length) return null;
  return (
    <div className="mt-3 rounded-xl bg-surface-1 p-3">
      <p className="flex items-center gap-1.5 text-xs font-semibold text-strong">
        <BellRing className="size-3.5 text-brand" aria-hidden="true" /> Suas linhas
      </p>
      <ul className="mt-2 space-y-1.5">
        {mine.map((l) => (
          <li key={l.line_id}>
            <Link href={`/linha/${l.line_id}`} className="flex items-center gap-2.5">
              <LineBadge id={l.line_id} color={l.color_hex} size="sm" />
              <StatusPill status={l.is_stale ? null : l.status} />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
