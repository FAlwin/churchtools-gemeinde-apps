import { belegtPlatz } from './anfragen';
import type { OeffentlicheEinstellungen } from './formular';
import type { ListenAnmeldung } from './liste';
import { kannEtwasKosten } from './preis';

/** Die Zahlen oben im Reiter. */
export interface ListenZahlen {
  /** Personen, die einen Platz belegen – Angefragte nur, wenn eine Anfrage ihren Platz frei hält (`belegtPlatz`). */
  belegt: number;
  wartend: number;
  /** Wartende, aus deren Anmeldung schon jemand einen Platz hat (`GrenzZahlen`). */
  nachzuegler: number;
  /** Personen, die erst angefragt haben (H3) – in `belegt` enthalten, wenn `haelt`. */
  angefragt: number;
  haelt: boolean;
  /** Anmeldungen mit mindestens einer Person, die einen Platz belegt. */
  anmeldungen: number;
  kostet: boolean;
  offenCent: number;
  offen: number;
  eingegangenCent: number;
}

/** `haelt`: Hält eine Anfrage ihren Platz frei (`AnfrageRegel`)? Ohne Angabe zählen nur Bestätigte. */
export function listenZahlen(
  e: OeffentlicheEinstellungen,
  liste: ListenAnmeldung[],
  haelt = false,
): ListenZahlen {
  const z: ListenZahlen = {
    belegt: 0,
    wartend: 0,
    nachzuegler: 0,
    angefragt: 0,
    haelt,
    anmeldungen: 0,
    kostet: kannEtwasKosten(e.preis),
    offenCent: 0,
    offen: 0,
    eingegangenCent: 0,
  };
  for (const a of liste) {
    const belegt = a.personen.filter((p) => belegtPlatz(p.status, haelt)).length;
    const wartend = a.personen.filter((p) => p.status === 'wartet').length;
    z.belegt += belegt;
    z.wartend += wartend;
    z.angefragt += a.personen.filter((p) => p.status === 'angefragt').length;
    if (belegt) {
      z.anmeldungen++;
      z.nachzuegler += wartend;
    }
    if (a.zahlungOffen) z.offen++;
    for (const zahlung of a.zahlungen) {
      if (zahlung.offen) z.offenCent += zahlung.betragCent ?? 0;
      if (zahlung.bezahlt) z.eingegangenCent += zahlung.betragCent ?? 0;
    }
  }
  return z;
}
