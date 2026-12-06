import "server-only";
import { createClient } from "@/lib/supabase/server";
import { eventsBetween, parisToday, type EventGift, type Step } from "@/lib/agenda";
import type { GivenGift } from "@/lib/gifts";
import type { Idea } from "@/lib/ideas";
import { age, type Person } from "@/lib/persons";

const dateFormat = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" });
const clean = (s: string) => s.replace(/\s+/g, " ").trim().replace(/[.\s]+$/, "");

// « Mes principes » du compte connecté (réglages).
export async function myPrinciples(): Promise<string | null> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const uid = auth?.claims.sub;
  if (!uid) return null;
  const { data } = await supabase.from("settings").select("gift_principles").eq("user_id", uid).maybeSingle();
  return data?.gift_principles ?? null;
}

// Événements à venir de la personne dans l'année (anniversaire, Noël…), le plus proche d'abord.
// Avec, pour chacun, l'étape de la personne et le cadeau choisi s'il y en a un.
export async function upcomingEventsFor(
  personId: string,
): Promise<{ id: string; title: string; date: Date; step: Step; gift: EventGift | null }[]> {
  const today = parisToday();
  const events = await eventsBetween(today, new Date(today.getTime() + 366 * 86_400_000));
  return events.flatMap((e) => {
    const p = e.persons.find((p) => p.id === personId);
    return p ? [{ id: e.id, title: e.title, date: e.date, step: p.step, gift: p.gift }] : [];
  });
}

// Brief pour Instinct (SPEC §8.10) : centré sur la personne, sans adresse ni nom de famille.
export function buildBrief(
  person: Person,
  opts: { ideas: Idea[]; gifts: GivenGift[]; principles: string | null; event: { title: string; date: Date } | null },
): string {
  const a = age(person);
  const head = [person.name, a !== null ? (a < 1 ? "bébé" : `${a} ans`) : null, person.city].filter(Boolean).join(", ");
  // Aéré pour être relu et retouché avant envoi : une rubrique par paragraphe, une info par ligne.
  const list = (title: string, items: string[]) => (items.length ? `${title} :\n${items.map((i) => `- ${i}`).join("\n")}` : null);
  const facts = [
    opts.event ? `Occasion : ${opts.event.title}, le ${dateFormat.format(opts.event.date)}` : null,
    person.budget_max ? `Budget : jusqu'à ${person.budget_max} €` : null,
    person.sizes ? `Tailles : ${clean(person.sizes)}` : null,
  ].filter(Boolean);
  const worked = opts.gifts.filter((g) => g.rating === "wow" || g.rating === "worked");
  const missed = opts.gifts.filter((g) => g.rating === "miss");
  const blocks = [
    `Idée cadeau pour ${head}`,
    facts.join("\n") || null,
    // Les notes contiennent tout le portrait (#64), une info par ligne.
    list("Portrait", (person.description ?? "").split("\n").map(clean).filter(Boolean)),
    list("A marché", worked.map((g) => g.title + (g.rating === "wow" ? " (effet wow)" : ""))),
    list("Pas marché", missed.map((g) => g.title + (g.comment ? ` (${clean(g.comment)})` : ""))),
    list("Déjà en tête", opts.ideas.map((i) => i.title + (i.note ? ` (${clean(i.note)})` : ""))),
    list("Mes principes", (opts.principles ?? "").split("\n").map(clean).filter(Boolean)),
    opts.ideas.length
      ? "Dis-moi ce que tu penses de mes idées, puis propose 5 autres idées précises avec lien, prix et pourquoi ça lui irait."
      : "Propose 5 idées précises avec lien, prix et pourquoi ça lui irait.",
  ];
  return blocks.filter(Boolean).join("\n\n");
}
