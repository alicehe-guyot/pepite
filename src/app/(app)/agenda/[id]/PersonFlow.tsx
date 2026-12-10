"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import type { EventGift, Step } from "@/lib/agenda";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Lock } from "@/components/Lock";
import { RatingPicker } from "../../carnet/offerts/RatingPicker";
import { Organize } from "../Organize";
import { chooseIdea, createForPerson, dropGift, giveGift, moveGift, removePerson, setGiftPrice, setGiftSecret, setGiftStep, setSkipped } from "../actions";

const LABEL: Record<Step, string> = { to_find: "À trouver", chosen: "Choisi", ordered: "Acheté", ready: "Prêt", given: "Offert", skipped: "Pas de cadeau" };
const BG: Record<Step, string> = { to_find: "bg-todo", chosen: "bg-progress", ordered: "bg-progress", ready: "bg-ready", given: "bg-ready", skipped: "bg-past" };
const DOT: Record<Step, string> = { to_find: "bg-todo-dot", chosen: "bg-progress-dot", ordered: "bg-progress-dot", ready: "bg-ready-dot", given: "bg-ready-dot", skipped: "bg-past-dot" };
const euros = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
const STEPS: Step[] = ["chosen", "ordered", "ready", "given"];

const primary = "h-11 rounded-xl bg-accent px-4 text-[15px] font-semibold text-white disabled:opacity-60";
const quiet = "h-11 px-2 text-[15px] font-semibold text-muted disabled:opacity-60";

type Candidate = { id: string; title: string; note: string | null };

// Une personne dans un événement : son étape, et ce qu'il y a à faire pour passer à la suivante (#40).
export function PersonFlow({
  eventId,
  occurrence,
  person,
  candidates,
  defaultOpen,
  inColumn = false,
}: {
  eventId: string;
  occurrence: string; // date de l'occurrence affichée (AAAA-MM-JJ), pour « Pas de cadeau »
  person: { id: string; slug: string; name: string; step: Step; gift: EventGift | null };
  candidates: Candidate[];
  defaultOpen: boolean;
  inColumn?: boolean; // vue Colonnes : carte resserrée (l'étape est le titre de la colonne), qu'on glisse
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [buying, setBuying] = useState(false);
  const [giving, setGiving] = useState(false);
  const [pickup, setPickup] = useState("");
  const [price, setPrice] = useState("");
  const [newMessage, newAction, newPending] = useActionState(createForPerson.bind(null, eventId, person.id), null);
  const run = (fn: () => Promise<string | null | void>) => start(async () => setError((await fn()) ?? null));
  const { step, gift } = person;

  return (
    <li
      draggable={inColumn && gift !== null}
      onDragStart={(e) => {
        if (!gift) return;
        e.dataTransfer.setData("application/x-pepite-gift", JSON.stringify({ id: gift.id, from: step }));
        e.dataTransfer.effectAllowed = "move";
      }}
      className={`flex flex-col rounded-2xl ${BG[step]} ${inColumn && gift ? "cursor-grab active:cursor-grabbing" : ""}`}
    >
      <div className="flex items-center">
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className={`flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2 pl-3 text-left ${inColumn ? "pr-3" : ""}`}>
          <span aria-hidden="true" className={`h-3 w-3 shrink-0 rounded-full ${DOT[step]}`} />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="flex items-baseline justify-between gap-2">
              <span className={`${inColumn ? "[overflow-wrap:anywhere]" : "truncate"} text-[16px] font-semibold`}>{person.name}</span>
              {!inColumn && <span className="shrink-0 text-[13px] font-semibold">{LABEL[step]}</span>}
            </span>
            <span className={`${inColumn ? "line-clamp-2" : "truncate"} text-[14px] text-muted`}>
              {gift?.secret && (
                <span role="img" aria-label="Secret" className="mr-1 inline-block align-[-1px] text-accent">
                  <Lock size={13} />
                </span>
              )}
              {gift ? [gift.title, gift.pricePaid == null ? null : euros.format(gift.pricePaid)].filter(Boolean).join(" · ") : candidates.length ? `${candidates.length} ${candidates.length > 1 ? "idées" : "idée"}` : "Aucune idée"}
              {gift?.toOrganize != null && <span className="ml-2 rounded-full bg-bg px-2 py-0.5 text-[12px] font-semibold text-ink">À organiser</span>}
            </span>
          </span>
        </button>
        {!inColumn && (
        <form action={removePerson.bind(null, eventId, person.id)}>
          <button type="submit" aria-label={`Retirer ${person.name} de l'événement`} className="flex h-14 w-11 items-center justify-center text-muted">
            <svg width="14" height="14" viewBox="0 0 14 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M2 2l10 10M12 2L2 12" />
            </svg>
          </button>
        </form>
        )}
      </div>

      {open && (
        <div className="mx-1.5 mb-1.5 flex flex-col gap-3 rounded-2xl bg-bg p-3">
          {gift ? (
            <>
              <ol className="flex gap-1" aria-label="Étapes">
                {STEPS.map((s) => (
                  <li key={s} className={`h-1.5 flex-1 rounded ${STEPS.indexOf(s) <= STEPS.indexOf(step) ? DOT[step] : "bg-surface"}`} title={LABEL[s]} />
                ))}
              </ol>
              <div className="flex items-center justify-between gap-2">
                <p className="text-[16px] font-semibold">{gift.title}</p>
                {step !== "given" && (
                  <button
                    type="button"
                    disabled={pending}
                    aria-pressed={gift.secret}
                    onClick={() => run(() => setGiftSecret(gift.id, !gift.secret))}
                    className={`h-11 shrink-0 rounded-full px-4 text-[14px] font-semibold disabled:opacity-60 ${gift.secret ? "bg-accent text-white" : "bg-surface text-muted"}`}
                  >
                    Secret
                  </button>
                )}
              </div>
              {step === "ordered" && gift.needsPickup && <p className="text-[14px]">À récupérer{gift.pickupPlace ? ` : ${gift.pickupPlace}` : ""}</p>}
              {!buying && (
                <form action={async (data) => setError(await setGiftPrice(gift.id, String(data.get("price") ?? "")))} className="flex flex-wrap items-end gap-2">
                  <label className="flex min-w-0 flex-1 flex-col gap-1 text-[14px]">
                    Prix payé (€)
                    <input key={gift.pricePaid} name="price" inputMode="decimal" pattern="[0-9]{1,8}([.,][0-9]{1,2})?" defaultValue={gift.pricePaid == null ? "" : String(gift.pricePaid).replace(".", ",")} className="h-11 min-w-0 rounded-xl bg-surface px-3 text-[16px] outline-accent" />
                  </label>
                  <button type="submit" className={quiet}>Enregistrer</button>
                </form>
              )}
              <Organize giftId={gift.id} what={gift.toOrganize} />

              {step === "chosen" &&
                (buying ? (
                  <div className="flex flex-col gap-2">
                    <input
                      value={pickup}
                      onChange={(e) => setPickup(e.target.value)}
                      placeholder="À récupérer où ? (sinon vide)"
                      aria-label="Lieu de retrait"
                      className="h-11 rounded-xl bg-surface px-3 text-[16px] outline-accent placeholder:text-faint"
                    />
                    <input
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      inputMode="decimal"
                      placeholder="Prix payé en € (facultatif)"
                      aria-label="Prix payé en euros"
                      className="h-11 rounded-xl bg-surface px-3 text-[16px] outline-accent placeholder:text-faint"
                    />
                    <button type="button" disabled={pending} onClick={() => start(async () => {
                        const message = await setGiftStep(gift.id, "ordered", pickup, price);
                        setError(message);
                        if (!message) setBuying(false);
                      })} className={primary}>
                      Valider l&apos;achat
                    </button>
                  </div>
                ) : (
                  <button type="button" onClick={() => {
                      setPickup("");
                      setPrice(gift.pricePaid == null ? "" : String(gift.pricePaid).replace(".", ","));
                      setBuying(true);
                    }} className={primary}>
                    Acheté
                  </button>
                ))}
              {step === "ordered" && (
                <button type="button" disabled={pending} onClick={() => run(() => setGiftStep(gift.id, "ready"))} className={primary}>
                  Prêt
                </button>
              )}
              {step === "ready" &&
                (giving ? (
                  <RatingPicker pending={pending} onRate={(r, c) => run(() => giveGift(gift.id, r, c))} onLater={() => run(() => giveGift(gift.id, null))} />
                ) : (
                  <button type="button" onClick={() => setGiving(true)} className={primary}>
                    Offert
                  </button>
                ))}
              {step !== "given" && (
                <details>
                  <summary className="cursor-pointer py-2 text-[15px] font-semibold text-muted">Changer le statut</summary>
                  {step === "ready" && (
                    <button type="button" disabled={pending} className={quiet} onClick={() => {
                      setGiving(false);
                      run(() => moveGift(gift.id, "ordered"));
                    }}>Revenir à Acheté</button>
                  )}
                  {step !== "chosen" && (
                    <button type="button" disabled={pending} className={quiet} onClick={() => {
                      setGiving(false);
                      run(() => moveGift(gift.id, "chosen"));
                    }}>Revenir à Choisi</button>
                  )}
                  <ConfirmButton label="Retirer le cadeau" action={() => dropGift(gift.id)} />
                </details>
              )}
            </>
          ) : step === "skipped" ? (
            <div className="flex items-center justify-between gap-2">
              <p className="text-[15px] text-muted">Rien à offrir cette fois</p>
              <button type="button" disabled={pending} onClick={() => run(() => setSkipped(eventId, person.id, null))} className="h-11 shrink-0 rounded-xl bg-surface px-4 text-[15px] font-semibold text-accent disabled:opacity-60">
                Annuler
              </button>
            </div>
          ) : (
            <>
              {candidates.length > 0 && (
                <ul className="flex flex-col gap-1">
                  {candidates.map((c) => (
                    <li key={c.id} className="flex items-center gap-2">
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="text-[15px] font-semibold">{c.title}</span>
                        {c.note && <span className="line-clamp-1 text-[13px] text-muted">{c.note}</span>}
                      </span>
                      <button type="button" disabled={pending} onClick={() => run(() => chooseIdea(eventId, c.id))} className="h-11 shrink-0 rounded-xl bg-surface px-3 text-[15px] font-semibold text-accent disabled:opacity-60">
                        Retenir
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <form action={newAction} className="flex flex-wrap gap-2">
                <input
                  name="title"
                  required
                  autoComplete="off"
                  placeholder="Nouvelle idée"
                  aria-label="Nouvelle idée"
                  className="h-11 min-w-0 flex-1 rounded-xl bg-surface px-3 text-[16px] outline-accent placeholder:text-faint"
                />
                <button type="submit" disabled={newPending} className={primary}>
                  Ajouter aux idées
                </button>
                <button type="submit" name="intent" value="retain" disabled={newPending} className={quiet}>
                  Retenir pour cet événement
                </button>
                <label className="flex h-11 cursor-pointer items-center rounded-full bg-surface px-4 text-[14px] font-semibold text-muted has-checked:bg-accent has-checked:text-white">
                  <input type="checkbox" name="secret" value="1" className="sr-only" />
                  Secret
                </label>
              </form>
              {newMessage && <span className="text-[14px] font-semibold text-accent">{newMessage}</span>}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Link href={`/carnet/${person.slug}`} className="flex min-h-11 w-fit items-center text-[15px] font-semibold text-accent">
                  Fiche et brief Instinct
                </Link>
                <button type="button" disabled={pending} onClick={() => run(() => setSkipped(eventId, person.id, occurrence))} className={quiet}>
                  Pas de cadeau
                </button>
              </div>
            </>
          )}
          {error && <span className="text-[14px] font-semibold text-accent">{error}</span>}
        </div>
      )}
    </li>
  );
}
