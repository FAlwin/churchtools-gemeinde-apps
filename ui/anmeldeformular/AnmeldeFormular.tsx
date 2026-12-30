import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { type Antwort, type Antworten, type Feld } from '@shared/anmeldung/formular';
import {
  ersteFuelltAus,
  gefragt,
  kastenVon,
  mehrerePersonen,
  reihe,
} from '@shared/anmeldung/teilnehmende';
import { folge, istGemischt } from '@shared/anmeldung/mischen';
import { nieUebersprungen } from '@shared/anmeldung/reihe';
import { aufteilen } from './abschnitte';
import { kontaktnameEinsetzen, personNameVersteckt } from '@shared/anmeldung/einzelnName';
import { datumText } from '@shared/ct/datum';
import { loeschDatum } from '@shared/anmeldung/termin';
import { betragAus, personenNamen, wartelistenZeile } from '@shared/anmeldung/senden';
import { platzPlan, type PlatzStand } from '@shared/anmeldung/oeffentlich';
import { mehrAlsVorgesehen, optionRest } from '@shared/anmeldung/kontingent';
import { euroText, kannEtwasKosten, preisKurz } from '@shared/anmeldung/preis';
import { leereAntworten, loginAntworten, loginVersteckt, type LoginModus } from './daten';
import { HONIGTOPF_NAME } from '@shared/anmeldung/spamschutz';
import s from './AnmeldeFormular.module.scss';
import { FeldEingabe } from './FeldEingabe';
import { FormularFuss } from './FormularFuss';
import { FormularRahmen, Symbol, type Ansicht } from './FormularRahmen';
import { EINLADUNG_HAKEN, einladungErlaubt } from '@shared/anmeldung/einladung';
import { Ergebnis } from './FormularErgebnis';
import { useAbsenden, usePlaetze, type Abschicken } from './useAbsenden';
import { useBedingungen } from './useBedingungen';
import { useSchritte } from './useSchritte';
import { SchrittFortschritt } from './SchrittFortschritt';
import { freiEingabe } from '@shared/anmeldung/freieAntwort';

/**
 * **Das Anmeldeformular, wie Gäste es sehen** (A5) – EINE Darstellung für den Baukasten in der Erweiterung
 * (dort mit `baukasten`: Felder auswählen, ziehen, direkt bearbeiten), die Vorschau und das öffentliche
 * Formular (A6). Rechnet mit `berechnePreis` und prüft mit
 * `pruefeAntworten` – dieselben Regeln wie die Nachprüfung. Aussehen nach Vorlage, Farbe, Feldstil, Knöpfen
 * (`AnmeldeFormular.module.scss`, aus dem Entwurf vom 09.10.2026).
 */

/**
 * **Haken für den Baukasten** – damit der Baukasten genau dieses Formular zeigt und nur drumherum eingreift:
 * eine Hülle um jedes Feld (auswählen, ziehen, direkt bearbeiten) und Titel, Begrüßung und Titelbild zum
 * Bearbeiten im Kopf. Mit Haken zeigt das Formular nur eine Person und schickt nichts ab. (Eigene
 * Ablegestellen am Ende der Bereiche gab es kurz – sie erschienen erst beim Ziehen und schoben das Formular
 * unter dem Mauszeiger weg; abgelegt wird deshalb nur auf den Feldern selbst, obere oder untere Hälfte.)
 */
export interface BaukastenHaken {
  feld: (f: Feld, bereich: 'anmeldung' | 'person', inhalt: ReactNode) => ReactNode;
  titel?: ReactNode;
  einleitung?: ReactNode;
  bild?: ReactNode;
  /**
   * Das kleine ⓘ „Woher kommt das?“ (Alwin, 14.10.2026) – an Feldern (`f.id`) hinter der Beschriftung, an den
   * Bereichen „teil“ und „preis“ hinter der Überschrift. `null`, wo es nichts zu erklären gibt.
   */
  hinweis?: (wo: string) => ReactNode;
  /** Der aufgeklappte Hinweis zu einem Bereich (bei Feldern zeigt ihn die Hülle). */
  hinweisText?: (wo: string) => ReactNode;
  /** F2c: der feste Balken „Schritt 1“ ganz oben – nur, wenn das Formular Schritte hat. */
  schrittEins?: ReactNode;
  /**
   * A2-4: Die Hülle um den Kasten „Weitere Personen“ (`weitere`: darin eine Vorschau von Person 2 ohne eigene Hüllen)
   * bzw. „Kinder“ (`kinder`: darin die echten Felder mit ihren Hüllen) – ein eigenes, ziehbares Element.
   */
  kasten?: (art: 'weitere' | 'kinder', inhalt: ReactNode) => ReactNode;
}

/**
 * Überschrift mit ⓘ dahinter – das ⓘ hängt am letzten Wort, sonst rutscht es am Handy allein in eine neue Zeile
 * (Durchklicken 14.10.2026).
 */
function mitHinweis(text: string, knopf: ReactNode): ReactNode {
  if (!knopf) return text;
  const i = text.lastIndexOf(' ');
  return (
    <>
      {text.slice(0, i + 1)}
      <span className={s.zusammen}>
        {text.slice(i + 1)}
        {knopf}
      </span>
    </>
  );
}

/**
 * Das ganze Formular. `vorschau`: mit Musterdaten, „Absenden“ zeigt nur, wie die Bestätigung aussähe. `probe`:
 * das öffentliche Formular als Trockenlauf („Extern öffnen und testen“) – sonst wie für Gäste, schickt aber nichts.
 * Mit `onAbsenden` (öffentliches Formular, A6-2) wird wirklich angemeldet.
 */
export function AnmeldeFormular({
  ansicht,
  heute,
  vorschau = false,
  probe = false,
  start,
  baukasten,
  login,
  onAbsenden,
  plaetzeNachfragen,
}: {
  ansicht: Ansicht;
  heute: string;
  vorschau?: boolean;
  probe?: boolean;
  /** Nur im öffentlichen Formular: wirklich an ChurchTools schicken. Ohne → nur prüfen (Vorschau, Probelauf). */
  onAbsenden?: Abschicken;
  /** Nur im öffentlichen Formular: freie Plätze frisch von ChurchTools – beim Hinzufügen einer Person (#602). */
  plaetzeNachfragen?: () => Promise<PlatzStand>;
  /** Anfangswerte (Vorschau: `musterAntworten`). */
  start?: Antworten;
  /** Im Baukasten: Felder auswählen, ziehen, bearbeiten (siehe `BaukastenHaken`). */
  baukasten?: BaukastenHaken;
  /**
   * **Im Login** (Paket L, L2, Seite „Anmelden“): Die Personen stehen fest (Namen aus ChurchTools), der Kontakt kommt aus
   * dem Profil. Es gibt keine Namensfelder, kein „Person hinzufügen“ und kein „Entfernen“; statt „Weiteres Kind“ steht
   * ein Hinweis auf den Anmelde-Link. Alles andere – Fragen, Preis, Warteliste, Datenschutz – ist dasselbe Formular.
   * Ohne die Angabe ändert sich nichts.
   */
  login?: LoginModus;
}) {
  const e = ansicht.einstellungen;
  const g = e.gestaltung;
  const kinder = e.wer === 'kinder';
  // F1b: Bedingungen (ausblenden, Antworten sperren, Wahl lösen) – im Baukasten aus, dort sieht man alles.
  const {
    antworten: eingaben,
    setAntworten,
    zeigen,
    bedingt,
  } = useBedingungen(
    e.formular,
    () => start ?? (login ? loginAntworten(e, login) : leereAntworten()),
    !baukasten,
  );
  // E79/A2-3b: Wer ausfüllt und teilnimmt (`einzeln`, `familie`), gibt den Namen nur einmal an – Person 1 heißt wie der
  // Kontakt (`einzelnName.ts`). Alles
  // Weitere (Prüfung, Zusammenfassung, Absenden) rechnet mit diesen Antworten.
  // Im Login heißt jede Person wie in ChurchTools: Der Kontakt gibt Person 1 keinen Namen (sonst hieße Ben „Anna“).
  const antworten = useMemo(
    () => (login ? eingaben : kontaktnameEinsetzen(e, eingaben)),
    [e, eingaben, login],
  );
  // F2b: das Formular in Schritten (Entwurf f2-schritte-v1) – im Baukasten nicht, dort steht alles auf einer Bühne.
  const schritt = useSchritte({ e, antworten, aktiv: !baukasten });
  const formular = useRef<HTMLFormElement>(null);
  // A6-5b: Eine ausgebuchte Option ist nicht wählbar – vorausgewählt ist die erste freie.
  const [option, setOption] = useState(() =>
    Math.max(
      0,
      e.preis.grundpreis.optionen.findIndex((o) => optionRest(o) !== 0),
    ),
  );
  const [extras, setExtras] = useState<boolean[]>(e.preis.extras.map(() => false));
  // ── Freie Plätze (`usePlaetze`) ──
  const { platz, fragtNach, hinzufuegen } = usePlaetze({
    ansicht,
    baukasten: !!baukasten,
    plaetzeNachfragen,
    antworten,
    setAntworten,
  });
  const echt = !!onAbsenden && !vorschau && !probe && !baukasten;
  // L4 (E102): der freiwillige Haken „Zugang zu ChurchTools“ – nur im öffentlichen Formular (nicht im Login, nicht im
  // Baukasten) und nur, wenn die Veranstaltung eine Einladungsgruppe kennt (E115). Nie vorausgewählt; kein Teil der
  // Antworten (keine Pflicht, keine Prüfung, nicht in ChurchTools-Feldern der Veranstaltung).
  // L6 (F1): nicht für unter 16-Jährige (`einladungErlaubt` – dieselbe Regel hält auch den Sendeweg zurück).
  const erlaubt = einladungErlaubt(e, antworten, heute);
  const einladungMoeglich = !login && !baukasten && e.einladungGruppe !== undefined && erlaubt;
  const [einladen, setEinladen] = useState(false);
  // Ein gesetzter Haken zählt dann nicht mehr und bleibt auch nicht „hängen“, wenn das Geburtsdatum später kommt.
  useEffect(() => {
    if (!erlaubt) setEinladen(false);
  }, [erlaubt]);

  const sichtbar = (f: Feld) => f.zustand !== 'aus';
  // A2-3a: Die Reihenfolge kommt aus `reihe` – dieselbe Quelle wie die Seiten (`formularSchritte.ts`). Anmeldungsfragen
  // über dem Kasten, die Personen, Anmeldungsfragen darunter; Preis und Datenschutz an ihrer Stelle. Fest am Ende steht
  // nur „Verbindlich anmelden“. Ältere Einstellungen: wie bisher (Kontakt, Personen, Preis, Datenschutz).
  const teile = reihe(e.formular);
  // Der Preisbereich zeigt sich nur mit Auswahl oder Extras – sonst steht der Betrag allein in der Summe unten.
  const preisBereich = e.preis.grundpreis.art === 'auswahl' || e.preis.extras.length > 0;
  // Im Baukasten steht der Preis immer da (mit Platzhalter): Er ist ein Baustein, den man an seine Stelle ziehen kann.
  const gezeigt = (f: Feld) =>
    sichtbar(f) &&
    !loginVersteckt(login, f, 'anmeldung') &&
    (f.typ === 'price' ? preisBereich || !!baukasten : zeigen(f)) &&
    schritt.zeigtKontakt(f);
  const personFelder = e.formular.person.filter(sichtbar);
  // Derselbe Tag, an dem ChurchTools löscht – die eine Regel aus `termin.ts`.
  const loeschtag = loeschDatum(e);
  // Dieselbe Buchung wie beim Abschicken (`buchungAus`) – angezeigter und gespeicherter Betrag sind eine Regel.
  // A6-5a: Wer auf die Warteliste kommt, zählt nicht im Betrag – dieselbe Regel wie beim Abschicken (`betragAus`).
  const betrag = useMemo(
    () =>
      betragAus(
        e,
        antworten,
        { option, extras },
        heute,
        platz && !baukasten
          ? platzPlan(platz, antworten.personen.length).map((x) => x === 'platz')
          : undefined,
      ),
    [e, antworten, option, extras, heute, platz, baukasten],
  );
  const preis = betrag.preis;
  const gewaehlt =
    e.preis.grundpreis.art === 'auswahl' ? e.preis.grundpreis.optionen[option] : undefined;
  const personenMitPlatz = antworten.personen.length - betrag.warten.length;
  const kostet = kannEtwasKosten(e.preis);

  const setAnmeldung = (id: string, w: Antwort) =>
    setAntworten((a) => ({ ...a, anmeldung: { ...a.anmeldung, [id]: w } }));
  const setPerson = (i: number, id: string, w: Antwort) =>
    setAntworten((a) => ({
      ...a,
      personen: a.personen.map((p, j) => (i === j ? { ...p, [id]: w } : p)),
    }));

  const frei = platz ? platz.freiePlaetze : (ansicht.freiePlaetze ?? null);
  const freiZeigen =
    frei !== null &&
    (e.plaetze.zeigen === 'immer' || (e.plaetze.zeigen === 'knapp' && frei < e.plaetze.knappUnter));

  const huelle = (f: Feld, bereich: 'anmeldung' | 'person', inhalt: ReactNode) =>
    baukasten ? <Fragment key={f.id}>{baukasten.feld(f, bereich, inhalt)}</Fragment> : inhalt;
  const personen = baukasten ? antworten.personen.slice(0, 1) : antworten.personen;
  // Wer bekommt was – dieselbe Regel wie beim Abschicken (`platzPlan`).
  const plan = platz && !baukasten ? platzPlan(platz, antworten.personen.length) : null;
  const naechster =
    platz && !baukasten ? platzPlan(platz, antworten.personen.length + 1).at(-1) : 'platz';
  const nichtAlle = !!plan && plan.some((x) => x !== 'platz');
  const alleWarten = !!plan && plan.length > 0 && plan.every((x) => x === 'warteliste');
  const wer = kinder ? 'Kind' : 'Person';

  // ── Absenden (`useAbsenden`) ──
  const {
    fehler,
    setFehler,
    fertig,
    setFertig,
    sendet,
    sendeFehler,
    nochmalFehler,
    honigtopf,
    nochmal,
    absenden,
  } = useAbsenden({
    e,
    antworten,
    option,
    extras,
    preis,
    echt,
    baukasten: !!baukasten,
    onAbsenden,
    spamschutz: !login,
    einladen: einladungMoeglich && einladen,
  });

  const zeilen = betrag.posten.filter((p) => p.betragCent !== null);

  // F2b: blättern – nach oben ins Formular, damit die neue Seite von vorn beginnt. Erst NACH dem Aufbau der neuen Seite
  // (Alwins Test 10.12.2026: in Chrome landete er nach „Weiter“ ganz unten): Vorher sprang die Seite, solange noch die
  // alte, lange Seite dastand, und der Browser hielt danach beim Austausch eine Stelle weiter unten fest.
  const blaettern = useRef(false);
  const nachOben = () => {
    blaettern.current = true;
  };
  useLayoutEffect(() => {
    if (!blaettern.current) return;
    blaettern.current = false;
    formular.current?.scrollIntoView?.({ block: 'start' });
  }, [schritt.nr]);
  function weiter() {
    const fehlt = schritt.weiter();
    setFehler(fehlt);
    if (!fehlt.length) nachOben();
  }
  function zurueck() {
    setFehler([]);
    schritt.zurueck();
    nachOben();
  }
  // F2b: Auf späteren Seiten steht der Name nicht mehr dabei – dort heißt die Person wie eingetragen (Entwurf).
  const namen = personenNamen(e, antworten);
  const mitNamen = login ? true : schritt.mit && !schritt.personenAnlegen;
  const zurueckKnopf = schritt.mit && !schritt.erste && (
    <button type="button" className={s.zurueck} onClick={zurueck}>
      Zurück
    </button>
  );

  /** Eine Anmeldungsfrage – über oder unter dem Kasten, auch der Datenschutz (er nennt den Löschtag). */
  const anmeldungFeld = (f: Feld) =>
    f.typ === 'price'
      ? huelle(f, 'anmeldung', preisAbschnitt(f))
      : huelle(
          f,
          'anmeldung',
          <FeldEingabe
            key={f.id}
            feld={f}
            pfad={`anmeldung.${f.id}`}
            wert={antworten.anmeldung[f.id]}
            onWert={(w) => setAnmeldung(f.id, w)}
            {...freiEingabe(antworten.anmeldung, f.id, setAnmeldung)}
            fehler={fehler}
            zusatz={baukasten?.hinweis?.(f.id)}
            loeschtag={loeschtag}
            veranstalter={ansicht.gemeinde}
            {...bedingt(f, `anmeldung.${f.id}`)}
          />,
        );

  /** Der Preisbereich (Auswahl und Extras) an der Stelle des Preis-Felds. */
  const preisAbschnitt = (preisFeld: Feld) => (
    <section key={preisFeld.id} className={s.sec}>
      <h2>{mitHinweis(preisFeld.frage, baukasten?.hinweis?.('preis'))}</h2>
      {baukasten?.hinweisText?.('preis')}
      {baukasten && !preisBereich && (
        <p className={s.hintline}>
          Der Preis erscheint hier, sobald es eine Auswahl oder Extras gibt – sonst steht der Betrag
          nur in der Summe.
        </p>
      )}
      {e.preis.grundpreis.art === 'auswahl' && (
        <div className={s.pf}>
          <label htmlFor="af-option">
            {e.preis.grundpreis.auswahlName}
            <span className={s.req} aria-hidden="true">
              *
            </span>
          </label>
          <select
            id="af-option"
            value={option}
            onChange={(ev) => setOption(Number(ev.target.value))}
          >
            {e.preis.grundpreis.optionen.map((o, i) => (
              <option key={o.name} value={i} disabled={optionRest(o) === 0}>
                {o.name} · {euroText(o.preisCent)} pro Person
                {optionRest(o) === 0 ? ' – ausgebucht' : ''}
              </option>
            ))}
          </select>
          {gewaehlt && mehrAlsVorgesehen(gewaehlt, personenMitPlatz) && (
            <p className={s.platzHinweis}>
              „{gewaehlt.name}“ ist für {gewaehlt.personenJe}{' '}
              {gewaehlt.personenJe === 1 ? 'Person' : 'Personen'} gedacht – ihr meldet{' '}
              {personenMitPlatz} an. Passt das? Anmelden geht trotzdem.
            </p>
          )}
        </div>
      )}
      {e.preis.extras.length > 0 && (
        <div className={s.pf}>
          <span className={s.lab}>Extras</span>
          <div className={s.choices}>
            {e.preis.extras.map((x, i) => (
              <label key={x.bezeichnung} className={s.choice}>
                <input
                  type="checkbox"
                  checked={extras[i] ?? false}
                  onChange={(ev) =>
                    setExtras(extras.map((c, j) => (i === j ? ev.target.checked : c)))
                  }
                />
                <span>
                  {x.bezeichnung} (+{euroText(x.preisCent)}
                  {x.gilt === 'person' ? ' pro Person' : ''})
                </span>
              </label>
            ))}
          </div>
        </div>
      )}
    </section>
  );

  // ── Die Personen (A2-3b, E86) ──
  // Füllt Person 1 selbst aus (`einzeln`, `familie`), stehen ihre Fragen oben bei „Deine Angaben“ – ohne „Person 1“.
  // Bei „Weitere Personen“ folgen Person 2 … N im Kasten, je nur mit den Fragen, die auch für sie gelten (`gefragt`).
  // Bei „Kinder anmelden“ bleibt alles, wie es war.
  // Im Login gibt es kein „Deine Angaben“ mit Person 1 darin: Wer sich anmeldet, muss nicht selbst dabei sein.
  const fuellt = !login && ersteFuelltAus(e.wer);
  // Im Baukasten gilt dieselbe Regel wie im Formular: Person 1 heißt wie der Kontakt (Name oben nicht gezeichnet), das
  // Namensfeld gehört zu Person 2 … N – im Baukasten steht es in der Vorschau des Kastens „Weitere Personen“.
  const nameVersteckt = (f: Feld, i: number) =>
    loginVersteckt(login, f, 'person') || personNameVersteckt(e, f, i);
  /** Die Fragen, die Person `i` auf dieser Seite sieht – dieselbe Regel wie beim Prüfen (`gefragt`, `pruefeAntworten`). */
  const felderVon = (i: number) =>
    personFelder.filter(
      (f) => gefragt(e, f, i) && !nameVersteckt(f, i) && zeigen(f, i) && schritt.zeigtPerson(f),
    );
  const personFeld = (p: Antworten['personen'][number], i: number, f: Feld, vorschau = false) =>
    (vorschau ? (_f: Feld, _b: 'anmeldung' | 'person', inhalt: ReactNode) => inhalt : huelle)(
      f,
      'person',
      <FeldEingabe
        key={f.id}
        feld={f}
        pfad={`personen.${i}.${f.id}`}
        wert={p[f.id]}
        onWert={(w) => setPerson(i, f.id, w)}
        {...freiEingabe(p, f.id, (k, w) => setPerson(i, k, w))}
        fehler={fehler}
        zusatz={baukasten?.hinweis?.(f.id)}
        {...bedingt(f, `personen.${i}.${f.id}`, i)}
      />,
    );
  const platzBanner = (
    <div className={s.platzBanner} role="status">
      <b>Alle Plätze sind belegt.</b> Anmeldungen kommen auf die Warteliste und rücken nach, wenn
      Plätze frei werden.
    </div>
  );
  // Person 1 heißt bei „Deine Angaben“ „du“ – die Hinweise sprechen sie so an.
  const platzHinweise = (i: number) => {
    const wen = fuellt && i === 0 ? 'dich' : `${wer} ${i + 1}`;
    return (
      <>
        {/* Ohne eigenen Kopf steht das Schildchen von Person 1 hier. */}
        {fuellt && i === 0 && nichtAlle && plan?.[0] === 'platz' && (
          <p>
            <small className={s.platzJa}>Du bekommst einen Platz</small>
          </p>
        )}
        {plan?.[i] === 'warteliste' && !alleWarten && (
          <p className={s.platzHinweis}>
            Für {wen} ist kein Platz mehr frei – {fuellt && i === 0 ? 'du kommst' : 'es kommt'} auf
            die <b>Warteliste</b> und {fuellt && i === 0 ? 'rückst' : 'rückt'} nach, wenn ein Platz
            frei wird.{fuellt && i === 0 ? '' : ' Wenn du das nicht möchtest: „Entfernen“.'}
          </p>
        )}
        {plan?.[i] === 'kein' && (
          <p className={`${s.platzHinweis} ${s.platzHinweisRot}`}>
            Für {wen} ist kein Platz mehr frei, und es gibt keine Warteliste
            {fuellt && i === 0 ? '.' : ' – bitte „Entfernen“.'}
          </p>
        )}
      </>
    );
  };
  // ── Von oben nach unten (`aufteilen`) ──
  // Füllt Person 1 selbst aus, stehen ihre Fragen zwischen denen der Anmeldung – meldet sich jede Person selbst an, auch
  // frei gemischt (G2, `folge`). Sonst (Kinder, Login) haben die Personen ihren eigenen Abschnitt.
  const ich = new Set(fuellt && schritt.mitPersonen ? felderVon(0) : []);
  // Gemischt gibt es kein „unter dem Kasten“: Alles steht in einer Karte, nur Preis und Datenschutz schließen ab.
  const unten = new Set(
    istGemischt(e.formular) ? teile.unten.filter(nieUebersprungen) : teile.unten,
  );
  const { kopf, vorher, schluss } = aufteilen(
    folge(e.formular).filter((f) => ich.has(f) || (!personFelder.includes(f) && gezeigt(f))),
    unten,
  );
  const personenFehlt = <p className={s.warnline}>Bitte mindestens eine Person eintragen.</p>;
  /** Was vor der ersten Frage zur eigenen Person steht: ob es noch einen Platz gibt. */
  const ichHinweise = fuellt && schritt.mitPersonen && (
    <>
      {alleWarten && platzBanner}
      {platzHinweise(0)}
    </>
  );
  const alleHier = [...kopf, ...vorher, ...schluss];
  const ersteIch = alleHier.find((f) => ich.has(f));
  const letzteIch = alleHier.filter((f) => ich.has(f)).at(-1);
  const ichFehlt = ichHinweise && fehler.includes('personen') && personenFehlt;
  const angabenTitel = (
    <>
      <h2>
        {mitHinweis(
          // A2-3b: Wer selbst teilnimmt, gibt oben seine Angaben – Kontakt und eigene Fragen in einem Block.
          fuellt
            ? 'Deine Angaben'
            : login
              ? 'Für die ganze Anmeldung'
              : // Nach Schritt 1 stehen hier die übrigen Fragen einmal je Anmeldung (Entwurf f2-schritte-v1).
                schritt.mit && !schritt.erste
                ? 'Für die ganze Anmeldung'
                : 'Kontakt der Eltern',
          baukasten?.hinweis?.('kontakt'),
        )}
      </h2>
      {baukasten?.hinweisText?.('kontakt')}
    </>
  );
  // Steht der Preis ganz oben (G2), beginnt „Deine Angaben“ mit dem ersten Stück danach, das nach der Person fragt.
  const istAngabe = (f: Feld) => ich.has(f) || f.id === 'name' || f.id === 'mail';
  const ersteAngabe =
    fuellt && kastenVon(e.wer) === null && !kopf.length ? alleHier.find(istAngabe) : undefined;
  /** Fragen am Stück, jede an ihrer Stelle – der Rahmen (`section`) kommt vom Aufrufer. */
  const stueck = (felder: Feld[]) => (
    <>
      {ersteAngabe && felder.includes(ersteAngabe) && (
        <>
          {angabenTitel}
          {!ersteIch && ichHinweise}
        </>
      )}
      {felder.map((f) => (
        <Fragment key={f.id}>
          {f === ersteIch && ichHinweise}
          {ich.has(f) ? personFeld(antworten.personen[0] ?? {}, 0, f) : anmeldungFeld(f)}
          {f === letzteIch && ichFehlt}
        </Fragment>
      ))}
    </>
  );
  /** In Abschnitten: der Preis als eigener, die übrigen Fragen am Stück zusammen. */
  const abschnitte = (liste: Feld[]) => {
    const preis = liste.findIndex((f) => f.typ === 'price');
    const teil = (felder: Feld[]) =>
      felder.length > 0 && <section className={s.sec}>{stueck(felder)}</section>;
    return preis < 0 ? (
      teil(liste)
    ) : (
      <>
        {teil(liste.slice(0, preis))}
        {anmeldungFeld(liste[preis])}
        {teil(liste.slice(preis + 1))}
      </>
    );
  };
  /** Eine Person mit eigenem Kopf: jedes Kind, bei „Weitere Personen“ Person 2 … N (Person 1 steht oben, ohne Kopf). */
  const personKarte = (p: Antworten['personen'][number], i: number, vorschau = false) => (
    <div key={i} className={s.person}>
      <div className={s['person-top']}>
        <strong>
          {mitNamen && namen[i] !== `${wer} ${i + 1}` ? (
            <>
              {namen[i]}{' '}
              <small className={s.personNr}>
                {wer} {i + 1}
              </small>
            </>
          ) : (
            <>
              {wer} {i + 1}
            </>
          )}
          {baukasten && mehrerePersonen(e.wer) && (
            <small className={s.wiederholt}>
              wiederholt sich für {kinder ? 'jedes Kind' : 'jede Person'}
            </small>
          )}
          {nichtAlle && plan?.[i] === 'platz' && (
            <small className={s.platzJa}>bekommt einen Platz</small>
          )}
          {plan?.[i] === 'warteliste' && <small className={s.platzWarte}>Warteliste</small>}
          {plan?.[i] === 'kein' && <small className={s.platzNein}>kein Platz</small>}
        </strong>
        {!baukasten && !login && schritt.personenAnlegen && antworten.personen.length > 1 && (
          <button
            type="button"
            className={s.xbtn}
            onClick={() =>
              setAntworten((a) => ({
                ...a,
                personen: a.personen.filter((_, j) => j !== i),
              }))
            }
          >
            Entfernen
          </button>
        )}
      </div>
      {platzHinweise(i)}
      {/* Ein Schritt (Seitenumbruch) gehört nicht in die Vorschau – er steht schon oben bei den echten Feldern. */}
      {felderVon(i)
        .filter((f) => !(vorschau && f.typ === 'schritt'))
        .map((f) => personFeld(p, i, f, vorschau))}
    </div>
  );
  const dazuKnopf = login ? (
    <p className={s.hintline}>
      Jemand fehlt? Über den{' '}
      {login.weitereLink ? (
        <a href={login.weitereLink} target="_blank" rel="noopener noreferrer">
          Anmelde-Link
        </a>
      ) : (
        'Anmelde-Link'
      )}{' '}
      lassen sich weitere Personen anmelden.
    </p>
  ) : (
    mehrerePersonen(e.wer) && (
      <>
        {naechster === 'kein' && (
          <p className={`${s.platzHinweis} ${s.platzHinweisRot}`} role="status">
            <b>Kein Platz mehr frei</b> – {kinder ? 'ein weiteres Kind' : 'eine weitere Person'}{' '}
            kann nicht angemeldet werden (es gibt keine Warteliste).
          </p>
        )}
        <button
          type="button"
          className={s.addbtn}
          disabled={naechster === 'kein' || fragtNach}
          onClick={() => void hinzufuegen()}
        >
          + {kinder ? 'Weiteres Kind' : 'Weitere Person'}
        </button>
      </>
    )
  );

  /** Im Baukasten steckt der Kasten in einer eigenen Hülle (ziehbar, mit Bearbeitung); sonst steht er einfach da. */
  const inKasten = (art: 'weitere' | 'kinder', inhalt: ReactNode) =>
    baukasten?.kasten ? (
      <Fragment key={`kasten-${art}`}>{baukasten.kasten(art, inhalt)}</Fragment>
    ) : (
      inhalt
    );

  return (
    <FormularRahmen
      ansicht={ansicht}
      titel={baukasten?.titel ?? ansicht.name}
      kopfZusatz={baukasten?.bild}
      info={
        <div className={s.info}>
          <div className={s.facts}>
            {freiZeigen && (
              <span className={`${s.fact} ${s.hot}`}>
                <Symbol name="leute" />
                {frei === 0 ? (
                  <>
                    <b>ausgebucht</b>
                    {platz?.warteliste ? ' – Warteliste' : ''}
                  </>
                ) : (
                  <>
                    noch <b>{frei === 1 ? '1 Platz' : `${frei} Plätze`}</b> frei
                  </>
                )}
              </span>
            )}
            {ansicht.anmeldeschluss && (
              <span className={s.fact}>
                <Symbol name="uhr" />
                Anmeldeschluss <b>{datumText(ansicht.anmeldeschluss)}</b>
              </span>
            )}
            <span className={s.fact}>
              <Symbol name="preis" />
              <b>{preisKurz(e.preis)}</b>
            </span>
          </div>
          {baukasten?.einleitung ?? (g.text && <p className={s.intro}>{g.text}</p>)}
        </div>
      }
    >
      {fertig ? (
        <Ergebnis
          fertig={fertig}
          echt={echt}
          hinweis={vorschau ? 'Vorschau' : probe ? 'Probelauf' : null}
          sendet={sendet}
          fehler={nochmalFehler}
          onNochmal={(offen) => void nochmal(offen)}
          onZurueck={() => setFertig(null)}
        />
      ) : (
        <form
          ref={formular}
          className={s.formstack}
          noValidate
          onSubmit={(ev) => {
            ev.preventDefault();
            void absenden();
          }}
        >
          {schritt.mit && (
            <SchrittFortschritt
              alle={schritt.alle}
              gezeigt={schritt.gezeigt}
              nr={schritt.nr}
              name={schritt.name}
            />
          )}
          {baukasten?.schrittEins}
          {kopf.length > 0 && (
            <section className={s.sec}>
              {angabenTitel}
              {stueck(kopf)}
              {!ersteIch && ichHinweise}
              {!ersteIch && ichFehlt}
            </section>
          )}
          {schritt.mitPersonen &&
            !fuellt &&
            inKasten(
              'kinder',
              <section className={s.sec}>
                <h2>
                  {mitHinweis(
                    login ? 'Angaben je Person' : 'Welche Kinder meldest du an?',
                    baukasten?.hinweis?.('teil'),
                  )}
                </h2>
                {baukasten?.hinweisText?.('teil')}
                {alleWarten && platzBanner}
                {personen.map((p, i) => personKarte(p, i))}
                {schritt.personenAnlegen && dazuKnopf}
                {fehler.includes('personen') && personenFehlt}
              </section>,
            )}
          {schritt.mitPersonen &&
            mehrerePersonen(e.wer) &&
            fuellt &&
            (baukasten || schritt.personenAnlegen || personen.length > 1) &&
            inKasten(
              'weitere',
              <section className={s.sec}>
                <h2>{mitHinweis('Weitere Personen', baukasten?.hinweis?.('teil'))}</h2>
                {baukasten?.hinweisText?.('teil')}
                {baukasten
                  ? // Im Baukasten nur eine Vorschau von Person 2 – ohne Hüllen (die echten Felder stehen oben bei
                    // „Deine Angaben“, jede Kennung nur einmal).
                    personKarte(antworten.personen[1] ?? antworten.personen[0] ?? {}, 1, true)
                  : personen.slice(1).map((p, j) => personKarte(p, j + 1))}
                {(baukasten || schritt.personenAnlegen) && dazuKnopf}
              </section>,
            )}
          {abschnitte(vorher)}
          {!schritt.letzte && abschnitte(schluss)}
          {!schritt.letzte && (
            // F2b: Seiten vor der letzten enden mit „Weiter“ – „Verbindlich anmelden“ steht nur auf der letzten.
            <section className={s.sec}>
              {fehler.length > 0 && (
                <p className={s.warnline} role="alert">
                  Bitte die markierten Angaben ergänzen.
                </p>
              )}
              <div className={s.schrittKnoepfe}>
                {zurueckKnopf}
                <button type="button" className={s.go} onClick={weiter}>
                  Weiter
                </button>
              </div>
            </section>
          )}
          {schritt.letzte && (
            <section className={s.sec}>
              {stueck(schluss)}
              {kostet && (
                <div className={s.sumbox} aria-label="Preis">
                  {zeilen.map((p, i) => (
                    <div key={i} className={s.sl}>
                      <span>
                        {p.text} <small>{p.hinweis}</small>
                      </span>
                      <span>
                        {p.betragCent! < 0
                          ? `−${euroText(-p.betragCent!)}`
                          : euroText(p.betragCent!)}
                      </span>
                    </div>
                  ))}
                  {betrag.warten.map((name) => (
                    <div key={name} className={s.sl}>
                      <span>{wartelistenZeile(name)}</span>
                      <span />
                    </div>
                  ))}
                </div>
              )}
              <div className={s.sum}>
                <div>
                  {antworten.personen.length === 1
                    ? '1 Person'
                    : `${antworten.personen.length} Personen`}
                  <small>
                    {kostet
                      ? 'Die Bankverbindung kommt mit der Bestätigung per E-Mail.'
                      : 'Die Teilnahme ist kostenlos.'}
                  </small>
                </div>
                <div className={s.big}>{kostet ? euroText(betrag.gesamtCent) : 'kostenlos'}</div>
              </div>
              {preis.ausgebucht && (
                <p className={s.warnline}>
                  {e.preis.grundpreis.optionen.every((o) => optionRest(o) === 0)
                    ? 'Alle Möglichkeiten sind ausgebucht – eine Anmeldung ist gerade nicht möglich.'
                    : 'Diese Auswahl ist ausgebucht – bitte eine andere wählen.'}
                </p>
              )}
              {einladungMoeglich && (
                <div className={s.pf}>
                  <label className={s.check}>
                    <input
                      type="checkbox"
                      checked={einladen}
                      onChange={(ev) => setEinladen(ev.target.checked)}
                    />
                    <span>{EINLADUNG_HAKEN}</span>
                  </label>
                </div>
              )}
              {fehler.length > 0 && (
                <p className={s.warnline} role="alert">
                  Bitte die markierten Angaben ergänzen.
                </p>
              )}
              {sendeFehler && (
                <p className={s.warnline} role="alert">
                  {sendeFehler}
                </p>
              )}
              {echt && (
                // Honigtopf (A6-3): für Menschen unsichtbar und nicht erreichbar, Bots füllen ihn aus.
                <div className={s.honigtopf} aria-hidden="true">
                  <label>
                    Bitte leer lassen
                    <input
                      ref={honigtopf}
                      name={HONIGTOPF_NAME}
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      defaultValue=""
                    />
                  </label>
                </div>
              )}
              {/* Ohne Schritte steht „Anmelden“ wie bisher allein; mit Schritten neben „Zurück“. */}
              {schritt.mit ? (
                <div className={s.schrittKnoepfe}>
                  {zurueckKnopf}
                  <button type="submit" className={s.go} disabled={sendet} aria-busy={sendet}>
                    {sendet
                      ? 'Wird gesendet …'
                      : alleWarten
                        ? 'Auf die Warteliste'
                        : 'Verbindlich anmelden'}
                  </button>
                </div>
              ) : (
                <button type="submit" className={s.go} disabled={sendet} aria-busy={sendet}>
                  {sendet
                    ? 'Wird gesendet …'
                    : alleWarten
                      ? 'Auf die Warteliste'
                      : 'Verbindlich anmelden'}
                </button>
              )}
              {vorschau && !baukasten && (
                <p className={s.hintline}>
                  Vorschau mit Musterdaten – abgeschickt wird hier nichts.
                </p>
              )}
              {probe && <p className={s.hintline}>Probelauf – abgeschickt wird hier nichts.</p>}
            </section>
          )}
        </form>
      )}
      <FormularFuss ansicht={ansicht} />
    </FormularRahmen>
  );
}
