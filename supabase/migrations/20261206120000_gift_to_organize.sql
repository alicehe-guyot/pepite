-- « À organiser » (demande d'Alice du 2026-12-06) : un cadeau prêt ou offert (une soirée, une
-- expérience, un bon) dont il reste quelque chose à faire ensuite, par exemple caler la date.
-- null : rien à organiser. Sinon : ce qu'il reste à faire (texte vide si non précisé).
-- Aucune nouvelle politique : la colonne suit les politiques secrètes de public.gifts.
alter table public.gifts add column to_organize text;
