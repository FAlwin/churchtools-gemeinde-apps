/**
 * **Regeln des Formular-Baukastens** (A5, Umbau nach Alwins Wunsch vom 13.10.2026: „ein bisschen näher an Jotform“,
 * Baukasten wie Campflow). Reine Funktionen – die Erweiterung (Ziehen, Ablegen, Antippen) und das Speichern
 * (`formularFelder.ts`) nutzen dieselben, damit Bildschirm und gespeicherte Reihenfolge nie auseinanderlaufen.
 */
import {
  ctZusatzSpalten,
  standardFormular,
  type Feld,
  type Feldtyp,
  type Formular,
  type OeffentlicheEinstellungen,
} from './formular';
import { feldName } from './bedingungen';
import {
  kastenMarkenKnapp,
  kastenStelle,
  mitKasten,
  mitKastenMarken,
  reihe,
  type Kasten,
} from './teilnehmende';
import { standardListe } from './zeilenListe';

export type Bereich = keyof Formular;

/**
 * **Empfohlene Bausteine** – Felder mit fester Bedeutung (Übersicht, Check-in, Preise nach Alter). Jedes gibt es
 * höchstens einmal im Formular; daher feste Kennungen. Die fünf aus dem Grundformular (`standardFormular`)
 * werden von dort übernommen, damit Frage und Hilfetext an EINER Stelle stehen; Adresse (F4), Anrede (E77), Gesundheit
 * und Notfallkontakt sind mit dem Baukasten dazugekommen.
 */
export interface Empfohlen {
  id: string;
  /** Name der Kachel. */
  name: string;
  /** Wo das Feld hinkommt, wenn es angetippt statt gezogen wird. */
  bereich: Bereich;
  feld: Feld;
}

const GRUND = standardFormular();
const ausGrund = (id: string): Feld => {
  const f = [...GRUND.anmeldung, ...GRUND.person].find((x) => x.id === id)!;
  // Beim Einfügen eingeschaltet; das Geburtsdatum ist nur als Pflicht sinnvoll (Preise nach Alter).
  return { ...f, zustand: id === 'birth' ? 'pflicht' : 'freiwillig' };
};
const neuesStandardFeld = (id: string, typ: Feldtyp, frage: string, hilfe: string): Feld => ({
  id,
  art: 'standard',
  typ,
  frage,
  hilfe,
  zustand: 'freiwillig',
  antworten: [],
});

// Paket D (Fund 23): Wo der Fragetext lang ist, bringt der Baustein seinen Kurznamen mit (Spalte, Druckliste, Team-Mail).
export const EMPFOHLEN: Empfohlen[] = [
  { id: 'birth', name: 'Geburtsdatum', bereich: 'person', feld: ausGrund('birth') },
  // E77 (Alwin 09.12.2026, gemessen M18): Frau / Herr ins Personenfeld `sexId` – je Person, wie das Geburtsdatum.
  {
    id: 'anrede',
    name: 'Anrede',
    bereich: 'person',
    feld: neuesStandardFeld('anrede', 'anrede', 'Anrede', ''),
  },
  { id: 'tel', name: 'Telefon', bereich: 'anmeldung', feld: ausGrund('tel') },
  // F4 (Entwurf `f4-adresse-v1`, Alwin 17.11.2026): Straße, PLZ und Ort in den Personenfeldern – ersetzt die
  // frühere „Anschrift“ (ein Textfeld, Kennung `addr`). Formulare, die sie schon haben, behalten sie.
  {
    id: 'adresse',
    name: 'Adresse',
    bereich: 'anmeldung',
    feld: neuesStandardFeld('adresse', 'adresse', 'Adresse', ''),
  },
  {
    id: 'notfall',
    name: 'Notfallkontakt',
    bereich: 'anmeldung',
    feld: {
      ...neuesStandardFeld(
        'notfall',
        'text',
        'Notfallkontakt während der Veranstaltung',
        'Name und Telefonnummer',
      ),
      kurz: 'Notfallkontakt',
    },
  },
  // A6-2b (Alwin, 14./15.10.2026, Entwurf `a6-2b-entwurf-v2`): einmal je Anmeldung, gilt für alle Kinder.
  {
    id: 'eltern',
    name: 'Erziehungsberechtigte',
    bereich: 'anmeldung',
    feld: {
      ...neuesStandardFeld(
        'eltern',
        'erziehungsberechtigte',
        'Erziehungsberechtigte',
        'Für alle angemeldeten Kinder.',
      ),
      zustand: 'pflicht',
    },
  },
  {
    id: 'sign',
    name: 'Unterschrift',
    bereich: 'anmeldung',
    feld: {
      ...neuesStandardFeld('sign', 'unterschrift', 'Unterschrift', 'Mit dem Finger oder der Maus.'),
      zustand: 'pflicht',
    },
  },
  {
    id: 'allergy',
    name: 'Allergien & Essen',
    bereich: 'person',
    feld: { ...ausGrund('allergy'), kurz: 'Allergien' },
  },
  {
    id: 'health',
    name: 'Gesundheit',
    bereich: 'person',
    feld: {
      ...neuesStandardFeld(
        'health',
        'textarea',
        'Gesundheitliche Hinweise',
        'z. B. Medikamente, Asthma',
      ),
      kurz: 'Gesundheit',
    },
  },
  {
    id: 'foto',
    name: 'Foto-Erlaubnis',
    bereich: 'person',
    feld: { ...ausGrund('foto'), kurz: 'Fotos' },
  },
  { id: 'note', name: 'Bemerkungen', bereich: 'anmeldung', feld: ausGrund('note') },
];

/**
 * Felder, die nur in EINEN Bereich passen. Name und E-Mail gehören zur Anmeldung, der Name jeder Person und das
 * Geburtsdatum (ChurchTools-Personenfeld, Preise nach Alter) zur Person, die Bemerkungen zur Anmeldung. Wohin
 * sie auch gezogen werden – sie landen in ihrem Bereich; dort aber an jeder Stelle (Alwin, 13.10.2026: „Ich
 * möchte alles verschieben können“).
 */
export const BEREICH_FEST: Record<string, Bereich> = {
  name: 'anmeldung',
  mail: 'anmeldung',
  note: 'anmeldung',
  // A2-2 (E84): Telefon des Kontakts und die Einwilligung zum Datenschutz stehen einmal je Anmeldung, der Preis rechnet
  // über die ganze Anmeldung – sie gehören nie in den Kasten „Weitere Personen“/„Kinder“.
  tel: 'anmeldung',
  priv: 'anmeldung',
  price: 'anmeldung',
  // Einmal je Anmeldung – für alle Kinder dieselben Erziehungsberechtigten, eine Unterschrift (A6-2b).
  eltern: 'anmeldung',
  sign: 'anmeldung',
  pname: 'person',
  birth: 'person',
  // E77: die Anrede gehört zur Person – ein Personenfeld je Teilnehmer (`anrede.ts`).
  anrede: 'person',
};

/** In welchem Bereich steht das Feld? `null`, wenn es (noch) nicht im Formular ist. */
export function bereichVon(formular: Formular, feldId: string): Bereich | null {
  if (formular.anmeldung.some((f) => f.id === feldId)) return 'anmeldung';
  if (formular.person.some((f) => f.id === feldId)) return 'person';
  return null;
}

// ── Wohin darf ein Baustein? Die EINE Regel für Lücke, Ablegen und Speichern (A2-2, E84) ──

/**
 * **Die Lage, in der ein Baustein abgelegt werden soll.** `beantwortet`: die Fragen, zu denen es schon Antworten
 * gibt (Kennungen) – nur der Baukasten kennt sie (aus ChurchTools), das Speichern prüft ohne sie. `wer` ist ohne
 * Wirkung: Die Regeln für den Kasten hängen nicht daran, wer sich anmeldet.
 */
export interface Lage {
  wer?: OeffentlicheEinstellungen['wer'];
  formular: Formular;
  beantwortet?: ReadonlySet<string>;
}

/**
 * Eine Stelle im Formular: vor `vorId` im Bereich. `null` heißt **wirklich ganz unten** (nicht „vor die Bemerkungen“ –
 * dafür gibt es `standardStelle`). Bei den Anmeldungsfragen entscheidet die Stelle auch, ob das Feld über oder unter dem
 * Kasten steht (`unterKasten`, siehe `einordnen`): vor einem Feld unter dem Kasten = darunter, ganz unten = darunter,
 * sobald etwas darunter steht – und **vor `kastenStelle` = über dem Kasten**, ans Ende der oberen Fragen.
 */
export interface Ziel {
  bereich: Bereich;
  vorId: string | null;
}

/** Der Platz, an dem etwas eingefügt würde: Stelle in der Liste (nicht gefunden = ans Ende). */
function stelleIn(liste: Feld[], vorId: string | null): number {
  const i = vorId === null ? -1 : liste.findIndex((f) => f.id === vorId);
  return i < 0 ? liste.length : i;
}

/**
 * **Steht ein Feld, das vor `vorId` in die Anmeldungsfragen kommt, unter dem Kasten?** `fo`: das Formular ohne das
 * Feld, mit Marken (`mitKastenMarken`). Vor `kastenStelle` heißt „über dem Kasten“ (das Ende der oberen Fragen, wie bei
 * `standardStelle`), ganz unten heißt darunter, sobald dort etwas steht, sonst wie das Feld, vor dem es steht. Der Preis
 * steht immer darunter – er rechnet aus den Personen (`darf` lässt ihn nur dorthin).
 */
function unterDemKasten(fo: Formular, was: Feld, vorId: string | null): boolean {
  if (was.typ === 'price') return true;
  const kasten = ersteUnten(fo);
  if (vorId === null) return kasten !== null;
  if (vorId === kasten) return false;
  return !!fo.anmeldung.find((f) => f.id === vorId)?.unterKasten;
}

/**
 * Wie `kastenStelle`, aber ohne den Lese-Übergang – für ein Formular, das ihn schon hinter sich hat (`ohneFeld`). Sonst
 * sähe ein Formular, aus dem gerade der Preis genommen ist, wie ein älteres aus und bekäme die Marken neu.
 */
function ersteUnten(fo: Formular): string | null {
  return fo.anmeldung.find((f) => f.unterKasten)?.id ?? null;
}

/** Das Formular ohne das Feld – mit den Marken des Kastens (der Lese-Übergang zuerst, sonst gingen sie verloren). */
function ohneFeld(formular: Formular, feldId: string): Formular {
  const fo = mitKastenMarken(formular);
  return {
    anmeldung: fo.anmeldung.filter((f) => f.id !== feldId),
    person: fo.person.filter((f) => f.id !== feldId),
  };
}

const BEREICH_TEXT: Record<Bereich, string> = {
  anmeldung: 'zu den Fragen der Anmeldung (einmal je Anmeldung), nicht zu den Personen',
  person: 'zu den Fragen je Person, nicht zu denen der Anmeldung',
};

/** Die Anmeldungsfragen in der Folge, in der das Formular sie zeigt: erst über, dann unter dem Kasten. */
function anmeldungInReihe(formular: Formular): Feld[] {
  const { oben, unten } = reihe(formular);
  return [...oben, ...unten];
}

/**
 * **Darf `was` dorthin?** `null` = ja; sonst der Grund – der Baukasten zeigt ihn als „Nicht hier: …“. Die EINE Regel
 * für die Lücke beim Ziehen (`zielAus`) und das Ablegen (`einordnen`), dazu die Aufrufer beim Speichern
 * (`formularFelder.ts`) und die Vorlagen: Vorher stand sie dreimal an verschiedenen Stellen (eine feste „am Ende“-Regel im
 * Ziehen, `BEREICH_FEST` in `einordnen`, nichts bei „Lücke“) – genau daraus entstand Fund 16.
 *
 * - **Preis** nur bei den Anmeldungsfragen an oder nach `kastenStelle` – er rechnet aus den Personen darüber.
 *   Datenschutz, Name und E-Mail frei bei den Anmeldungsfragen (A2-3a, E84); fest am Ende ist nur „Verbindlich
 *   anmelden“ (kein Feld).
 * - **Feste Bereiche** (`BEREICH_FEST`): Name, E-Mail, Telefon, Bemerkungen, Unterschrift … nie in den Kasten, der
 *   Name jeder Person und das Geburtsdatum nie zu den Fragen der Anmeldung.
 * - **Beantwortete Fragen** (`lage.beantwortet`) behalten ihren Bereich.
 * - **Der Kasten** (`'kasten'`, A2-4): nur bei den Anmeldungsfragen und an oder vor dem Preis.
 */
export function darf(lage: Lage, was: Feld | 'kasten', ziel: Ziel): string | null {
  const { formular } = lage;
  if (was === 'kasten') {
    if (ziel.bereich !== 'anmeldung')
      return 'Der Kasten gehört zu den Fragen der Anmeldung, nicht zu den Personen.';
    // In der Reihenfolge, in der das Formular die Fragen zeigt (`reihe`: erst über, dann unter dem Kasten) – nicht in
    // der Rohfolge der Liste: Die Stelle des Kastens ist „vor diesem Feld“ in der angezeigten Folge.
    const anm = anmeldungInReihe(formular);
    const preis = anm.findIndex((f) => f.typ === 'price');
    return preis >= 0 && stelleIn(anm, ziel.vorId) > preis
      ? 'Der Preis rechnet aus den Personen darüber – der Kasten muss davor stehen.'
      : null;
  }
  const name = feldName(was);
  const fest = BEREICH_FEST[was.id];
  if (fest && fest !== ziel.bereich) return `${name} gehört ${BEREICH_TEXT[fest]}.`;
  const da = bereichVon(formular, was.id);
  if (da && da !== ziel.bereich && lage.beantwortet?.has(was.id))
    return `${name} hat schon Antworten – sie bleibt, wo sie ist.`;
  if (was.typ === 'price' && ziel.vorId !== was.id) {
    const ohne = ohneFeld(formular, was.id);
    const vor = ohne.anmeldung.find((f) => f.id === ziel.vorId);
    const kasten = ersteUnten(ohne);
    // An oder nach der Stelle des Kastens: ganz unten, vor ihr oder vor einem Feld darunter.
    if (ziel.vorId !== null && ziel.vorId !== kasten && !vor?.unterKasten)
      return 'Der Preis rechnet aus den Personen darüber – er steht unter dem Kasten.';
  }
  return null;
}

/**
 * **Darf der Baustein „Weitere Personen“/„Kinder anmelden“ hinzugefügt, entfernt oder getauscht werden?** Nicht mit
 * Anmeldungen: Sie wurden mit diesem Aufbau gemacht (Entwurf A v4: auch das Hinzufügen ist dann gesperrt). Nur das
 * Verschieben des Kastens im Formular bleibt möglich.
 */
export function kastenSperre(anmeldungenDa: boolean): string | null {
  return anmeldungenDa
    ? 'Es gibt schon Anmeldungen – „Weitere Personen“ bzw. „Kinder anmelden“ lässt sich nicht mehr hinzufügen, entfernen oder tauschen.'
    : null;
}

/** Schaut eine Bedingung von `g` auf die Frage `id`? (Sichtbarkeit oder einzelne Antworten.) */
function schautAuf(g: Feld, id: string): boolean {
  return (
    !!g.bed?.regeln.some((r) => r.feld === id) ||
    Object.values(g.antwortBed ?? {}).some((b) => b.regeln.some((r) => r.feld === id))
  );
}

/**
 * **Darf der Haken „auch für weitere Personen“ an `f` umgeschaltet werden?** `null` = ja; sonst der Grund. Nicht, wenn es
 * schon Antworten gibt, und nicht, wenn danach eine Frage, die für weitere Personen gefragt wird, von einer Frage
 * abhängt, die nur Person 1 gestellt wird: Ihre Bedingung wäre bei Person 2 und später nie erfüllt (`regelErfuellt`
 * liest die Antwort derselben Person). Gebaut wie `verschiebenSperre`: gesperrt wird nur, was das Umschalten NEU
 * kaputt macht.
 */
export function hakenSperre(lage: Lage, f: Feld): string | null {
  const name = feldName(f);
  if (lage.beantwortet?.has(f.id))
    return `${name} hat schon Antworten – der Haken bleibt, wie er ist.`;
  const person = lage.formular.person;
  const nurErste = (x: Feld) => (x.id === f.id ? !f.nurErste : !!x.nurErste);
  const fehler = (g: Feld, q: Feld) =>
    `${feldName(g)} hängt von ${feldName(q)} ab – beide müssen für weitere Personen gefragt werden oder beide nur bei der ersten Person.`;
  for (const g of person) {
    if (nurErste(g)) continue;
    for (const q of person) {
      if (q.id === g.id || !nurErste(q) || !schautAuf(g, q.id)) continue;
      // Gesperrt wird nur, was das Umschalten neu verursacht – nicht eine schon vorhandene Lage.
      if (g.id === f.id || q.id === f.id) return fehler(g, q);
    }
  }
  return null;
}

/**
 * **Die Standardstelle** für ein Feld ohne Zielangabe (Antippen, Vorlagen, ein neu gespeichertes Feld): ans Ende des
 * Bereichs – oberhalb des Kastens (bei der Anmeldung vor dem, was darunter steht) und vor die Bemerkungen, wenn sie
 * gerade abschließen. Als `vorId`; `null` = ans Ende. `feldId`: das Feld selbst zählt nicht mit (die Bemerkungen
 * selbst kommen wirklich ans Ende).
 */
export function standardStelle(
  formular: Formular,
  bereich: Bereich,
  feldId?: string,
): string | null {
  const ohne: Formular = {
    anmeldung: formular.anmeldung.filter((f) => f.id !== feldId),
    person: formular.person.filter((f) => f.id !== feldId),
  };
  const unten = bereich === 'anmeldung' ? kastenStelle(ohne) : null;
  const oben =
    unten === null ? ohne[bereich] : ohne[bereich].slice(0, stelleIn(ohne[bereich], unten));
  return oben.at(-1)?.id === 'note' ? 'note' : unten;
}

/**
 * **Welche Fragen sind schon beantwortet?** (Kennungen.) Aus den Zählern je Spalte in ChurchTools: `gesamt` liefert zu
 * einer Spalten-ID, wie oft sie beantwortet ist. Mehrere Spalten eines Felds (Adresse, Unterschrift) zählen zusammen.
 */
export function beantworteteIds(
  formular: Formular,
  ctFelder: Readonly<Record<string, number>>,
  gesamt: (ctId: number) => number,
): Set<string> {
  const da = new Set<string>();
  for (const f of [...formular.anmeldung, ...formular.person])
    for (const spalte of [f.id, ...ctZusatzSpalten(f).map((z) => z.schluessel)]) {
      const ctId = ctFelder[spalte];
      if (ctId !== undefined && gesamt(ctId) > 0) da.add(f.id);
    }
  return da;
}

/**
 * **Ein Feld einordnen**: vor `vorId` in `bereich`, oder – bei `null` – wirklich ganz unten (die Standardstelle mit
 * den Bemerkungen unten gibt `standardStelle`). Steht das Feld schon im Formular, wird es verschoben, auch in den
 * anderen Bereich; sonst (`neu`) eingefügt. Geht es dorthin nicht (`darf`, ohne `beantwortet`), bleibt das Formular
 * unverändert – dieselbe Angabe zurück –, wer speichert, prüft vorher selbst mit `darf` und meldet den Grund.
 */
export function einordnen(
  formular: Formular,
  feldId: string,
  wohin: Bereich,
  vorId: string | null,
  neu?: Feld,
): Formular {
  const da = bereichVon(formular, feldId);
  const feld = da ? formular[da].find((f) => f.id === feldId)! : neu;
  if (!feld) return formular;
  if (vorId === feldId || darf({ formular }, feld, { bereich: wohin, vorId })) return formular;
  const ohne = ohneFeld(formular, feldId);
  const liste = ohne[wohin];
  // A2-3a: Die Marke des Kastens folgt der Stelle (`unterDemKasten`) – bei den Personen gibt es keine.
  // „Nur für die erste Person“ gibt es nur bei Personenfragen – wer in die Anmeldung wechselt, nimmt es nicht mit.
  const { unterKasten: _alt, nurErste: _erste, ...rest } = feld;
  const gesetzt: Feld = {
    ...rest,
    ...(wohin === 'person' && feld.nurErste ? { nurErste: true as const } : {}),
    ...(wohin === 'anmeldung' && unterDemKasten(ohne, feld, vorId)
      ? { unterKasten: true as const }
      : {}),
  };
  const stelle = stelleIn(liste, vorId);
  // Was der Lese-Übergang ohnehin ergäbe, wird nicht gespeichert (`kastenMarkenKnapp`).
  return kastenMarkenKnapp({
    ...ohne,
    [wohin]: [...liste.slice(0, stelle), gesetzt, ...liste.slice(stelle)],
  });
}

/**
 * **Den Kasten „Weitere Personen“/„Kinder“ setzen**: vor das Anmeldungsfeld `vorId` (`null` = hinter alle). Alles, was
 * ab dort steht, ist „unter dem Kasten“ (`unterKasten`), alles davor darüber – die Marken werden aus der Folge, in der
 * das Formular die Fragen zeigt, neu gesetzt (`mitKastenMarken` zuerst, danach `kastenMarkenKnapp`, wie bei
 * `einordnen`); die Felder stehen danach in dieser Folge. Geht es dorthin nicht (`darf` mit `'kasten'`), bleibt das
 * Formular unverändert – wer speichert, prüft vorher selbst und meldet den Grund.
 */
export function kastenSetzen(formular: Formular, vorId: string | null): Formular {
  if (darf({ formular }, 'kasten', { bereich: 'anmeldung', vorId })) return formular;
  const fo = mitKastenMarken(formular);
  const liste = anmeldungInReihe(fo);
  const stelle = stelleIn(liste, vorId);
  const anmeldung = liste.map(({ unterKasten: _u, ...f }, i) =>
    i >= stelle ? { ...f, unterKasten: true as const } : f,
  );
  return kastenMarkenKnapp({ ...fo, anmeldung });
}

/**
 * **Den Baustein ändern und – wenn angegeben – den Kasten setzen**: die EINE Rechnung für das Schreiben
 * (`kastenSpeichern`) und den Zwischenstand im Baukasten. `wer` wird nur über `mitKasten` gesetzt (nie direkt), die
 * Stelle über `kastenSetzen`. Ohne `vorId` bleibt der Kasten, wo er steht – auch beim Entfernen und wieder Einsetzen
 * (`unterKasten` bleibt an den Feldern).
 */
export function kastenAnwenden(
  e: OeffentlicheEinstellungen,
  kasten: Kasten,
  vorId?: string | null,
): OeffentlicheEinstellungen {
  const formular = vorId === undefined ? e.formular : kastenSetzen(e.formular, vorId);
  return mitKasten({ ...e, formular }, kasten);
}

/**
 * Die Kennung des Felds, das nach `feldId` im Bereich steht (für „Kopie gleich darunter“); `null` = am Ende.
 */
export function naechsteId(formular: Formular, feldId: string): string | null {
  const b = bereichVon(formular, feldId);
  if (!b) return null;
  const liste = formular[b];
  const i = liste.findIndex((f) => f.id === feldId);
  return liste[i + 1]?.id ?? null;
}

/** **Was ein neuer Baustein mitbringt** – Frage, Antworten, freiwillig. */
export function bausteinFeld(typ: Feldtyp, id: string): Feld {
  const frage: Partial<Record<Feldtyp, string>> = {
    janein: 'Neue Ja/Nein-Frage',
    check: 'Ich bin einverstanden, dass …',
    radio: 'Neue Auswahl',
    select: 'Neue Auswahl',
    multi: 'Neue Mehrfachauswahl',
    date: 'Datum',
    number: 'Anzahl',
    ueberschrift: 'Zwischenüberschrift',
    info: 'Hinweis',
    trenner: '',
    // F2c: Der Name ist Pflicht (`feldFehler`) – vorbelegt, beim Einfügen markiert zum Überschreiben.
    schritt: 'Neuer Schritt',
    // F6a: mit zwei Spalten („Was“, „Anzahl“) und höchstens 10 Zeilen (`standardListe`).
    liste: 'Neue Liste',
  };
  return {
    id,
    art: 'eigen',
    typ,
    frage: frage[typ] ?? 'Neue Frage',
    hilfe: typ === 'info' ? 'Hier steht ein Hinweis für die Gäste.' : '',
    zustand: 'freiwillig',
    antworten:
      typ === 'radio' || typ === 'select' || typ === 'multi' ? ['Antwort 1', 'Antwort 2'] : [],
    ...(typ === 'liste' ? { liste: standardListe() } : {}),
  };
}

/** Eine Kennung, die es im Formular noch nicht gibt (`f1`, `f2` …). */
export function neueFeldKennung(formular: Formular): string {
  const vergeben = new Set([...formular.anmeldung, ...formular.person].map((f) => f.id));
  for (let i = 1; ; i++) if (!vergeben.has(`f${i}`)) return `f${i}`;
}
