/**
 * **Was eine Bühnen-Quelle liefert und was die Seite daraus zeigt** (A17-4, Bauplan „BuehnenQuelle“). Beide Wege – die Erweiterung
 * (ChurchTools direkt, `#/buehne`) und später die Brücke (`/buehne/stand`, A17-6) – liefern **dieselben Rohdaten**; gerechnet wird
 * nur hier in der Seite, mit derselben Rechnung wie die Live-Ansicht (`liveSicht`) und denselben Worten (`buehnenAnzeige`). Die
 * Rohdaten sind reines JSON, damit die Brücke sie so ausliefern kann.
 */
import { ablaufZeileAus, zustaendigeText, itemLabel } from '@shared/ct/ablaufZeile';
import { liveListe, type Betriebsart, type LivePunkt, type LiveStand } from '@shared/ct/liveAgenda';
import { liveSicht } from '@shared/ct/liveSicht';
import type { Wechsel } from '@shared/ct/liveVerlauf';
import type { CtAgendaItem } from '@shared/ct/typen';
import { gemeindeZeitzone, tagAusIso, uhrText } from '@shared/ct/zeit';
import { buehnenAnzeige, schildText, type BuehnenAnzeige } from '@shared/propresenter/buehne';

/** Die Rohdaten der Bühne – dieselben für jede Quelle. */
export interface BuehnenRoh {
  /** Der Termin der Bühne (`terminWahl`); `null` = keiner mit Ablauf in Sicht. */
  termin: { id: number; name: string; startDate: string } | null;
  /** Die Punkte seines Ablaufs, wie ChurchTools sie liefert. */
  items: readonly CtAgendaItem[];
  /** Der Live-Stand von ChurchTools (roh). */
  stand: LiveStand | null;
  verlauf: readonly Wechsel[];
  betriebsart: Betriebsart;
  /** Um wie viele ms die Uhr des Geräts der von ChurchTools vorausgeht (`uhrVersatz`). */
  versatz: number;
  zeitzone: string;
  /** Wann zuletzt alles gelesen war (Uhr des Geräts); `null` = noch nie. */
  gelesenUm: number | null;
}

/**
 * Wie es um die Verbindung steht: `ok`; `weg` = vorübergehend nicht (Netz, 5xx, 429, Antwort unklar) – letzter Stand + rotes
 * Schild; `abgelaufen` = die Anmeldung mit dem Schlüssel der Adresse geht nicht mehr.
 */
export type BuehnenVerbindung = 'ok' | 'weg' | 'abgelaufen';

export interface BuehnenQuelle {
  /** `null`, solange die erste Antwort aussteht. */
  roh: BuehnenRoh | null;
  verbindung: BuehnenVerbindung;
}

export interface BuehnenStand {
  anzeige: BuehnenAnzeige;
  /** Das rote Schild ohne Verbindung; `null` mit Verbindung. */
  schild: string | null;
}

/** Aus der Quelle und der Uhr des Geräts, was die Bühne zeigt. */
export function buehnenStand(quelle: BuehnenQuelle, jetzt: number): BuehnenStand {
  const { roh, verbindung } = quelle;
  const schild =
    verbindung === 'weg'
      ? schildText(
          roh?.gelesenUm == null ? null : roh.gelesenUm - roh.versatz,
          roh?.zeitzone ?? gemeindeZeitzone(),
        )
      : null;
  if (!roh?.termin) {
    return {
      anzeige: buehnenAnzeige({
        sicht: null,
        termin: null,
        zeitzone: roh?.zeitzone ?? gemeindeZeitzone(),
        laedt: roh === null,
        abgelaufen: verbindung === 'abgelaufen',
      }),
      schild,
    };
  }
  const { termin, zeitzone } = roh;
  const liste = liveListe(roh.items, termin.id);
  const zeilen = new Map(roh.items.map((i) => [i.id, ablaufZeileAus(i, termin.id, zeitzone)]));
  const tag = tagAusIso(termin.startDate, zeitzone);
  const sicht = liveSicht({
    liste,
    stand: roh.stand,
    verlauf: roh.verlauf,
    betriebsart: roh.betriebsart,
    jetzt,
    versatz: roh.versatz,
    tag,
    zeitzone,
    // Wie die Live-Ansicht: Titel mit Lied („Lied – Treu“) aus der Zeile des Ablaufs.
    titel: (p: LivePunkt) => {
      const z = zeilen.get(p.id);
      return z ? itemLabel(z) : p.title;
    },
  });
  return {
    anzeige: buehnenAnzeige({
      sicht,
      termin: { name: termin.name, tag, beginn: uhrText(termin.startDate, zeitzone) },
      zeitzone,
      wer: (p) => {
        const z = zeilen.get(p.id);
        return z ? zustaendigeText(z) : '';
      },
      abgelaufen: verbindung === 'abgelaufen',
    }),
    schild,
  };
}
