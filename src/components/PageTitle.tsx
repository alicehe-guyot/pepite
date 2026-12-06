import Link from "next/link";
import { GiftMark } from "./Logo";
import { BookIcon, CalendarIcon } from "./TabIcons";

// Titre des 3 onglets, avec l'icône de l'onglet (le cadeau pour ＋, DA #68) et la roue des Réglages
// à droite, pour les ouvrir depuis n'importe quel onglet.
export function PageTitle({ children, icon }: { children: React.ReactNode; icon?: "agenda" | "carnet" }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h1 className="flex items-center gap-2 text-[26px] font-bold leading-tight">
        {icon === "agenda" ? (
          <CalendarIcon size={28} className="shrink-0 text-accent" />
        ) : icon === "carnet" ? (
          <BookIcon size={28} className="shrink-0 text-accent" />
        ) : (
          <GiftMark size={30} className="-ml-1 shrink-0" />
        )}
        {children}
      </h1>
      <Link href="/carnet/principes" aria-label="Réglages" title="Réglages" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface text-muted">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
        </svg>
      </Link>
    </div>
  );
}
