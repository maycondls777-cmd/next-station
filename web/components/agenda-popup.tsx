"use client";

import { ArrowUpRight, CalendarDays, MapPin, Sparkles } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { AGENDA, AGENDA_LINE_COLORS, AGENDA_SEEN_KEY, AGENDA_SOURCES, agendaActive, type AgendaItem } from "@/lib/city-agenda";
import { LineBadge } from "./status";
import { SEEN_KEY, Shell } from "./support";

// Aviso com a agenda do fim de semana perto do metrô. Aparece uma vez por
// agenda (a chave muda junto com AGENDA.id), só dentro do período e nunca por
// cima das boas-vindas: quem chega pela primeira vez vê as boas-vindas antes.

const TZ = "America/Sao_Paulo";
const fmtDay = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: TZ });

/** "11 a 13 de dezembro", a partir das datas da agenda. */
function agendaRange() {
  const start = new Date(AGENDA.startsAt);
  const end = new Date(AGENDA.endsAt);
  const day = new Intl.DateTimeFormat("pt-BR", { day: "numeric", timeZone: TZ });
  const full = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", timeZone: TZ });
  return `${day.format(start)} a ${full.format(end)}`;
}

function Item({ item, onNavigate }: { item: AgendaItem; onNavigate: () => void }) {
  return (
    <li className="rounded-xl border border-rule bg-surface/60 p-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h4 className="text-[15px] font-semibold leading-snug text-strong">{item.title}</h4>
          <p className="mt-0.5 flex items-center gap-1 text-xs text-ink-2">
            <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
            {item.place}
          </p>
        </div>
        {item.free && (
          <span className="shrink-0 rounded-full bg-good/15 px-2 py-0.5 text-[11px] font-semibold text-good ring-1 ring-inset ring-good/30">
            Grátis
          </span>
        )}
      </div>
      <ul className="mt-2.5 space-y-1">
        {item.when.map((w) => (
          <li key={w} className="flex gap-2 text-[13px] leading-relaxed text-ink">
            <span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-brand-2" aria-hidden="true" />
            {w}
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <ul className="flex flex-wrap gap-1.5" aria-label="Estações mais próximas">
          {item.stations.map((s) => (
            <li key={s.id}>
              <Link
                href={`/rede?estacao=${s.id}`}
                onClick={onNavigate}
                title={`Ver ${s.name} no mapa`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rule bg-surface-1 py-1 pl-1 pr-2 text-xs font-medium text-strong transition hover:border-brand-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-2"
              >
                <span className="flex gap-0.5">
                  {s.lines.map((l) => (
                    <LineBadge key={l} id={l} color={AGENDA_LINE_COLORS[l]} size="sm" />
                  ))}
                </span>
                {s.name}
              </Link>
            </li>
          ))}
        </ul>
        <p className="text-[11px] text-ink-2">
          Fonte:{" "}
          {item.sources.map((k, i) => (
            <span key={k}>
              {i > 0 && ", "}
              <a
                href={AGENDA_SOURCES[k].url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 rounded-sm underline decoration-rule underline-offset-2 hover:text-brand-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-2"
              >
                {AGENDA_SOURCES[k].label}
                <ArrowUpRight className="size-3" aria-hidden="true" />
              </a>
            </span>
          ))}
        </p>
      </div>
    </li>
  );
}

export function AgendaPopup() {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!agendaActive()) return;
    let show = false;
    try {
      show = localStorage.getItem(SEEN_KEY) === "1" && localStorage.getItem(AGENDA_SEEN_KEY) !== "1";
    } catch {
      // sem storage: não mostra, para não repetir a cada página
    }
    if (!show) return;
    const t = window.setTimeout(() => {
      if (!ref.current?.open && !document.querySelector("dialog[open]")) ref.current?.showModal();
    }, 1200);
    return () => window.clearTimeout(t);
  }, []);

  const remember = () => {
    try {
      localStorage.setItem(AGENDA_SEEN_KEY, "1");
    } catch {
      // ignora
    }
  };

  return (
    <Shell dialogRef={ref} labelledBy="agenda-titulo" onClose={remember} width="w-[min(40rem,calc(100%-2rem))]">
      <div className="flex items-start gap-3 pr-8">
        <span
          className="grid size-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#4d8dff] to-[#1a5fe6] text-white shadow-[0_8px_20px_-10px_#1f6bff]"
          aria-hidden="true"
        >
          <Sparkles className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-sm font-medium text-brand-2">
            <CalendarDays className="size-4" aria-hidden="true" />
            Agenda · {agendaRange()}
          </p>
          <h2 id="agenda-titulo" className="mt-0.5 text-balance text-xl font-bold tracking-tight text-strong">
            {AGENDA.title}
          </h2>
          <p className="mt-0.5 text-sm text-ink-2">{AGENDA.subtitle}</p>
        </div>
      </div>

      {AGENDA.groups.map((g) => (
        <section key={g.title} aria-labelledby={`agenda-${g.title}`}>
          <h3 id={`agenda-${g.title}`} className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-2">
            {g.title}
          </h3>
          <ul className="space-y-2">
            {g.items.map((item) => (
              <Item key={item.id} item={item} onNavigate={() => ref.current?.close()} />
            ))}
          </ul>
        </section>
      ))}

      <p className="text-xs text-ink-2">
        Programação divulgada pela Prefeitura e pelos organizadores, conferida em {fmtDay.format(new Date(AGENDA.checked + "T12:00:00-03:00"))}. Pode mudar: confira a fonte antes de
        sair. O Nextsampa não organiza nem tem ligação com os eventos.
      </p>
      <button
        type="button"
        onClick={() => ref.current?.close()}
        className="h-11 w-full rounded-lg bg-brand text-sm font-semibold text-white transition hover:bg-brand-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-2 focus-visible:ring-offset-2 focus-visible:ring-offset-surface-1"
      >
        Entendi
      </button>
    </Shell>
  );
}
