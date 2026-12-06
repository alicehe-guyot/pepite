"use client";

import { useState, useTransition } from "react";
import { setToOrganize } from "./actions";

// « À organiser » sur un cadeau : prêt pour le jour J (une carte, un bon), mais il reste à faire
// ensuite (caler la date d'une soirée…). Le rappel reste dans l'Agenda tant qu'il n'est pas fait.
export function Organize({ giftId, what }: { giftId: string; what: string | null }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (value: string | null) =>
    start(async () => {
      setError(await setToOrganize(giftId, value));
      setEditing(false);
    });

  if (what !== null)
    return (
      <div className="flex items-center gap-2 rounded-xl bg-surface py-1 pl-3">
        <p className="min-w-0 flex-1 text-[14px]">
          <span className="font-semibold">À organiser</span>
          {what && <span className="text-muted"> : {what}</span>}
        </p>
        <button type="button" disabled={pending} onClick={() => run(null)} className="h-11 shrink-0 px-3 text-[15px] font-semibold text-accent disabled:opacity-60">
          Fait
        </button>
        {error && <span className="text-[14px] font-semibold text-accent">{error}</span>}
      </div>
    );

  if (editing)
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(text);
        }}
        className="flex gap-2"
      >
        <input
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Quoi ? (caler la date…)"
          aria-label="Ce qu'il reste à organiser"
          className="h-11 min-w-0 flex-1 rounded-xl bg-surface px-3 text-[16px] outline-accent placeholder:text-faint"
        />
        <button type="submit" disabled={pending} className="h-11 shrink-0 rounded-xl bg-accent px-4 text-[15px] font-semibold text-white disabled:opacity-60">
          Valider
        </button>
      </form>
    );

  return (
    <button type="button" onClick={() => setEditing(true)} className="h-11 self-start px-2 text-[15px] font-semibold text-muted">
      À organiser
    </button>
  );
}

// Agenda : rappel en une ligne, avec « Fait » pour l'enlever.
export function OrganizeDone({ giftId, label }: { giftId: string; label: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() => start(async () => setError(await setToOrganize(giftId, null)))}
        aria-label={`${label} : fait`}
        className="h-11 shrink-0 px-3 text-[15px] font-semibold text-accent disabled:opacity-60"
      >
        Fait
      </button>
      {error && <span className="text-[13px] font-semibold text-accent">{error}</span>}
    </>
  );
}
