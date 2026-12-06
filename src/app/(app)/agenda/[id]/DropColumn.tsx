"use client";

import { useState, useTransition, type ReactNode } from "react";
import type { Step } from "@/lib/agenda";
import { moveGift } from "../actions";

// Une colonne de la vue Colonnes : on y dépose une carte pour passer le cadeau à cette étape.
// « À trouver » ne reçoit rien : retirer un cadeau passe par « Changer d'avis ». « Pas de cadeau » non plus :
// ça se décide sur une personne sans cadeau.
export function DropColumn({ step, children }: { step: Step; children: ReactNode }) {
  const [over, setOver] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const target = step === "to_find" || step === "skipped" ? null : step;

  return (
    <section
      onDragOver={(e) => {
        if (!target || !e.dataTransfer.types.includes("application/x-pepite-gift")) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
      }}
      onDrop={(e) => {
        setOver(false);
        const data = e.dataTransfer.getData("application/x-pepite-gift");
        if (!target || !data) return;
        e.preventDefault();
        const { id, from } = JSON.parse(data) as { id: string; from: Step };
        if (from === target) return;
        start(async () => setError(await moveGift(id, target)));
      }}
      className={`flex min-h-40 flex-col gap-2 rounded-2xl p-1 transition-shadow ${over ? "ring-2 ring-accent" : ""} ${pending ? "opacity-60" : ""}`}
    >
      {children}
      {error && <span className="text-[14px] font-semibold text-accent">{error}</span>}
    </section>
  );
}
