"use client";

import { useState, useTransition } from "react";
import type { EventStatus } from "@/lib/agenda";
import { setEventStatus } from "./actions";

const LABEL = { todo: "Pas commencé", progress: "En cours", ready: "Prêt" } as const;
type Manual = keyof typeof LABEL;

// Le statut d'un événement se calcule à partir des cadeaux. On peut le forcer à la main (#39) :
// « Changer » propose les 3 statuts ; un statut forcé se signale et s'annule (retour d'Alice :
// « Auto (En cours) » n'était pas compris).
export function StatusSelect({ eventId, occurrence, status, auto }: { eventId: string; occurrence: string; status: EventStatus; auto: EventStatus }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  if (auto === "past" || auto === "skip") return null;
  const manual = status !== auto;
  const set = (v: Manual | null) =>
    start(async () => {
      await setEventStatus(eventId, occurrence, v === auto ? null : v);
      setOpen(false);
    });

  if (open)
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        {(Object.keys(LABEL) as Manual[]).map((k) => (
          <button
            key={k}
            type="button"
            disabled={pending}
            aria-pressed={status === k}
            onClick={() => set(k)}
            className={`h-11 rounded-full px-4 text-[14px] font-semibold disabled:opacity-60 ${status === k ? "bg-accent text-white" : "bg-surface"}`}
          >
            {LABEL[k]}
          </button>
        ))}
        <button type="button" onClick={() => setOpen(false)} className="h-11 px-2 text-[14px] font-semibold text-muted">
          Fermer
        </button>
      </div>
    );

  return (
    <div className="flex flex-wrap items-center gap-x-1 text-[14px]">
      {manual && <span className="text-muted">Mis à la main, selon les cadeaux : {LABEL[auto as Manual]}</span>}
      {manual && (
        <button type="button" disabled={pending} onClick={() => set(null)} className="h-11 px-2 font-semibold text-accent disabled:opacity-60">
          Annuler
        </button>
      )}
      <button type="button" onClick={() => setOpen(true)} className={`h-11 font-semibold text-accent ${manual ? "px-2" : "pr-2"}`}>
        Changer le statut
      </button>
    </div>
  );
}
