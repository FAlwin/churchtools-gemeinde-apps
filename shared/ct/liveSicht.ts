/**
 * **Was „Live“ gerade zeigt – EINE Rechnung für die Live-Ansicht und die Bühne** (A17-4, Alwin 11.12.2026). Vorher setzte
 * `dienstplaner/src/LiveAnsicht.tsx` sie selbst zusammen (Termintag → `laeufeAus` → `wirksamerStand`, `liveLage`, Restzeit,
 * Zeitkonto, `prognose`, Titel, „Weiter“/„Zurück“); die Bühne in ProPresenter hätte sie nachbauen müssen – und genau dort laufen
 * zwei Kopien auseinander (Restzeit mit dem rohen statt dem wirksamen Stand, und schon stimmt die Bühne nach einem Fehlklick nicht).
 *
 * Eingang sind **Rohdaten** (Liste, der rohe Stand von ChurchTools, Verlauf, Betriebsart, Uhr des Geräts und ihr Versatz, Tag und
 * Zeitzone) – dieselben, die eine Bühnen-Quelle liefert. Zwei Stände, genau wie bisher:
 *  - gerechnet (`liveLage`, Restzeit, Zeitkonto) wird mit dem **wirksamen** Stand (Fehlklick, A19);
 *  - „Weiter“/„Zurück“ (und damit „Danach“ auf der Bühne) gehen vom **rohen** Stand aus – dorthin schreibt ein Klick.
 *
 * Die Liste kommt fertig herein (`liveListe`), damit die Aufrufer sie einmal halten: `useVerlauf` braucht sie vor dieser Rechnung.
 */
import {
  beginnGrenze,
  endeStelle,
  liveLage,
  weiterZiel,
  zurueckZiel,
  type Betriebsart,
  type LiveLage,
  type LivePunkt,
  type LiveStand,
} from './liveAgenda';
import {
  beginnJePunkt,
  laeufeAus,
  prognose,
  type Korrektur,
  termintagBeginn,
  wirksamerStand,
  type Lauf,
  type PunktBeginn,
  type Wechsel,
} from './liveVerlauf';

/**
 * **„Letzte Minute“** (Entwurf A17 Teil 1: Restzeit weiß → gelb in der letzten Minute → rot im Minus): solange höchstens so viele
 * Sekunden übrig sind und die Zeit noch nicht um ist. Bisher nur auf der Bühne – die Live-Ansicht zeigt (noch) kein Gelb.
 */
export const LETZTE_MINUTE_SEK = 60;

export interface LiveEingabe {
  /** Die Live-Liste (`liveListe`) – gehalten vom Aufrufer. */
  liste: readonly LivePunkt[];
  /** Der Stand, wie ChurchTools ihn liefert (roh, nicht der wirksame). */
  stand: LiveStand | null;
  /** Der Live-Verlauf des Termins. */
  verlauf: readonly Wechsel[];
  /**
   * Nachgetragene Dauern (`Korrektur`). Sie ändern nur Erledigtes (±, „Warum“, Dauer je Punkt) – Restzeit, Zeitkonto und
   * Prognose nicht. Live-Ansicht und Bühne („Ablauf“) geben sie beide mit, damit die Dauern überall gleich sind.
   */
  korrekturen?: readonly Korrektur[];
  betriebsart: Betriebsart;
  /** Jetzt in der Uhr des **Geräts** (ms). */
  jetzt: number;
  /** Um wie viele ms die Uhr des Geräts der von ChurchTools vorausgeht (`uhrMessung`, `uhrAbgleich`). */
  versatz: number;
  /** Tag des Termins (`JJJJ-MM-TT`, Uhr der Gemeinde). */
  tag: string;
  zeitzone: string;
  /** Der Titel eines Punkts, wie er gezeigt wird (mit Lied: „Lied – Treu“). Ohne: der Titel aus ChurchTools. */
  titel?: (p: LivePunkt) => string;
}

export interface LiveSicht {
  /** Jetzt in der Uhr von ChurchTools (ms) – Gerät minus Versatz; damit rechnet alles. */
  jetzt: number;
  /** 0:00 Uhr des Termintags (ms, Uhr der Gemeinde). */
  termintag: number;
  laeufe: Lauf[];
  /** Der Stand mit wirksamem Beginn und wirksamer Zusatzzeit (`wirksamerStand`). */
  wirksam: LiveStand | null;
  lage: LiveLage;
  /** Der Punkt unter „Jetzt“ – `null` am Ende, vor dem ersten und laut Plan vorbei. */
  jetztPunkt: LivePunkt | null;
  /** „Dann“ aus der Lage (der nächste eigene Punkt nach „Jetzt“). */
  dann: LivePunkt | 'ende' | null;
  /** Lieder ohne Dauer, die mit „Jetzt“ laufen. */
  mit: LivePunkt[];
  /** Restzeit: im Lauf aus dem Stand, nach Plan aus der Uhr; `null` ohne „Jetzt“. */
  rest: { sek: number; dauer: number } | null;
  /** Die Zeit ist um (Restzeit negativ). */
  ueber: boolean;
  /** Höchstens `LETZTE_MINUTE_SEK` übrig, aber noch nicht um. */
  letzteMinute: boolean;
  /** Zeitkonto in Sekunden (+ gespart, − Rückstand); `null` ohne Plan-Zeit. */
  konto: number | null;
  /** „Ende voraussichtlich“ (`prognose`); `null` am Ende oder ohne Konto. */
  prognose: ReturnType<typeof prognose>;
  /** Tatsächlicher bzw. voraussichtlicher Beginn je Punkt-ID, wo er vom Plan abweicht (`beginnJePunkt`). */
  beginne: Map<number, PunktBeginn>;
  /** Wohin „Weiter“ führt (Stelle) – vom **rohen** Stand aus. */
  weiter: number;
  /** Der Punkt, zu dem „Weiter“ führt – `null`, wenn es ans Ende geht oder schon dort ist. */
  weiterPunkt: LivePunkt | null;
  /** Wohin „Zurück“ führt (Stelle) – vom **rohen** Stand aus. */
  zurueck: number;
  /** Der Titel unter „Jetzt“ („Ablauf vorbei“, „Laut Plan vorbei“, „Noch nicht begonnen“ ohne Punkt). */
  jetztTitel: string;
  /** Der Punkt, zu dem „Weiter“ führt, als Titel („Ende“ nach dem letzten); `''` am Ende. */
  weiterTitel: string;
  /** Der Punkt, zu dem „Zurück“ führt („Noch nicht gestartet“ vor dem ersten). */
  zurueckTitel: string;
  /** Live läuft in ChurchTools (Stelle ≥ 1, auch „Ende“). */
  laeuftInCt: boolean;
  /** Es ist noch vor dem Termintag (0:00 Uhr in der Gemeinde). */
  vorTermintag: boolean;
  /** „Starten“ gibt es noch nicht: nicht gestartet und vor dem Termintag (nur hier – CT-App und CT-Web starten jederzeit). */
  startGesperrt: boolean;
  /** Live läuft in CT schon seit vor dem Termintag (Test, Versehen): seit wann (ms); sonst `null`. */
  altStart: number | null;
  /** Sekunden bis zum Beginn des Termins (erster Punkt nach dem Vorlauf mit Plan-Zeit); `null` ohne Beginn. Negativ: vorbei. */
  bisBeginnSek: number | null;
}

/** Die ganze Rechnung hinter „Live“ – siehe Dateikopf. */
export function liveSicht(e: LiveEingabe): LiveSicht {
  const { liste, stand, betriebsart } = e;
  const titel = e.titel ?? ((p: LivePunkt) => p.title);
  const termintag = termintagBeginn(e.tag, e.zeitzone);
  // Was davor gestartet wurde, zählt nicht (`laeufeAus`); mit den Läufen kommt der wirksame Stand.
  const { laeufe } = laeufeAus(e.verlauf, { ab: termintag, liste, korrekturen: e.korrekturen });
  const wirksam = wirksamerStand(stand, laeufe);
  // Gerechnet wird in der Uhr von ChurchTools, damit Restzeit und Abweichung auf allen Geräten gleich sind.
  const jetzt = e.jetzt - e.versatz;
  const lage = liveLage(liste, wirksam, jetzt, betriebsart);

  const jetztPunkt = lage.art === 'ende' ? null : lage.jetzt;
  const dann = lage.art === 'ende' ? null : lage.dann;
  const mit = lage.art === 'ende' ? [] : lage.mit;
  const rest =
    lage.art === 'laeuft'
      ? { sek: lage.restSek, dauer: lage.dauerSek }
      : lage.art === 'nach-plan' && lage.jetzt && lage.restSek !== null
        ? { sek: lage.restSek, dauer: lage.jetzt.dauerSek }
        : null;
  const ueber = rest !== null && rest.sek < 0;
  const letzteMinute = rest !== null && !ueber && rest.sek <= LETZTE_MINUTE_SEK;
  const konto = lage.konto;

  // „Weiter“/„Zurück“ vom rohen Stand aus (dorthin schreibt ein Klick) – mit der gezeigten Lage für „bis Beginn“.
  const weiter = weiterZiel(liste, stand, lage).stelle;
  const zurueck = zurueckZiel(liste, stand, lage).stelle;

  const weiterPunkt =
    lage.art === 'ende' || weiter >= endeStelle(liste) ? null : (liste[weiter - 1] ?? null);
  const laeuftInCt = (stand?.stelle ?? 0) >= 1;
  const vorTermintag = jetzt < termintag;
  const beginn = beginnGrenze(liste);

  return {
    jetzt,
    termintag,
    laeufe,
    wirksam,
    lage,
    jetztPunkt,
    dann,
    mit,
    rest,
    ueber,
    letzteMinute,
    konto,
    prognose: lage.art === 'ende' ? null : prognose(liste, konto, jetztPunkt),
    beginne: beginnJePunkt({
      liste,
      laeufe,
      stand: wirksam,
      stelle: lage.art === 'laeuft' ? lage.stelle : lage.art === 'ende' ? endeStelle(liste) : null,
      konto,
      termintag,
    }),
    weiter,
    weiterPunkt,
    zurueck,
    jetztTitel:
      lage.art === 'ende'
        ? 'Ablauf vorbei'
        : jetztPunkt
          ? titel(jetztPunkt)
          : lage.art === 'nach-plan' && lage.vorbei
            ? 'Laut Plan vorbei'
            : 'Noch nicht begonnen',
    weiterTitel: lage.art === 'ende' ? '' : weiterPunkt ? titel(weiterPunkt) : 'Ende',
    zurueckTitel: zurueck <= 0 ? 'Noch nicht gestartet' : titel(liste[zurueck - 1]),
    laeuftInCt,
    vorTermintag,
    startGesperrt: !laeuftInCt && vorTermintag,
    altStart: laeuftInCt && stand?.seit != null && stand.seit < termintag ? stand.seit : null,
    bisBeginnSek: beginn === null ? null : Math.round((beginn - jetzt) / 1000),
  };
}
