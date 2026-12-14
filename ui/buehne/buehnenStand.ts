/**
 * **Was eine Bühnen-Quelle liefert und was die Seite daraus zeigt** (A17-4, Bauplan „BuehnenQuelle“). Beide Wege – die Erweiterung
 * (ChurchTools direkt, `#/buehne`) und später die Brücke (`/buehne/stand`, A17-6) – liefern **dieselben Rohdaten**; gerechnet wird
 * nur hier in der Seite, mit derselben Rechnung wie die Live-Ansicht (`liveSicht`) und denselben Worten (`buehnenAnzeige`). Die
 * Rohdaten sind reines JSON, damit die Brücke sie so ausliefern kann.
 */
import { ablaufZeileAus, zustaendigeText, itemLabel } from '@shared/ct/ablaufZeile';
import { liveListe, type Betriebsart, type LivePunkt, type LiveStand } from '@shared/ct/liveAgenda';
import { liveSicht } from '@shared/ct/liveSicht';
import { dauerJePunkt, type Wechsel } from '@shared/ct/liveVerlauf';
import { liveZeilen, type LiveZeile } from '@shared/ct/liveZeilen';
import type { CtAgendaItem } from '@shared/ct/typen';
import { gemeindeZeitzone, tagAusIso, uhrText } from '@shared/ct/zeit';
import {
  buehnenAnzeige,
  schildText,
  type AblaufWahl,
  type BuehnenAnzeige,
} from '@shared/propresenter/buehne';
import type { InfoGruppe } from '@shared/types/index';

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
  /**
   * Die Dienstgruppen der Gemeinde – für die Infos in der Fassung „ablauf“ (Name je ID). Ohne: keine Infos. Welche Infos ein
   * Punkt überhaupt mitbringt, entscheidet ChurchTools nach dem Recht „Dienstgruppen sehen“ des Kontos.
   */
  dienstgruppen?: readonly InfoGruppe[];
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

/** Die Liste der Fassung „ablauf“: die Zeilen wie in der Live-Ansicht, schon nach der Wahl der Adresse gefiltert. */
export interface BuehnenListe {
  zeilen: LiveZeile[];
  /** Der Punkt, zu dem „Weiter“ führt – trägt „als Nächstes“; `null` am Ende oder wenn es der laufende selbst ist. */
  naechsteId: number | null;
}

export interface BuehnenStand {
  anzeige: BuehnenAnzeige;
  /** Das rote Schild ohne Verbindung; `null` mit Verbindung. */
  schild: string | null;
  /** Nur mit Wahl „ablauf“ und einem Termin (und gültiger Anmeldung): die Liste unter „Jetzt“. */
  liste?: BuehnenListe;
}

/**
 * Nach „Erledigte ausgeblendet“ aufräumen: erledigte Punkte fallen weg, ebenso die Linie „Beginn“, vor der gar nichts mehr
 * steht, und Überschriften, unter denen kein Punkt mehr kommt (bis zur nächsten Überschrift).
 */
function ohneErledigte(zeilen: readonly LiveZeile[]): LiveZeile[] {
  const rest = zeilen.filter((z) => z.art !== 'punkt' || !z.erledigt);
  return rest.filter((z, i) => {
    if (z.art === 'beginn') return rest.slice(0, i).some((x) => x.art === 'punkt');
    if (z.art !== 'band') return true;
    for (const x of rest.slice(i + 1)) {
      if (x.art === 'band') return false;
      if (x.art === 'punkt') return true;
    }
    return false;
  });
}

/**
 * Aus der Quelle und der Uhr des Geräts, was die Bühne zeigt. Mit `ablauf` (die Wahl aus der Adresse, nur bei der Fassung
 * „ablauf“) kommt dazu die Liste – gerechnet mit **derselben** Regel wie die Live-Ansicht (`liveZeilen`), hier nur gefiltert.
 */
export function buehnenStand(
  quelle: BuehnenQuelle,
  jetzt: number,
  ablauf?: AblaufWahl,
): BuehnenStand {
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
  // Wie die Live-Ansicht: Titel mit Lied („Lied – Treu“) und Zuständige aus der Zeile des Ablaufs.
  const titelVon = (p: LivePunkt) => {
    const z = zeilen.get(p.id);
    return z ? itemLabel(z) : p.title;
  };
  const werVon = (p: LivePunkt) => {
    const z = zeilen.get(p.id);
    return z ? zustaendigeText(z) : '';
  };
  const sicht = liveSicht({
    liste,
    stand: roh.stand,
    verlauf: roh.verlauf,
    betriebsart: roh.betriebsart,
    jetzt,
    versatz: roh.versatz,
    tag,
    zeitzone,
    titel: titelVon,
  });
  const beginn = uhrText(termin.startDate, zeitzone);
  let listeStand: BuehnenListe | undefined;
  if (ablauf && verbindung !== 'abgelaufen') {
    const alle = roh.dienstgruppen ?? [];
    const wahl = ablauf.infos;
    const gruppen =
      wahl === 'alle' ? alle : wahl === 'keine' ? [] : alle.filter((g) => wahl.includes(g.id));
    const zeilenListe = liveZeilen({
      items: roh.items,
      liste,
      lage: sicht.lage,
      jetztPunkt: sicht.jetztPunkt,
      zeile: (id) => zeilen.get(id),
      titel: titelVon,
      wer: werVon,
      infoGruppen: gruppen,
      dauern: dauerJePunkt(liste, sicht.laeufe, sicht.jetzt, sicht.wirksam),
      beginn,
    });
    // „Als Nächstes“ nur hinter dem laufenden Punkt: Vor dem Start führt „Weiter“ zum ersten Punkt – der kommt nicht nach „Jetzt“.
    const naechste = sicht.weiterPunkt;
    const nachJetzt =
      naechste !== null &&
      (sicht.jetztPunkt === null || liste.indexOf(naechste) > liste.indexOf(sicht.jetztPunkt));
    listeStand = {
      zeilen: ablauf.erledigt === 'weg' ? ohneErledigte(zeilenListe) : zeilenListe,
      naechsteId: nachJetzt ? naechste.id : null,
    };
  }
  return {
    ...(listeStand ? { liste: listeStand } : {}),
    anzeige: buehnenAnzeige({
      sicht,
      termin: { name: termin.name, tag, beginn },
      zeitzone,
      wer: werVon,
      abgelaufen: verbindung === 'abgelaufen',
    }),
    schild,
  };
}
