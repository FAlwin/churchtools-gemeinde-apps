/**
 * **Anmeldung von Hand** (A7-4, Entwurf `a7-4-von-hand-v1`, abgenommen 22.10.2026) – Telefon, Papier, nach dem
 * Anmeldeschluss. Erst die Person in ChurchTools suchen, sonst neu anlegen; dann dieselben Fragen wie im Formular.
 *
 * - Geschrieben wird, was das Formular schreiben würde – dieselbe Regel (`anmeldungAufbauen`): Felder, Betrag,
 *   Aufschlüsselung, Auswahl, Extras, Anmelde-Nr.
 * - Unterschreiben kann nur die Familie selbst. Liegt die Unterschrift auf Papier vor, steht das mit Name und Tag im
 *   Feld (`unterschriftAufPapier`); sonst bleibt es leer (Alwin, 22.10.2026).
 * - Platz wie im Formular (`platzPlan`): Wartet jemand oder ist alles voll, kommt die Person hinten auf die Warteliste
 *   – oder das Team gibt ihr trotzdem einen Platz und erhöht dabei die Plätze (wie beim Nachrücken, A7-3).
 * - Gemessen 19.10.2026: Anlegen (`POST /persons`) und Eintragen (`PUT /groups/{id}/members/{personId}`) schicken
 *   **keine** Mail – Bescheid gibt es als fertige Mail (`bescheidMail`, Art `angemeldet`).
 */
import type { Antworten, Feld, Formular, OeffentlicheEinstellungen } from './formular';
import { lageNach, noetigeAnhebung, type Anhebung, type Dazu, type GrenzLage } from './begrenzung';
import { gefragt } from './reihe';
import { einmalFelder, type CtGruppenfeld, type ListenAnmeldung } from './liste';
import { antwortenAus } from './antwortenAusListe';
import { platzPlan, platzStandAus } from './oeffentlich';
import { anmeldungAufbauen, type CtFormular, type PreisWahl } from './senden';
import { ADRESSE_TEILE, adresseFeld, type AdresseAntwort } from './adresse';
import { ANREDE_CT, anredeFeld, anredeVonPerson } from './anrede';

/** Die Person, die von Hand angemeldet wird – aus ChurchTools oder eben angelegt. */
export interface HandPerson {
  vor: string;
  nach: string;
  geburtstag: string | null;
  email: string | null;
  /** Straße, PLZ, Ort aus dem Profil (F4c) – bei einer neuen Person `null`. */
  adresse: AdresseAntwort | null;
  /** Anrede im Profil (`sexId`, E77) – fehlt bei einer neuen Person. */
  sexId?: number | null;
}

const vonHandGeht = (f: Feld) => !['privacy', 'unterschrift', 'price'].includes(f.typ);
/** Am Telefon hat nicht jede Familie eine E-Mail-Adresse – von Hand ist sie freiwillig. */
const vonHandFreiwillig = (f: Feld): Feld =>
  f.typ === 'email' && f.zustand === 'pflicht' ? { ...f, zustand: 'freiwillig' } : f;

/**
 * **Die Fragen von Hand** – wie im Formular, ohne das Datenschutz-Häkchen (das bestätigt das Team beim Anlegen der
 * Person), ohne die Unterschrift (dafür der Schalter „liegt auf Papier vor“) und ohne Auswahl und Extras (eigener
 * Bereich im Fenster). Die E-Mail-Adresse ist freiwillig, die Anrede auch, wenn sie im Profil steht (`anredeFest`).
 */
export function handFormular(f: Formular, anredeFest = false): Formular {
  // E77: Steht die Anrede schon im Profil (auch „divers“), ist sie gesperrt – Pflicht darf dann nicht blockieren.
  const frei = (x: Feld): Feld =>
    anredeFest && x.typ === 'anrede' && x.zustand === 'pflicht'
      ? { ...x, zustand: 'freiwillig' }
      : vonHandFreiwillig(x);
  return {
    anmeldung: f.anmeldung.filter(vonHandGeht).map(frei),
    person: f.person.filter(vonHandGeht).map(frei),
  };
}

/**
 * **„Person dazu“ ist eine weitere Person** (A2-3b): Fragen „nur für die erste Person“ stellt das Fenster nicht, prüft
 * sie nicht und schickt sie nicht – `gefragt` wie bei Person 2 im Formular. (Im Fenster steht sie an Stelle 0 der
 * Antworten, darum hier und nicht über den Index.)
 */
export function fuerWeitere<T extends Pick<OeffentlicheEinstellungen, 'wer' | 'formular'>>(
  e: T,
): T {
  return {
    ...e,
    formular: { ...e.formular, person: e.formular.person.filter((f) => gefragt(e, f, 1)) },
  };
}

/** Fragt das Formular nach einer Unterschrift? Dann gibt es den Schalter „liegt auf Papier vor“. */
export function mitUnterschrift(f: Formular): boolean {
  return [...f.anmeldung, ...f.person].some((x) => x.typ === 'unterschrift' && x.zustand !== 'aus');
}

/**
 * **Die Antworten zu Beginn** – Name, Geburtsdatum und E-Mail aus ChurchTools. „Angemeldet von“ ist bei Kinder-Events
 * leer (dort melden Eltern an), sonst die Person selbst. Die Adresse (F4c, Entwurf `f4c-von-hand-v1`) ist mit der aus
 * dem Profil vorbelegt; bei „Person dazu“ und „einmal je Anmeldung“ mit der der ersten Person der Anmeldung.
 */
export function handStart(
  e: OeffentlicheEinstellungen,
  p: HandPerson,
  /**
   * „Person dazu“ (A7-4b): die bestehende Anmeldung. Ihre Kontakt-Antworten kommen mit – sonst blieben Fragen je Person,
   * die auf eine Kontakt-Frage schauen, unsichtbar und ungespeichert (F1e, Klick-Runde 6). Gespeichert wird davon
   * nichts: Bei „Person dazu“ gehen nur die Fragen der Person mit.
   */
  dazu: ListenAnmeldung | null = null,
): Antworten {
  const kontakt = e.formular.anmeldung.find((f) => f.typ === 'name');
  const mail = e.formular.anmeldung.find((f) => f.typ === 'email');
  const name = e.formular.person.find((f) => f.typ === 'name');
  const adr = adresseFeld(e.formular);
  const adresseJePerson = adr?.jePerson ? adr.feld : undefined;
  const adresseEinmal = adr && !adr.jePerson ? adr.feld : undefined;
  const einmalVorbelegt = dazu ? (dazu.personen[0]?.adresse ?? null) : p.adresse;
  // E77: die Anrede aus dem Profil – wie das Geburtsdatum.
  const anrede = anredeFeld(e.formular);
  const anredeVorbelegt = anrede && anredeVonPerson(p, anrede);
  return {
    anmeldung: {
      ...(dazu
        ? antwortenAus(e, dazu).anmeldung
        : {
            ...(kontakt && e.wer !== 'kinder'
              ? { [kontakt.id]: { vor: p.vor, nach: p.nach } }
              : {}),
            ...(mail ? { [mail.id]: p.email ?? '' } : {}),
          }),
      ...(adresseEinmal && einmalVorbelegt ? { [adresseEinmal.id]: { ...einmalVorbelegt } } : {}),
    },
    personen: [
      {
        ...(name ? { [name.id]: { vor: p.vor, nach: p.nach } } : {}),
        ...(p.geburtstag ? { birth: p.geburtstag.slice(0, 10) } : {}),
        ...(adresseJePerson && p.adresse ? { [adresseJePerson.id]: { ...p.adresse } } : {}),
        ...(anrede && anredeVorbelegt ? { [anrede.id]: anredeVorbelegt } : {}),
      },
    ],
  };
}

/** Plätze und Warteliste, wie sie jetzt in ChurchTools stehen. */
export interface HandLage {
  belegt: number;
  /** `null` = unbegrenzt. */
  max: number | null;
  /** Wie viele warten. */
  wartende: number;
  /** Gibt es eine Warteliste? */
  warteliste: boolean;
  /** G3: die Lage nach der Grenze des Teams – zählt bei „höchstens … Anmeldungen“. */
  grenze?: GrenzLage;
  /** `false`: Mitarbeiter ohne das Recht, die Grenze zu ändern (`darfEinrichten`). Ohne Angabe: darf. */
  darfAnheben?: boolean;
}

export interface HandPlatz {
  status: 'active' | 'waiting';
  /** Bei `waiting`: hinten an. */
  warteplatz: number | null;
  /** Wen das mitzählen lässt – danach wird vor dem Eintragen frisch gerechnet. */
  dazu: Dazu;
  /** Für einen Platz muss zuerst die Grenze steigen – dann fragt das Fenster. Sonst `null`. */
  anheben: Anhebung | null;
  /** Hat das Team zum Anheben (bzw. zum Platz trotz Warteliste) Ja gesagt? */
  ja: boolean;
  /** Ohne „Ja“ käme die Person auf die Warteliste. */
  wuerdeWarten: boolean;
  /** Voll und keine Warteliste: Ohne „Ja“ lässt sich die Person nicht anmelden. */
  gesperrt: boolean;
  /**
   * Einen Platz geben kann hier nur, wer einrichten darf: Die **Grenze** müsste steigen – oder es ist zwar Platz, aber in
   * ChurchTools steht noch die **Sperrzahl** (nur „höchstens … Anmeldungen“). `null`: nichts davon, oder man darf es.
   */
  nurLeitung: 'grenze' | 'sperre' | null;
}

/**
 * Für einen Eintrag mit Platz (`PUT`) muss die Personen-Grenze in ChurchTools über der Belegung liegen. Bei „höchstens …
 * Anmeldungen“ steht dort oft die Sperrzahl – dann hebt sie `vonHandAnmelden` kurz an, und das darf nur, wer einrichten darf.
 */
export const sperrtEintrag = (maxMembers: number | null, belegt: number) =>
  maxMembers !== null && maxMembers <= belegt;

/**
 * **Platz oder Warteliste** – nach der Regel des Formulars (`platzStandAus`, `platzPlan`): Wartet jemand, kommen Neue
 * hinten an, auch bei freien Plätzen. `ja` gibt trotzdem einen Platz – ist keiner frei, erst nach dem Anheben der Grenze
 * (`anheben`, Alwin 30.12.2026). Es entscheidet die Grenze des Teams, nie die Sperrzahl in ChurchTools (G3).
 *
 * `neueAnmeldung: false`, wenn die Person zu einer Anmeldung kommt, die schon einen Platz hat.
 */
export function handPlatz(lage: HandLage, gesagt: boolean, neueAnmeldung = true): HandPlatz {
  const dazu: Dazu = { personen: 1, anmeldungen: neueAnmeldung ? 1 : 0 };
  const l = lageNach({ ...lage, wartend: lage.wartende });
  const anheben = noetigeAnhebung(l, dazu);
  const sperre = l.nach === 'anmeldungen' && sperrtEintrag(lage.max, lage.belegt);
  const nurLeitung =
    lage.darfAnheben !== false ? null : anheben ? 'grenze' : sperre ? 'sperre' : null;
  const zu = !!anheben || nurLeitung !== null;
  const ja = gesagt && nurLeitung === null;
  const [platz] = platzPlan(
    platzStandAus({
      maxMemberCount: lage.belegt + (zu ? 0 : 1),
      currentMemberCount: lage.belegt,
      // Ohne Grenze lässt ChurchTools auch dann sofort herein, wenn noch jemand wartet.
      requestedWaitinglistSeatsCount: l.grenze === null ? 0 : lage.wartende,
      allowWaitinglist: lage.warteliste,
    }),
    1,
  );
  // Ohne Warteliste und mit freiem Platz (es wartet nur noch jemand von früher) gibt es nichts zu fragen.
  const wartet = platz === 'warteliste' && !ja;
  return {
    status: wartet ? 'waiting' : 'active',
    warteplatz: wartet ? lage.wartende + 1 : null,
    dazu,
    anheben,
    ja,
    wuerdeWarten: platz === 'warteliste',
    gesperrt: platz === 'kein' && zu && !ja,
    nurLeitung,
  };
}

/**
 * Das ChurchTools-Formular, wie `anmeldungAufbauen` es erwartet – aus den Gruppenfeldern der Veranstaltung. Die
 * Personenfelder schreibt die Anmeldung von Hand nicht über die Gruppe (die Person gibt es schon; die Adresse schreibt
 * `vonHandAnmelden` danach ins Profil, F4c). Sie stehen hier nur, damit `anmeldungAufbauen` sie findet – übernommen
 * werden unten nur die Gruppenfelder. Ohne Straße, PLZ und Ort scheiterte „Von Hand“ an jeder Adresse (F4c, Test) – ohne `sexId` an jeder Anrede (E77).
 */
function formularAus(felder: ReadonlyMap<number, CtGruppenfeld>): CtFormular {
  return {
    form: [
      ...[
        'firstName',
        'lastName',
        'email',
        'birthday',
        ...ADRESSE_TEILE.map((t) => t.ct),
        ANREDE_CT,
      ].map((n) => ({
        id: n,
        type: 'person',
        name: n,
      })),
      ...[...felder.values()].map((f) => ({
        id: f.id,
        type: 'custom',
        name: f.name,
        fieldTypeCode: f.fieldTypeCode,
        options: f.options ?? null,
      })),
    ],
  };
}

/**
 * **Die Gruppenfelder einer Anmeldung von Hand** (`fields` für `PUT /groups/{id}/members/{personId}`) – gebaut von
 * `anmeldungAufbauen`, derselben Regel wie im Formular. Wirft `PasstNicht`, wenn ein Feld in ChurchTools fehlt.
 */
export function handFelder(
  e: OeffentlicheEinstellungen,
  a: Antworten,
  wahl: PreisWahl,
  heute: string,
  felder: ReadonlyMap<number, CtGruppenfeld>,
  w: {
    nr: string;
    mitPlatz: boolean;
    papier: string | null;
    /**
     * Person dazu (A7-4b): nur die Felder der Person und die Anmelde-Nr. – Kontakt, Unterschrift, Auswahl und die
     * Zahlung der Anmeldung stehen schon bei der ersten Person und bleiben dort.
     */
    nurPerson?: boolean;
  },
): Record<number, string | string[]> {
  // Gezeichnet wird von Hand nichts – auch keine alte Antwort darf als Unterschrift durchrutschen.
  const ohneStriche = (w: Record<string, unknown>, liste: Feld[]) =>
    Object.fromEntries(
      Object.entries(w).filter(([id]) => liste.find((f) => f.id === id)?.typ !== 'unterschrift'),
    ) as Antworten['anmeldung'];
  const nurVonHand: Antworten = {
    anmeldung: ohneStriche(a.anmeldung, e.formular.anmeldung),
    personen: a.personen.map((p) => ohneStriche(p, e.formular.person)),
  };
  const { forms } = anmeldungAufbauen(
    w.nurPerson ? fuerWeitere(e) : e,
    nurVonHand,
    wahl,
    heute,
    formularAus(felder),
    {
      nr: w.nr,
      mitPlatz: [w.mitPlatz],
      ...(w.papier ? { papier: w.papier } : {}),
      ...(w.nurPerson ? { nurPerson: true } : {}),
    },
  );
  const einmal = new Set(w.nurPerson ? einmalFelder(e) : []);
  return Object.fromEntries(
    forms[0].form
      .filter((x) => x.type === 'custom' && !einmal.has(Number(x.id)))
      .map((x) => [Number(x.id), x.value]),
  );
}
