import type { OeffentlicheEinstellungen } from './formular';
import type { ListenAnmeldung } from './liste';
import { kannEtwasKosten } from './preis';

/** Die Zahlen oben im Reiter. */
export interface ListenZahlen {
  belegt: number;
  wartend: number;
  /** Wartende, aus deren Anmeldung schon jemand einen Platz hat (`GrenzZahlen`). */
  nachzuegler: number;
  /** Anmeldungen mit mindestens einer Person mit Platz. */
  anmeldungen: number;
  kostet: boolean;
  offenCent: number;
  offen: number;
  eingegangenCent: number;
}

export function listenZahlen(e: OeffentlicheEinstellungen, liste: ListenAnmeldung[]): ListenZahlen {
  const z: ListenZahlen = {
    belegt: 0,
    wartend: 0,
    nachzuegler: 0,
    anmeldungen: 0,
    kostet: kannEtwasKosten(e.preis),
    offenCent: 0,
    offen: 0,
    eingegangenCent: 0,
  };
  for (const a of liste) {
    const aktiv = a.personen.filter((p) => p.status === 'aktiv').length;
    z.belegt += aktiv;
    z.wartend += a.personen.length - aktiv;
    if (aktiv) {
      z.anmeldungen++;
      z.nachzuegler += a.personen.length - aktiv;
    }
    if (a.zahlungOffen) z.offen++;
    for (const zahlung of a.zahlungen) {
      if (zahlung.offen) z.offenCent += zahlung.betragCent ?? 0;
      if (zahlung.bezahlt) z.eingegangenCent += zahlung.betragCent ?? 0;
    }
  }
  return z;
}
