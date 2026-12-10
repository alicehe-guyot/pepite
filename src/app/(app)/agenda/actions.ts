"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

// Parcours d'un cadeau dans un événement (#40) : À trouver → Choisi → Acheté → Prêt → Offert.
// Les cadeaux sont créés avec un identifiant fait ici et sans relecture (voir supabase/tests/insert.test.sql).

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date());
const refresh = () => {
  revalidatePath("/agenda", "layout");
  revalidatePath("/carnet", "layout");
};

// Retenir une idée : elle devient le cadeau de l'événement, pour les mêmes destinataires.
export async function chooseIdea(eventId: string, ideaId: string): Promise<string | null> {
  const supabase = await createClient();
  const { data: idea } = await supabase
    .from("ideas")
    .select("title, hidden_by, idea_recipients(person_id, group_id)")
    .eq("id", ideaId)
    .single<{ title: string; hidden_by: string | null; idea_recipients: { person_id: string | null; group_id: string | null }[] }>();
  if (!idea) return "Idée introuvable";
  const id = crypto.randomUUID();
  // Le cadeau garde le secret de l'idée.
  const { error } = await supabase
    .from("gifts")
    .insert({ id, title: idea.title, idea_id: ideaId, event_id: eventId, status: "chosen", hidden_by: idea.hidden_by });
  if (error) return "Enregistrement impossible";
  if (idea.idea_recipients.length) {
    const { error: e } = await supabase.from("gift_recipients").insert(idea.idea_recipients.map((r) => ({ gift_id: id, ...r })));
    if (e) return "Destinataires non enregistrés";
  }
  refresh();
  return null;
}

// Une idée reste dans le Carnet tant qu'elle n'est pas retenue explicitement.
export async function createForPerson(eventId: string, personId: string, _prev: string | null, formData: FormData): Promise<string | null> {
  const title = String(formData.get("title") ?? "").trim();
  if (!title) return "Quoi ?";
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const uid = auth?.claims.sub;
  if (!uid) return "Session expirée";
  const id = crypto.randomUUID();
  const hidden_by = formData.get("secret") ? uid : null;
  const retain = formData.get("intent") === "retain";

  if (retain) {
    const { error } = await supabase.from("gifts").insert({ id, title, event_id: eventId, status: "chosen", hidden_by });
    if (error) return "Enregistrement impossible";
    const { error: recipientError } = await supabase.from("gift_recipients").insert({ gift_id: id, person_id: personId });
    if (recipientError) {
      await supabase.from("gifts").delete().eq("id", id);
      return "Destinataire non enregistré";
    }
  } else {
    const { error } = await supabase.from("ideas").insert({ id, title, source: "manual", status: "sorted", hidden_by });
    if (error) return "Enregistrement impossible";
    const { error: recipientError } = await supabase.from("idea_recipients").insert({ idea_id: id, person_id: personId });
    if (recipientError) {
      await supabase.from("ideas").delete().eq("id", id);
      return "Destinataire non enregistré";
    }
  }
  refresh();
  return null;
}

function parsePrice(value: string) {
  const amount = value.trim().replace(",", ".");
  if (!amount) return null;
  if (!/^\d{1,8}(?:\.\d{1,2})?$/.test(amount)) return undefined;
  return Number(amount);
}

export async function setGiftPrice(giftId: string, value: string): Promise<string | null> {
  const price = parsePrice(value);
  if (price === undefined) return "Saisis un montant en euros avec deux décimales au maximum.";
  const supabase = await createClient();
  const { error } = await supabase.from("gifts").update({ price_paid: price }).eq("id", giftId);
  if (error) return "Prix non enregistré";
  refresh();
  return null;
}

// Étape suivante : acheté (avec lieu et prix optionnels), puis prêt.
export async function setGiftStep(giftId: string, status: "ordered" | "ready", pickup?: string, value?: string): Promise<string | null> {
  const price = value === undefined ? undefined : parsePrice(value);
  if (value !== undefined && price === undefined) return "Saisis un montant en euros avec deux décimales au maximum.";
  const supabase = await createClient();
  const fields = status === "ordered"
    ? { status, needs_pickup: Boolean(pickup), pickup_place: pickup || null, ...(price !== undefined && { price_paid: price }) }
    : { status };
  const { error } = await supabase.from("gifts").update(fields).eq("id", giftId);
  if (error) return "Enregistrement impossible";
  refresh();
  return null;
}

export async function setToOrganize(giftId: string, what: string | null): Promise<string | null> {
  const supabase = await createClient();
  const { error } = await supabase.from("gifts").update({ to_organize: what === null ? null : what.trim() }).eq("id", giftId);
  if (error) return "Enregistrement impossible";
  refresh();
  return null;
}

// Offert : date du jour et note (facultative, sinon « À noter »).
export async function giveGift(giftId: string, rating: "wow" | "worked" | "miss" | null, comment = ""): Promise<string | null> {
  const supabase = await createClient();
  // Offert : la surprise est passée, le cadeau (et son idée) n'est plus secret.
  const { data: gift } = await supabase.from("gifts").select("idea_id").eq("id", giftId).maybeSingle();
  const { error } = await supabase.from("gifts").update({ status: "given", given_on: today(), hidden_by: null }).eq("id", giftId);
  if (error) return "Enregistrement impossible";
  if (gift?.idea_id) await supabase.from("ideas").update({ hidden_by: null }).eq("id", gift.idea_id);
  if (rating) {
    const { error: e } = await supabase.from("gift_feedback").upsert({ gift_id: giftId, rating, comment: comment.trim() || null });
    if (e) return "Note non enregistrée";
  }
  refresh();
  return null;
}

// Cacher le cadeau à l'autre compte, ou le révéler.
export async function setGiftSecret(giftId: string, secret: boolean): Promise<string | null> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const uid = auth?.claims.sub;
  if (!uid) return "Session expirée";
  const { error } = await supabase.from("gifts").update({ hidden_by: secret ? uid : null }).eq("id", giftId);
  if (error) return "Enregistrement impossible";
  refresh();
  return null;
}

// Changer d'avis : le cadeau est retiré, la personne repasse « À trouver » (l'idée reste dans le carnet).
export async function dropGift(giftId: string): Promise<void> {
  const supabase = await createClient();
  await supabase.from("gifts").delete().eq("id", giftId);
  refresh();
}

// Vue Colonnes : glisser un cadeau vers une étape, quitte à en sauter (prêt sans passer par acheté).
// Vers Offert : comme le bouton, sans note (« À noter »). En revenant d'Offert, la date est effacée.
export async function moveGift(giftId: string, to: "chosen" | "ordered" | "ready" | "given"): Promise<string | null> {
  if (to === "given") return giveGift(giftId, null);
  const supabase = await createClient();
  const { error } = await supabase.from("gifts").update({ status: to, given_on: null, ...(to === "chosen" && { needs_pickup: false, pickup_place: null }) }).eq("id", giftId);
  if (error) return "Déplacement impossible";
  refresh();
  return null;
}

// Déplace un événement vers un statut, pour cette occurrence (null : revenir au calcul automatique).
export async function setEventStatus(eventId: string, occurrence: string, status: "todo" | "progress" | "ready" | null): Promise<void> {
  const supabase = await createClient();
  await supabase
    .from("events")
    .update({ status_override: status, status_override_on: status ? occurrence : null })
    .eq("id", eventId);
  refresh();
}

// Retire une personne de l'événement (sa fiche est gardée).
// « Pas de cadeau » pour cette occurrence (null : on annule, la personne repart à « À trouver »).
export async function setSkipped(eventId: string, personId: string, occurrence: string | null): Promise<string | null> {
  const supabase = await createClient();
  const { error } = await supabase.from("event_persons").update({ skipped_on: occurrence }).eq("event_id", eventId).eq("person_id", personId);
  if (error) return "Enregistrement impossible";
  refresh();
  return null;
}

export async function removePerson(eventId: string, personId: string): Promise<void> {
  const supabase = await createClient();
  await supabase.from("event_persons").delete().eq("event_id", eventId).eq("person_id", personId);
  refresh();
}

function slugify(name: string): string {
  return (
    name
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "personne"
  );
}

// Ajoute une personne, ou tous les membres d'un groupe. Un nom inconnu crée sa fiche.
export async function addToEvent(eventId: string, _prev: string | null, formData: FormData): Promise<string | null> {
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return null;
  const supabase = await createClient();
  const same = (a: string) => a.localeCompare(name, "fr", { sensitivity: "base" }) === 0;

  const [{ data: persons }, { data: groups }] = await Promise.all([
    supabase.from("persons").select("id, name, slug"),
    supabase.from("groups").select("name, group_members(person_id)"),
  ]);
  let ids: string[] = [];
  let created = false;
  const group = groups?.find((g) => same(g.name));
  const person = persons?.find((p) => same(p.name));
  if (group) ids = group.group_members.map((m) => m.person_id);
  else if (person) ids = [person.id];
  else {
    const taken = new Set(persons?.map((p) => p.slug));
    const base = slugify(name);
    let slug = base;
    for (let i = 2; taken.has(slug); i++) slug = `${base}-${i}`;
    const { data, error } = await supabase.from("persons").insert({ name, slug }).select("id").single();
    if (error || !data) return "Fiche non créée";
    ids = [data.id];
    created = true;
  }

  const { error } = await supabase
    .from("event_persons")
    .upsert(ids.map((person_id) => ({ event_id: eventId, person_id })), { onConflict: "event_id,person_id", ignoreDuplicates: true });
  if (error) return "Ajout impossible";
  refresh();
  return created ? `Fiche ${name} créée et ajoutée` : group ? `${ids.length} personnes ajoutées` : `${name} ajouté`;
}
