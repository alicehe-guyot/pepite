"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState, useTransition } from "react";
import type { Idea } from "@/lib/ideas";
import { Empty } from "@/components/Empty";
import { Lock } from "@/components/Lock";
import { RatingPicker } from "../offerts/RatingPicker";
import { markGiven } from "./actions";
import { DeleteButton } from "./DeleteButton";

// Une ligne par idée : titre, destinataires, catégorie.
// Coche : passer en offerte, la note est demandée tout de suite (« Plus tard » possible).
function IdeaRow({ idea: i, beforeChange }: { idea: Idea; beforeChange: () => void }) {
  const [giving, setGiving] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const details = [i.recipients.map((r) => r.name).join(", ") || "À trier", ...i.categories].join(", ");
  const give = (rating: "wow" | "worked" | "miss" | null, comment = "") =>
    start(async () => {
      beforeChange();
      const message = await markGiven(i.id, rating, comment);
      setError(message);
      if (!message) setGiving(false);
    });

  return (
    <li data-idea={i.id} className="flex flex-col rounded-2xl bg-surface">
      <div className="flex items-start">
        {i.imageUrl && (
          <Link href={`/carnet/idees/${i.id}`} className="ml-1.5 mt-1.5 h-14 w-14 shrink-0 overflow-hidden rounded-xl" tabIndex={-1} aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={i.imageUrl} alt="" className="h-full w-full object-cover" />
          </Link>
        )}
        <Link href={`/carnet/idees/${i.id}`} className="flex min-h-[56px] min-w-0 flex-1 flex-col justify-center gap-0.5 py-2.5 pl-3">
          <span className="text-[16px] font-semibold [overflow-wrap:anywhere]">
            {i.secret && (
              <span role="img" aria-label="Secret" className="mr-1.5 inline-block align-[-1px] text-accent">
                <Lock />
              </span>
            )}
            {i.title}
          </span>
          <span className="truncate text-[14px] text-muted">{details}</span>
          {i.note && <span className="line-clamp-2 text-[14px]">{i.note}</span>}
        </Link>
        <button
          type="button"
          onClick={() => setGiving(!giving)}
          aria-expanded={giving}
          aria-label={`${i.title} : offerte`}
          className={`mt-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${giving ? "bg-ready text-ready-dot" : "text-faint"}`}
        >
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3.5 9.5l3.5 3.5 7.5-8" />
          </svg>
        </button>
        <DeleteButton id={i.id} title={i.title} onBeforeDelete={beforeChange} />
      </div>
      {giving && (
        <div className="flex flex-col gap-1 px-1.5 pb-1.5">
          <span className="px-1.5 text-[14px] font-semibold">Offerte, ça a plu ?</span>
          <RatingPicker pending={pending} onRate={(r, c) => give(r, c)} onLater={() => give(null)} />
          {error && <span className="px-1.5 text-[14px] font-semibold text-accent">{error}</span>}
        </div>
      )}
    </li>
  );
}

export function IdeaList({ ideas, empty = "Aucune idée" }: { ideas: Idea[]; empty?: string }) {
  const list = useRef<HTMLUListElement>(null);
  const position = useRef<{ id: string; next: string | undefined; top: number; scrollY: number } | null>(null);

  function rememberPosition() {
    const rows = [...(list.current?.querySelectorAll<HTMLLIElement>("[data-idea]") ?? [])];
    const index = rows.findIndex((row) => row.getBoundingClientRect().bottom > 0);
    const row = rows[index];
    if (row?.dataset.idea) {
      position.current = {
        id: row.dataset.idea,
        next: rows[index + 1]?.dataset.idea,
        top: row.getBoundingClientRect().top,
        scrollY: window.scrollY,
      };
    }
  }

  useLayoutEffect(() => {
    const saved = position.current;
    position.current = null;
    if (!saved) return;
    const rows = list.current?.querySelectorAll<HTMLLIElement>("[data-idea]");
    const row = [...(rows ?? [])].find((item) => item.dataset.idea === saved.id)
      ?? [...(rows ?? [])].find((item) => item.dataset.idea === saved.next);
    window.scrollTo({ top: row ? window.scrollY + row.getBoundingClientRect().top - saved.top : saved.scrollY, behavior: "instant" });
  }, [ideas]);

  if (!ideas.length) return <Empty>{empty}</Empty>;
  return (
    <ul ref={list} className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
      {ideas.map((i) => (
        <IdeaRow key={i.id} idea={i} beforeChange={rememberPosition} />
      ))}
    </ul>
  );
}
