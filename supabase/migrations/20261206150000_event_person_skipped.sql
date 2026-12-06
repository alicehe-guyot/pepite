-- « Pas de cadeau » (demande d'Alice du 2026-12-06) : je décide de ne rien offrir à une personne
-- pour une occurrence d'un événement. On garde la date de l'occurrence, comme status_override_on :
-- l'an prochain, la personne repart à « À trouver ». null : rien de décidé.
-- Aucune nouvelle politique : la colonne suit members_all de public.event_persons.
alter table public.event_persons add column skipped_on date;
