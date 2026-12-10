import Link from "next/link";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/BackLink";
import { eventsBetween, getEvent, STEP_LABEL, type EventGift, type EventPerson, type Step } from "@/lib/agenda";
import { listGroups } from "@/lib/groups";
import { ideasFor, listIdeas } from "@/lib/ideas";
import { listPersons } from "@/lib/persons";
import { STATUS } from "../ui";
import { StatusSelect } from "../StatusSelect";
import { AddPerson } from "./AddPerson";
import { DropColumn } from "./DropColumn";
import { PersonFlow } from "./PersonFlow";

const date = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

const euros = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });

function summarizeGifts(gifts: EventGift[]) {
  const priced = gifts.flatMap((gift) => gift.pricePaid == null ? [] : [Math.round(gift.pricePaid * 100)]);
  const total = priced.reduce((sum, cents) => sum + cents, 0) / 100;
  return { total, priced: priced.length, missing: gifts.length - priced.length };
}

// Filtres pour un événement à plusieurs (Noël) : faire les courses d'un coup, voir qui reste.
const FILTERS: { key: string; label: string; keep: (p: EventPerson) => boolean }[] = [
  { key: "", label: "Tous", keep: () => true },
  { key: "a-trouver", label: "À trouver", keep: (p) => p.step === "to_find" },
  { key: "a-acheter", label: "À acheter", keep: (p) => p.step === "chosen" },
  { key: "a-preparer", label: "À préparer", keep: (p) => p.step === "ordered" },
  { key: "prets", label: "Prêts", keep: (p) => p.step === "ready" || p.step === "given" },
  { key: "sans", label: "Pas de cadeau", keep: (p) => p.step === "skipped" },
];

// Vue Colonnes : une colonne par étape, pour voir d'un coup où en est chacun. On y glisse les cartes.
const COLUMNS: Step[] = ["to_find", "chosen", "ordered", "ready", "given"];
const COLUMN_BG: Record<Step, string> = { to_find: "bg-todo", chosen: "bg-progress", ordered: "bg-progress", ready: "bg-ready", given: "bg-ready", skipped: "bg-past" };

export default async function EventPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ filtre?: string; vue?: string }> }) {
  const { id } = await params;
  const { filtre = "", vue } = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [event, ideas, groups, people] = await Promise.all([getEvent(id), listIdeas(), listGroups(), listPersons()]);
  if (!event) notFound();

  const budget = summarizeGifts(event.gifts);
  const year = event.date.getUTCFullYear();
  const yearEvents = await eventsBetween(new Date(Date.UTC(year, 0, 1)), new Date(Date.UTC(year, 11, 31)));
  const membersByGroup = new Map(groups.map((group) => [group.id, group.members.map((member) => member.id)]));
  const personBudget = new Map<string, { total: number; events: Set<string>; missing: number }>();
  for (const occasion of yearEvents) {
    for (const gift of occasion.gifts) {
      const recipients = [...new Set([...gift.personIds, ...gift.groupIds.flatMap((id) => membersByGroup.get(id) ?? [])])];
      const cents = gift.pricePaid == null ? null : Math.round(gift.pricePaid * 100);
      for (const [index, personId] of recipients.sort().entries()) {
        const entry = personBudget.get(personId) ?? { total: 0, events: new Set<string>(), missing: 0 };
        if (cents == null) {
          entry.missing++;
        } else {
          // Répartit aussi les centimes restants pour conserver le total exact.
          entry.total += Math.floor(cents / recipients.length) + Number(index < cents % recipients.length);
          entry.events.add(occasion.id);
        }
        personBudget.set(personId, entry);
      }
    }
  }

  const inEvent = new Set(event.persons.map((p) => p.id));
  const suggestions = [...people.filter((p) => !inEvent.has(p.id)).map((p) => p.name), ...groups.map((g) => g.name)];
  const single = event.persons.length === 1;
  const filter = FILTERS.find((f) => f.key === filtre) ?? FILTERS[0];
  const shown = event.persons.filter(filter.keep);
  const s = STATUS[event.status];
  const columns = !single && vue === "colonnes";
  const flow = (p: EventPerson, inColumn = false) => {
    const myGroups = groups.filter((g) => g.members.some((m) => m.id === p.id)).map((g) => g.id);
    const candidates = ideasFor(ideas, p.id, myGroups)
      .filter((i) => !i.given)
      .map((i) => ({ id: i.id, title: i.title, note: i.note }));
    return <PersonFlow key={p.id} eventId={event.id} person={p} candidates={candidates} occurrence={event.date.toISOString().slice(0, 10)} defaultOpen={single} inColumn={inColumn} />;
  };
  const tab = (active: boolean) =>
    `flex h-11 flex-1 items-center justify-center rounded-xl text-[15px] font-semibold ${active ? "bg-bg text-accent shadow-sm" : "text-muted"}`;

  return (
    <div className="flex flex-col gap-5">
      <BackLink href="/agenda">Agenda</BackLink>
      <div className="flex flex-col gap-1">
        <h1 className="text-[24px] font-bold leading-tight">{event.title}</h1>
        <p className="text-[15px] text-muted first-letter:uppercase">
          {date.format(event.date)}, {event.daysLeft === 0 ? "aujourd'hui" : event.daysLeft < 0 ? `il y a ${-event.daysLeft} j` : `dans ${event.daysLeft} j`}
        </p>
        <p className="flex items-center gap-2 text-[15px] font-semibold">
          <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${s.dot}`} />
          {s.label}
          {!single && (
            <span className="text-muted">
              {event.found}/{event.counted} prêts
            </span>
          )}
        </p>
        <StatusSelect eventId={event.id} occurrence={event.date.toISOString().slice(0, 10)} status={event.status} auto={event.auto} />
      </div>

      {event.gifts.length > 0 && (
        <section aria-label="Budget" className="flex flex-col gap-2 rounded-2xl bg-surface p-3 text-[15px] md:max-w-2xl">
          <h2 className="font-bold">Budget de l’événement</h2>
          {budget.priced > 0 && (
            <p>{euros.format(budget.total)} renseignés · {euros.format(budget.total / budget.priced)} en moyenne par cadeau renseigné</p>
          )}
          {budget.missing > 0 && (
            <p className="text-muted">{budget.missing} {budget.missing === 1 ? "cadeau sans prix" : "cadeaux sans prix"}</p>
          )}
          <details>
            <summary className="cursor-pointer font-semibold">Par personne en {year}</summary>
            <p className="my-2 text-muted">Les cadeaux communs sont répartis à parts égales. La moyenne porte sur les événements avec un prix renseigné pour cette personne.</p>
            <ul className="flex flex-col gap-2">
              {people.filter((person) => personBudget.has(person.id)).map((person) => {
                const entry = personBudget.get(person.id)!;
                return (
                  <li key={person.id}>
                    <span className="font-semibold">{person.name}</span>
                    {entry.events.size > 0 && <> · {euros.format(entry.total / 100)} au total · {euros.format(entry.total / 100 / entry.events.size)} par événement</>}
                    {entry.missing > 0 && <span className="text-muted"> · {entry.missing} sans prix</span>}
                  </li>
                );
              })}
            </ul>
          </details>
        </section>
      )}

      {!single && event.persons.length > 0 && (
        <nav aria-label="Vues de l'événement" className="hidden max-w-xs gap-1 rounded-2xl bg-surface p-1 lg:flex">
          <Link href={`/agenda/${event.id}`} replace scroll={false} aria-current={!columns ? "page" : undefined} className={tab(!columns)}>
            Liste
          </Link>
          <Link href={`/agenda/${event.id}?vue=colonnes`} replace scroll={false} aria-current={columns ? "page" : undefined} className={tab(columns)}>
            Colonnes
          </Link>
        </nav>
      )}

      {/* Colonnes : sur ordinateur seulement (demande d'Alice). L'iPhone garde la liste et ses filtres. */}
      {columns && (
        <div className="hidden grid-cols-5 gap-3 lg:grid">
          {COLUMNS.map((step) => {
            const list = event.persons.filter((p) => p.step === step);
            return (
              <DropColumn key={step} step={step}>
                <h2 className="text-[15px] font-bold">
                  {STEP_LABEL[step]} <span className="font-semibold text-muted">{list.length}</span>
                </h2>
                {list.length ? (
                  <ul className="flex flex-col gap-2">{list.map((p) => flow(p, true))}</ul>
                ) : (
                  <p className={`rounded-2xl px-3 py-3 text-[14px] text-muted ${COLUMN_BG[step]}`}>Aucun</p>
                )}
              </DropColumn>
            );
          })}
          {event.persons.some((p) => p.step === "skipped") && (
            <p className="col-span-5 text-[14px] text-muted">
              <span className="font-semibold text-ink">Pas de cadeau :</span>{" "}
              {event.persons.filter((p) => p.step === "skipped").map((p) => p.name).join(", ")}
            </p>
          )}
        </div>
      )}
      <div className={`flex flex-col gap-5 ${columns ? "lg:hidden" : ""}`}>
          {!single && event.persons.length > 0 && (
            <ul aria-label="Filtres" className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]">
              {FILTERS.filter((f) => f.key !== "sans" || event.persons.some(f.keep)).map((f) => (
                <li key={f.key || "tous"} className="shrink-0">
                  <Link
                    href={f.key ? `/agenda/${event.id}?filtre=${f.key}` : `/agenda/${event.id}`}
                    replace
                    scroll={false}
                    aria-current={f === filter ? "true" : undefined}
                    className={`flex h-11 items-center whitespace-nowrap rounded-full px-4 text-[15px] font-semibold ${f === filter ? "bg-accent text-white" : "bg-surface"}`}
                  >
                    {f.label} <span className="ml-1.5 opacity-70">{event.persons.filter(f.keep).length}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <ul className="flex flex-col gap-2 md:max-w-2xl">{shown.map((p) => flow(p))}</ul>
      </div>

      <AddPerson eventId={event.id} suggestions={suggestions} />
    </div>
  );
}
