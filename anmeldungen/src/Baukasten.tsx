import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useLaden } from '@ui/ct/useLaden';
import { Icon } from '@ui/icons/icons';
import { Segment } from '@ui/bedienung/Segment';
import { TextKnopf } from '@ui/bedienung/TextKnopf';
import { ZeilenKnopf } from '@ui/bedienung/ZeilenKnopf';
import { ReiterLeiste } from '@ui/bedienung/ReiterLeiste';
import { Sheet } from '@ui/fenster/Sheet';
import { AnmeldeFormular, type BaukastenHaken } from '@ui/anmeldeformular/AnmeldeFormular';
import { musterAntworten } from '@ui/anmeldeformular/daten';
import {
  ERSTER_SCHRITT,
  FELDER_MAX,
  platzBelegt,
  type Feld,
  type Formular,
  type Gestaltung,
  type OeffentlicheEinstellungen,
} from '@shared/anmeldung/formular';
import {
  BEREICH_FEST,
  EMPFOHLEN,
  bereichVon,
  beantworteteIds,
  darf as darfDorthin,
  einordnen,
  hakenSperre,
  kastenAnwenden,
  kastenSperre,
  naechsteId,
  neueFeldKennung,
  standardStelle,
  type Bereich,
  type Lage,
  type Ziel,
} from '@shared/anmeldung/baukasten';
import {
  bedingungenNachziehen,
  feldName,
  regelGruppen,
  regelSetzen,
  verschiebenSperre,
  type AntwortBedingung,
  type Bedingung,
  type RegelGruppe,
  type RegelZiel,
  weggefallenText,
} from '@shared/anmeldung/bedingungen';
import { mitSchritten, schrittImBaukasten } from '@shared/anmeldung/formularSchritte';
import { freiName } from '@shared/anmeldung/freieAntwort';
import { kastenStelle, kastenVon, reihe, type Kasten } from '@shared/anmeldung/teilnehmende';
import {
  antwortenZaehlen,
  feldEinordnen,
  feldEntfernen,
  feldSpeichern,
  kastenSpeichern,
  regelSpeichern,
} from './formularFelder';
import { BedingungChips } from './Bedingungen';
import { RegelFenster, RegelListe } from './RegelListe';
import { blickMerken, blickVon, type Blick } from './baukastenBlick';
import {
  aendereEinstellungen,
  bildEntfernen,
  bildHochladen,
  gemeindeLogo,
  umbenennen,
} from './einrichten';
import { FeldBearbeiten } from './FeldBearbeiten';
import { BausteineTafel } from './BaukastenLeiste';
import { empfohlenBaustein, type NeuerBaustein } from './bausteinGruppen';
import { geburtsdatumHinweis, type GeburtsHinweis } from './geburtsdatumHinweis';
import { DesignTafel } from './DesignTafel';
import { useFarbFavoriten } from './farbFavoriten';
import { HERVOR_MS, darfEntfernen, ersetzeFeld, istFest, mitAntworten } from './baukastenEntwurf';
import { BausteinSymbol } from './bausteinIcons';
import { useSchlange } from './useSchlange';
import { hinweisZu } from './hinweise';
import { KASTEN_TEXT } from './anzeige';
import { wozuGeburtsdatum } from '@shared/anmeldung/preis';
import { FeldWerkzeug } from './FeldWerkzeug';
import { KASTEN_ID, useZiehen } from './useZiehen';
import { useDesignEntwurf, useFeldEntwurf } from './useEntwurf';
import k from './Baukasten.module.scss';
import { ctBasis } from '@ui/ct/basis';

/**
 * **Der Formular-Baukasten** (A5, umgebaut nach Alwins Wunsch vom 13.10.2026: „Ich will das richtige Formular
 * da sehen … ein bisschen näher an Jotform“). In der Mitte steht das echte Formular (`AnmeldeFormular`, dieselbe
 * Darstellung wie für Gäste); rechts die Leiste mit Bausteinen (wie Campflow) und Design (wie Jotform). Bausteine
 * werden ins Formular gezogen oder angetippt, Felder direkt im Formular bearbeitet (wie Google Forms).
 *
 * **Gespeichert wird von selbst** – nach dem Ziehen, beim Verlassen eines Felds und nach einer Pause beim Tippen,
 * eins nach dem anderen (`useSchlange`). Bis ChurchTools geantwortet hat, zeigt der Baukasten den Zwischenstand
 * (`lokal…`); danach gilt wieder, was gespeichert ist.
 */

const sichtbar = (f: Feld) => f.zustand !== 'aus';

/** Ein Textfeld so hoch wie sein Inhalt (nicht jeder Browser kann `field-sizing: content`). */
function hoeheAnpassen(el: HTMLTextAreaElement | null) {
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight}px`;
}

/**
 * **Ziehen nur mit Maus** (Alwin, 14.10.2026: „am Handy passieren immer wieder ungewollte Sachen“) – mit dem
 * Finger stritten sich Ziehen und Scrollen. Am Handy: Feld antippen, unten ↑ ↓; neue Bausteine landen unter dem
 * gewählten Feld.
 */
function mitMaus(): boolean {
  return typeof matchMedia !== 'function' || !matchMedia('(pointer: coarse)').matches;
}

/** Setzt `inert`: Die Felder im Baukasten zeigen nur, wie es aussieht – Klicks gehen an die Hülle. */
const inert = (el: HTMLElement | null) => el?.setAttribute('inert', '');

/** **Ein Schritt im Baukasten** (F2c, Entwurf `f2-schritte-v1`): ein Balken „Schritt 2 · Name“ zwischen den Feldern. */
function SchrittBalken({ nr, name, leer }: { nr: number; name: string; leer: boolean }) {
  return (
    <div className={k.schrittBalken}>
      <span className={k.schrittNr}>Schritt {nr}</span>
      <span className={k.schrittName}>{name}</span>
      {leer && <span className={k.schrittLeer}>Noch keine Fragen in diesem Schritt</span>}
    </div>
  );
}

export function Baukasten({
  id,
  name,
  gemeinde,
  einstellungen: e,
  bildUrl,
  darf,
  anmeldungen,
  heute,
  onZurueck,
  onGespeichert,
}: {
  id: number;
  name: string;
  gemeinde: string | null;
  einstellungen: OeffentlicheEinstellungen;
  bildUrl: string | null;
  darf: boolean;
  /** Wie viele Anmeldungen es schon gibt (`null` = nicht bekannt) – dann lässt sich der Kasten nicht mehr tauschen. */
  anmeldungen: number | null;
  heute: string;
  /** „‹ Zurück“ in der Kopfzeile – zurück zur Veranstaltung (Vorbereiten). */
  onZurueck: () => void;
  /** Nach jedem Speichern: neu laden und – wenn `umkehrbar` – „Rückgängig“ anbieten. */
  onGespeichert: (text: string, umkehrbar: boolean) => void;
}) {
  const { stand, feldFehler, vergiss, tun, laeuft, auftraege } = useSchlange(onGespeichert);
  const [lokalF, setLokalFZustand] = useState<Formular | null>(null);
  const [lokalG, setLokalG] = useState<Gestaltung | null>(null);
  const [lokalWer, setLokalWer] = useState<OeffentlicheEinstellungen['wer'] | null>(null);
  /** Welches ⓘ gerade aufgeklappt ist (Feld-ID oder Bereich). */
  const [offenerHinweis, setOffenerHinweis] = useState<string | null>(null);
  const [ziehenAn] = useState(mitMaus);
  const [nameEntwurf, setNameEntwurf] = useState(name);
  /** Der Name von Schritt 1 (F2c) – steht in den Einstellungen, nicht an einem Baustein. */
  const [ersterEntwurf, setErsterEntwurf] = useState(e.ersterSchritt ?? ERSTER_SCHRITT);
  const [geraet, setGeraet] = useState<'computer' | 'handy'>('computer');
  const [vorschau, setVorschau] = useState(false);
  const [reiter, setReiter] = useState<'bausteine' | 'design'>('bausteine');
  const [blatt, setBlatt] = useState<'bausteine' | 'design' | null>(null);
  const [bildArbeitet, setBildArbeitet] = useState(false);
  /** Warum etwas nicht ging (Verschieben gesperrt, Teil voll) – steht oben, bis das Nächste gelingt (F1c). */
  const [sperre, setSperre] = useState<string | null>(null);
  /** Reiter über dem Formular: das Formular selbst oder alle Regeln (F1d, Alwin 12.11.2026: über dem Formular). */
  const [blick, setBlick] = useState<Blick>(() => blickVon(id));
  /** Offenes Regel-Fenster: `{ gruppe: null }` = neue Regel. */
  const [regelOffen, setRegelOffen] = useState<{ gruppe: RegelGruppe | null } | null>(null);
  /** Ist der Kasten „Weitere Personen“/„Kinder“ gewählt (seine Bearbeitung offen)? */
  const [kastenOffen, setKastenOffen] = useState(false);

  const formular = lokalF ?? e.formular;
  const gestaltung = lokalG ?? e.gestaltung;
  const wer = lokalWer ?? e.wer;

  // Refs für die Zeitgeber: Sie feuern später und brauchen den Stand von dann, nicht den beim Anlegen.
  const formularRef = useRef(formular);
  formularRef.current = formular;
  /**
   * Zwischenstand setzen – und gleich lesbar machen (F1c): Wird erst ein Feld gesichert und im selben Klick verschoben
   * oder entfernt, liest der zweite Schritt sonst den Stand vom letzten Zeichnen, ohne den ersten. Dann fehlte in der
   * Anzeige kurz die eben getippte Änderung, und die Sperre beim Verschieben nannte die alten Namen.
   */
  const setLokalF = useCallback((fo: Formular | null) => {
    if (fo) formularRef.current = fo;
    setLokalFZustand(fo);
  }, []);

  // ── Das gewählte Feld und sein Entwurf (`useFeldEntwurf`), das Design (`useDesignEntwurf`) ──
  const {
    aktiv,
    setAktiv,
    entwurf,
    entwurfRef,
    geaendert,
    hinweis,
    info,
    feldSichern,
    neuerEntwurf,
    waehlen,
    aendern,
    typAendern,
    verwerfen,
    bedingungenAuffrischen,
  } = useFeldEntwurf({ id, tun, auftraege, formularRef, setLokalF, ctFelder: e.ctFelder });
  const { designWartet, designSichern, gestalten } = useDesignEntwurf({ id, tun, setLokalG });
  const bildDatei = useRef<HTMLInputElement>(null);
  /** Ein neu eingefügtes Feld nach dem Zeichnen ins Bild holen (beim Antippen liegt es oft außer Sicht). */
  const insBild = useRef<string | null>(null);
  useEffect(() => {
    const feldId = insBild.current;
    if (!feldId) return;
    insBild.current = null;
    document
      .querySelector(`[data-feld="${feldId}"]`)
      ?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  });

  /**
   * „Schon im Formular“: zur Frage springen und sie kurz hervorheben (A1). `n` zählt hoch, damit ein zweiter Tipp
   * auf dieselbe Zeile neu beginnt.
   */
  const [hervor, setHervor] = useState<{ feldId: string; n: number } | null>(null);
  useEffect(() => {
    if (!hervor) return;
    document
      .querySelector(`[data-feld="${hervor.feldId}"]`)
      ?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
    const uhr = setTimeout(() => setHervor(null), HERVOR_MS);
    return () => clearTimeout(uhr);
  }, [hervor]);
  function springen(feldId: string) {
    setBlatt(null);
    setHervor((alt) => ({ feldId, n: (alt?.n ?? 0) + 1 }));
  }

  // Das Gemeindelogo aus ChurchTools einmal holen (`undefined` = lädt noch, `null` = keins hinterlegt).
  const logoStand = useLaden(() => gemeindeLogo(), []).stand;
  const ctLogo: string | null | undefined =
    logoStand.art === 'fertig' ? logoStand.daten : logoStand.art === 'fehler' ? null : undefined;

  // Lieblingsfarben des Teams (B3): einmal geholt, sobald das Design offen ist.
  const { favoriten, merken: farbeMerken } = useFarbFavoriten(
    reiter === 'design' || blatt === 'design',
  );

  /**
   * Welche Fragen schon Antworten haben (A2-2) – beim Öffnen und nach jedem Speichern (`e` ist dann neu) einmal geholt.
   * Sie behalten beim Ziehen ihren Bereich (`darf`). Lädt es nicht, gilt nichts als beantwortet: Ein vorübergehender
   * Fehler soll den Baukasten nicht sperren – das Speichern prüft die Aufbau-Regeln ohnehin selbst.
   */
  const beantwortetStand = useLaden(
    () =>
      antwortenZaehlen(id).then((zahlen) =>
        beantworteteIds(e.formular, e.ctFelder, (ctId) => zahlen.get(ctId)?.gesamt ?? 0),
      ),
    [id, e],
  ).stand;
  const beantwortet = beantwortetStand.art === 'fertig' ? beantwortetStand.daten : undefined;
  /** Die Lage für `darf`: der Stand von jetzt (nicht der vom letzten Zeichnen) und die beantworteten Fragen. */
  const lageJetzt = (): Lage => ({ wer, formular: formularRef.current, beantwortet });

  // Neuer gespeicherter Stand: den Zwischenstand verwerfen – aber nur, wenn nichts mehr läuft oder wartet.
  useEffect(() => {
    if (laeuft() || designWartet.current) return;
    setLokalF(null);
    setLokalG(null);
    setLokalWer(null);
  }, [e, laeuft, designWartet, setLokalF]);
  useEffect(() => {
    setNameEntwurf(name);
  }, [name]);
  useEffect(() => {
    setErsterEntwurf(e.ersterSchritt ?? ERSTER_SCHRITT);
  }, [e.ersterSchritt]);

  // Wird ein Feld gewählt, schließt sich die Bearbeitung des Kastens.
  useEffect(() => {
    if (aktiv) setKastenOffen(false);
  }, [aktiv]);

  // Beim Verlassen des Reiters nichts liegen lassen.
  useEffect(
    () => () => {
      feldSichern();
      designSichern();
    },
    [feldSichern, designSichern],
  );

  // Ist „Gemeindelogo“ gewählt und hat sich die Adresse in ChurchTools geändert (oder fehlt sie noch), gleich
  // übernehmen – sonst zeigte das öffentliche Formular ein altes oder keins. Nur, wer bearbeiten darf.
  const logoGeprueft = useRef(false);
  useEffect(() => {
    if (!darf || ctLogo === undefined || logoGeprueft.current) return;
    logoGeprueft.current = true;
    const g = lokalG ?? e.gestaltung;
    if (g.logo === 'ct' && ctLogo && g.logoUrl !== ctLogo) gestalten({ ...g, logoUrl: ctLogo });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- nur einmal, sobald das Logo bekannt ist
  }, [ctLogo, darf]);

  // ── Der Kasten „Weitere Personen“/„Kinder anmelden“ (A2-4, E85) ──
  const kasten = kastenVon(wer);
  /** Warum der Baustein gerade nicht hinzugefügt, entfernt oder getauscht werden kann; `null` = geht. */
  const kastenGrund = kastenSperre(anmeldungen !== null && anmeldungen > 0);

  /**
   * Den Kasten ändern – ein Schreiben, ein „Rückgängig“: `neu` (`null` = entfernen), und wenn angegeben vor welchem
   * Anmeldungsfeld er steht. `wer` wird nur über `mitKasten` gesetzt (in `kastenSpeichern`), nie direkt; Zwischenstand
   * und Schreiben rechnen mit derselben Funktion. Ändert sich der Baustein, gilt `kastenSperre` – beim Schreiben noch
   * einmal mit frisch gezählten Anmeldungen.
   */
  function kastenAendern(neu: Kasten, vorId?: string | null) {
    const aendertBaustein = neu !== kasten;
    if (aendertBaustein && kastenGrund) {
      setSperre(kastenGrund);
      return;
    }
    feldSichern();
    const fo = formularRef.current;
    if (vorId !== undefined) {
      const verbot = darfDorthin(lageJetzt(), 'kasten', { bereich: 'anmeldung', vorId });
      if (verbot) {
        setSperre(`Nicht hier: ${verbot}`);
        return;
      }
    }
    setSperre(null);
    setKastenOffen(false);
    const lokal = kastenAnwenden({ ...e, wer, formular: fo }, neu, vorId);
    setLokalWer(lokal.wer);
    setLokalF(lokal.formular);
    const name = KASTEN_TEXT[neu ?? kasten ?? 'weitere'][0];
    void tun(
      !aendertBaustein
        ? 'Verschoben.'
        : neu === null
          ? `„${name}“ entfernt.`
          : kasten === null
            ? `„${name}“ hinzugefügt.`
            : `Getauscht gegen „${name}“.`,
      () => kastenSpeichern(id, neu, vorId),
    );
  }
  /** Der Kasten ist weg → wieder eine Person. */
  const kastenEntfernen = () => kastenAendern(null);
  /** Den Kasten um ein Anmeldungsfeld nach oben oder unten (am Handy statt Ziehen). */
  function kastenHochRunter(um: -1 | 1) {
    const { oben, unten } = reihe(formularRef.current);
    const sichtbarOben = oben.filter(sichtbar);
    // Hoch: vor das letzte Feld darüber. Runter: hinter das erste Feld darunter, also vor das übernächste (oder ans Ende).
    const vorId =
      um === -1 ? (sichtbarOben.at(-1)?.id ?? null) : (unten.filter(sichtbar)[1]?.id ?? null);
    if (um === -1 && !sichtbarOben.length) return;
    if (um === 1 && !unten.filter(sichtbar).length) return;
    if (kasten) kastenAendern(kasten, vorId);
  }

  /**
   * **Der Haken „Für jede weitere Person fragen“** an einer Personenfrage (nur bei „Weitere Personen“). Gespeichert
   * wird über `feldSpeichern`, also mit der Pflicht in ChurchTools (`ctPflicht`: nur Pflicht, wenn die Frage bei jeder
   * Person gestellt wird) und nachgelesen. Angehakt = `nurErste` fehlt; gespeichert wird nie `false`. Gesperrt, solange
   * es Antworten gibt oder eine Bedingung daran hängt (`hakenSperre`).
   */
  function hakenUmschalten(feldId: string) {
    feldSichern();
    const fo = formularRef.current;
    const f = fo.person.find((x) => x.id === feldId);
    if (!f) return;
    // Gesperrt (`hakenSperre`) ist der Haken schon in der Bearbeitung des Kastens: ausgegraut, der Grund darunter.
    setSperre(null);
    const neu: Feld = { ...f };
    if (f.nurErste) delete neu.nurErste;
    else neu.nurErste = true;
    setLokalF(ersetzeFeld(fo, neu));
    void tun(
      `${feldName(f)} wird ${neu.nurErste ? 'nur der ersten Person' : 'für jede weitere Person'} gefragt.`,
      () => feldSpeichern(id, 'person', neu),
    );
  }

  // ── Das kleine ⓘ „Woher kommt das?“ (Entwurf v5, 14.10.2026) ──
  const hinweisUmschalten = (wo: string) => setOffenerHinweis((alt) => (alt === wo ? null : wo));
  /**
   * Wurde auf ein ⓘ in einem Feld getippt? Der Inhalt eines Felds ist `inert` – der Tipp landet bei der Hülle,
   * also wird das ⓘ an der Stelle gesucht.
   */
  function hinweisUnter(ev: React.MouseEvent<HTMLElement>): string | null {
    const direkt = (ev.target as HTMLElement).closest<HTMLElement>('[data-hinweis]');
    if (direkt) return direkt.dataset.hinweis ?? null;
    for (const el of ev.currentTarget.querySelectorAll<HTMLElement>('[data-hinweis]')) {
      const r = el.getBoundingClientRect();
      const x = ev.clientX;
      const y = ev.clientY;
      if (r.width && x >= r.left - 4 && x <= r.right + 4 && y >= r.top - 4 && y <= r.bottom + 4)
        return el.dataset.hinweis ?? null;
    }
    return null;
  }
  const hinweisKnopf = (wo: string) =>
    hinweisZu(wo, wer) ? (
      <button
        type="button"
        className={k.info}
        data-hinweis={wo}
        aria-label="Woher kommt das?"
        aria-expanded={offenerHinweis === wo}
        onClick={(ev) => {
          ev.stopPropagation();
          ev.preventDefault();
          hinweisUmschalten(wo);
        }}
      >
        <Icon name="info" size={16} />
      </button>
    ) : null;
  const hinweisKasten = (wo: string) => {
    const text = offenerHinweis === wo ? hinweisZu(wo, wer) : null;
    return text ? (
      <p className={k.hinweisKasten} role="note">
        {text}
      </p>
    ) : null;
  };

  /** Einen Baustein ins Formular setzen – vor `vorId` in `bereich`, sonst unter das gewählte Feld. */
  function einfuegen(b: NeuerBaustein, wohin?: { bereich: Bereich; vorId: string | null }) {
    feldSichern();
    const fo = formularRef.current;
    const da = aktiv ? bereichVon(fo, aktiv) : null;
    // Die Kennung erst jetzt vergeben: Zwei Bausteine kurz nacheinander dürfen sich nicht in die Quere kommen.
    const feld = b.feld.art === 'eigen' ? { ...b.feld, id: neueFeldKennung(fo) } : b.feld;
    // Ohne Ziel (Antippen): in den Bereich, in den das Feld gehört (`BEREICH_FEST`), sonst dorthin, wo das gewählte
    // Feld steht – gleich darunter, steht dort nichts Passendes, an die Standardstelle.
    const bereich = wohin?.bereich ?? BEREICH_FEST[feld.id] ?? da ?? b.bereich;
    const vorId = wohin
      ? wohin.vorId
      : aktiv && da === bereich
        ? naechsteId(fo, aktiv)
        : standardStelle(fo, bereich, feld.id);
    // Verboten ist hier nichts: Beim Ziehen sperrt `darf` schon die Lücke, beim Antippen kommt der Baustein in seinen
    // Bereich (`BEREICH_FEST`) – und `einordnen` lässt ein verbotenes Ziel ohnehin unverändert.
    const neu = einordnen(ersetzeFeld(fo, feld), feld.id, bereich, vorId, feld);
    // Die Grenze je Teil (`FELDER_MAX`) – ausgeblendete Felder zählen mit, sie stehen weiter in den Einstellungen.
    if (neu[bereich].length > FELDER_MAX) {
      setSperre(
        `Hier passen höchstens ${FELDER_MAX} Felder hinein (ausgeblendete zählen mit). Erst ein Feld entfernen.`,
      );
      return;
    }
    setSperre(null);
    setLokalF(neu);
    setAktiv(feld.id);
    neuerEntwurf(feld);
    insBild.current = feld.id;
    void tun(
      `„${b.name}“ hinzugefügt.`,
      () => feldSpeichern(id, bereich, feld, undefined, vorId),
      true,
      { feldId: feld.id, name: feld.frage || b.name },
    );
  }

  function verschieben(feldId: string, bereich: Bereich, vorId: string | null) {
    if (vorId === feldId) return;
    feldSichern();
    const fo = formularRef.current;
    const feld = [...fo.anmeldung, ...fo.person].find((x) => x.id === feldId);
    const verbot = feld ? darfDorthin(lageJetzt(), feld, { bereich, vorId }) : null;
    if (verbot) {
      setSperre(`Nicht hier: ${verbot}`);
      return;
    }
    const neu = einordnen(fo, feldId, bereich, vorId);
    if (JSON.stringify(neu) === JSON.stringify(fo)) return;
    // Stünde eine Quelle danach hinter ihrer Bedingung, bleibt alles, wie es ist (Alwin, 12.11.2026).
    const gesperrt = verschiebenSperre(fo, neu);
    setSperre(gesperrt);
    if (gesperrt) return;
    setLokalF(neu);
    void tun('Verschoben.', () => feldEinordnen(id, feldId, bereich, vorId));
  }

  function entfernen(f: Feld) {
    // Ein Fehler an dieser Frage gilt nicht mehr – „Nochmal“ brächte die entfernte Frage sonst zurück.
    vergiss(f.id);
    if (aktiv === f.id) verwerfen();
    else feldSichern();
    const fo = formularRef.current;
    // Schaut eine Bedingung auf das Feld, fällt sie mit weg (Alwin, 12.11.2026) – dieselbe Stelle wie beim Speichern.
    const { formular: neu, weggefallen } = bedingungenNachziehen(
      f.art === 'eigen'
        ? {
            anmeldung: fo.anmeldung.filter((x) => x.id !== f.id),
            person: fo.person.filter((x) => x.id !== f.id),
          }
        : ersetzeFeld(fo, { ...f, zustand: 'aus' }),
    );
    setSperre(null);
    setLokalF(neu);
    // Das ✕ steht an jeder Frage – auch während eine andere bearbeitet wird: Fiel deren Bedingung mit weg, übernimmt
    // der Entwurf das, sonst schriebe das nächste Speichern sie zurück.
    bedingungenAuffrischen(neu);
    const zusatz = weggefallenText(weggefallen);
    void tun(
      (ergebnis) => {
        const r = ergebnis as Awaited<ReturnType<typeof feldEntfernen>>;
        const text =
          r.art === 'geloescht'
            ? `${f.typ === 'schritt' ? feldName(f) : `„${f.frage || 'Trennlinie'}“`} entfernt.`
            : r.antworten === 0
              ? `„${f.frage}“ ausgeschaltet.`
              : `„${f.frage}“ ausgeblendet – ${r.antworten === 1 ? 'die Antwort bleibt' : `die ${r.antworten} Antworten bleiben`} in ChurchTools.`;
        return zusatz ? `${text} ${zusatz}` : text;
      },
      () => feldEntfernen(id, f.id),
    );
  }

  function kopieren(f: Feld) {
    feldSichern();
    const fo = formularRef.current;
    const quelle = entwurfRef.current?.feld.id === f.id ? entwurfRef.current.feld : f;
    const kopie: Feld = {
      ...quelle,
      id: neueFeldKennung(fo),
      art: 'eigen',
      frage: quelle.frage ? `${quelle.frage} (Kopie)` : '',
    };
    delete kopie.verborgen;
    // Die Stelle unter oder über dem Kasten erbt eine Kopie nicht – sie folgt dem Platz, an dem die Kopie eingefügt wird
    // (`einordnen`); sonst spränge der Kasten. „Nur für die erste Person“ gilt für die Kopie wie für das Original.
    delete kopie.unterKasten;
    einfuegen(
      { name: kopie.frage || 'Trennlinie', feld: kopie, bereich: bereichVon(fo, f.id) ?? 'person' },
      { bereich: bereichVon(fo, f.id) ?? 'person', vorId: naechsteId(fo, f.id) },
    );
  }

  /** Reiter wechseln – vorher das offene Feld speichern und abwählen, die Regel-Liste zeigt den gespeicherten Stand. */
  function blickWechseln(neu: Blick) {
    feldSichern();
    setAktiv(null);
    neuerEntwurf(null);
    setSperre(null);
    blickMerken(id, neu);
    setBlick(neu);
  }

  /** **Eine Regel speichern** (Reiter „Bedingungen“) – an allen Zielen zugleich, ein Schreiben, ein „Rückgängig“. */
  function regelSichern(
    alt: RegelZiel[],
    ziele: RegelZiel[],
    bed: Bedingung | AntwortBedingung | null,
  ) {
    setRegelOffen(null);
    setLokalF(regelSetzen(formularRef.current, alt, ziele, bed));
    void tun(bed ? 'Regel gespeichert.' : 'Regel entfernt.', () =>
      regelSpeichern(id, alt, ziele, bed),
    );
  }

  /**
   * Die sichtbaren Felder eines Bereichs – in der Reihenfolge, in der das Formular sie zeigt (`reihe`: bei der
   * Anmeldung erst die über, dann die unter dem Kasten).
   */
  const sichtbareListe = (bereich: Bereich) => {
    const r = reihe(formular);
    return (bereich === 'anmeldung' ? [...r.oben, ...r.unten] : r.person).filter(sichtbar);
  };
  /**
   * Nach welchem Feld die Lücke steht, wenn sie ans Ende gehört (`vorId: null`) – dann unter dem letzten Feld. Beim Ziehen
   * eines Felds heißt die Stelle des Kastens „ans Ende der oberen Fragen“: Die Lücke steht dann unter dem letzten Feld
   * davor, nicht über dem ersten darunter (`null`: Die Lücke steht vor ihrem Ziel).
   */
  const lueckeNach = (z: Ziel): string | null => {
    const alle = sichtbareListe(z.bereich);
    if (z.vorId === null) return alle.at(-1)?.id ?? null;
    if (ziehtKasten || z.bereich !== 'anmeldung' || z.vorId !== kastenStelle(formular)) return null;
    const i = alle.findIndex((x) => x.id === z.vorId);
    return i > 0 ? alle[i - 1].id : null;
  };
  /** Steht die Lücke vor diesem Feld? Nicht an der Stelle des Kastens: Dort steht sie unter dem Feld davor (`lueckeNach`). */
  const lueckeVor = (z: Ziel, feldId: string): boolean =>
    z.vorId === feldId && (ziehtKasten || lueckeNach(z) === null);

  function hochRunter(f: Feld, bereich: Bereich, um: -1 | 1) {
    const liste = sichtbareListe(bereich);
    const i = liste.findIndex((x) => x.id === f.id);
    if (um === -1 && i > 0) verschieben(f.id, bereich, liste[i - 1].id);
    // „Vor das übernächste Feld“ (`null` hieße wirklich ganz unten).
    if (um === 1 && i >= 0 && i < liste.length - 1)
      verschieben(f.id, bereich, liste[i + 2]?.id ?? null);
  }

  // ── Ziehen und Ablegen (`useZiehen`) ──
  const { ziehtFeld, ziel, grund, buehneRef, ueberBuehne, loslassen, ziehenBeginnen, ziehenEnde } =
    useZiehen({
      formularRef,
      einfuegen,
      verschieben,
      kastenAblegen: kastenAendern,
      pruefen: (was, z) => darfDorthin(lageJetzt(), was, z),
    });
  /** Wird gerade der Kasten gezogen (nicht ein Feld)? Dann gilt die Lücke „vor diesem Feld“, nicht „Ende der oberen Fragen“. */
  const ziehtKasten = ziehtFeld === KASTEN_ID;

  /** Die Lücke selbst – nur zu sehen; abgelegt wird über die Bühne (`ueberBuehne`, `onDrop`). */
  const luecke = () => (
    <div key="luecke" className={k.luecke}>
      Hier loslassen
    </div>
  );

  // ── Speichern von Name und Titelbild ──
  function nameSichern() {
    const neu = nameEntwurf.trim();
    if (!neu || neu === name) {
      setNameEntwurf(name);
      return;
    }
    void tun(`Umbenannt in „${neu}“.`, () => umbenennen(id, neu));
  }

  /**
   * **Schritt 1 umbenennen** (F2c, Klick-Runde 8: der feste Balken oben). Leer gilt nicht – der Name ist Pflicht, dann
   * steht wieder der vorige da. Der Standardname wird nicht gespeichert (`ersterSchritt` fehlt dann).
   */
  function ersterSichern() {
    const neu = ersterEntwurf.trim();
    const bisher = e.ersterSchritt ?? ERSTER_SCHRITT;
    if (!neu || neu === bisher) {
      setErsterEntwurf(bisher);
      return;
    }
    void tun(`Schritt 1 heißt jetzt „${neu}“.`, () =>
      aendereEinstellungen(id, (frisch) => {
        const x: OeffentlicheEinstellungen = { ...frisch, ersterSchritt: neu };
        if (neu === ERSTER_SCHRITT) delete x.ersterSchritt;
        return x;
      }),
    );
  }

  async function bild(tunBild: () => Promise<unknown>, text: string) {
    setBildArbeitet(true);
    // Ein Bild lässt sich nicht über „Rückgängig“ zurückholen – ChurchTools hebt das alte nicht auf.
    // Fehler zeigt die Schlange (oben, mit „Nochmal“).
    await tun(text, tunBild, false);
    setBildArbeitet(false);
  }
  const bildWaehlen = (d: File) => void bild(() => bildHochladen(id, d), 'Titelbild hochgeladen.');
  const bildWeg = () => void bild(() => bildEntfernen(id), 'Titelbild entfernt.');

  // Das bearbeitete Feld so zeigen, wie es gerade im Baukasten steht (für die Vorschau und die Bedingungen).
  const anzeigeFormular = entwurf
    ? ersetzeFeld(formular, {
        ...entwurf.feld,
        antworten: mitAntworten(entwurf.feld)
          ? entwurf.antworten.map((a) => a.text)
          : entwurf.feld.antworten,
      })
    : formular;

  // ── Die Hülle um jedes Feld ──
  function huelle(f: Feld, bereich: Bereich, inhalt: ReactNode): ReactNode {
    // Name, E-Mail, Datenschutz und der Preis: verschiebbar, aber nicht zu bearbeiten oder zu entfernen (A2-3a, A2-4).
    const fest = istFest(f);
    const istAktiv = aktiv === f.id && (fest || entwurf?.feld.id === f.id);
    const liste = sichtbareListe(bereich);
    const i = liste.findIndex((x) => x.id === f.id);
    const hierLuecke = !!ziel && ziel.bereich === bereich;
    const lueckeDavor = hierLuecke && lueckeVor(ziel, f.id);
    const lueckeDanach = hierLuecke && lueckeNach(ziel) === f.id;
    const entfernt = info && info.feldId === f.id ? info : null;
    // F2c: Ein Schritt steht im Baukasten als Balken mit Nummer da (im Formular blättert er die Seite um).
    const schritt = f.typ === 'schritt' ? schrittImBaukasten(anzeigeFormular, f) : null;
    const entferntGewaehlt =
      entfernt && entwurf
        ? entfernt.ct
            .filter(
              (o) =>
                !entwurf.antworten.some((a) => a.altId === o.id) &&
                // F3c: Die freie Antwort ist keine entfernte – solange sie im Entwurf bleibt (in ChurchTools heißt sie
                // wie beim letzten Speichern).
                !(entwurf.feld.frei && o.text === freiName(f)) &&
                (entfernt.jeAntwort.get(o.id) ?? 0) > 0,
            )
            .map((o) => o.text)
        : [];
    const werkzeug = (
      <FeldWerkzeug
        f={f}
        // Der Preis steht nie vor dem Kasten: direkt darunter geht es nicht weiter nach oben.
        hochGesperrt={i <= 0 || (f.typ === 'price' && reihe(formular).unten[0]?.id === f.id)}
        runterGesperrt={i < 0 || i >= liste.length - 1}
        onHoch={() => hochRunter(f, bereich, -1)}
        onRunter={() => hochRunter(f, bereich, 1)}
        onKopieren={() => kopieren(f)}
        onEntfernen={() => entfernen(f)}
      />
    );
    // Das ganze Feld lässt sich greifen (Alwin: „hakelig“; die 6 Punkte als Griff sind weg, 14.10.2026) – außer
    // beim Bearbeiten, sonst ließe sich im Text nichts markieren. Am Handy gar nicht (`ziehenAn`).
    const ziehbar = !istAktiv && ziehenAn;
    return [
      lueckeDavor && luecke(),
      <div
        key="feld"
        className={`${k.huelle} ${schritt ? k.schrittHuelle : ''} ${istAktiv ? k.aktiv : ''} ${fest ? k.fest : ''} ${ziehbar ? k.ziehbar : ''} ${ziehtFeld === f.id ? k.wirdGezogen : ''} ${f.bed ? k.bedingt : ''} ${hervor?.feldId === f.id ? k.hervor : ''}`}
        data-feld={f.id}
        data-bereich={bereich}
        draggable={ziehbar}
        onClick={(ev) => {
          ev.stopPropagation();
          const h = hinweisUnter(ev);
          if (h) return hinweisUmschalten(h);
          setSperre(null);
          waehlen(f.id);
        }}
        onDragStart={(ev) => {
          if (!ziehbar) return;
          ev.stopPropagation();
          ev.dataTransfer.effectAllowed = 'move';
          ev.dataTransfer.setData('text/plain', f.id);
          ev.dataTransfer.setDragImage(ev.currentTarget, 24, 24);
          // Ausgeblendet wird erst nach dem Start (`ziehenBeginnen`) – sonst bricht Chrome das Ziehen ab.
          ziehenBeginnen({ art: 'feld', id: f.id });
        }}
        onDragEnd={ziehenEnde}
      >
        {istAktiv && !fest && entwurf ? (
          <FeldBearbeiten
            schrittNr={schritt?.nr}
            entwurf={entwurf}
            formular={anzeigeFormular}
            onAendern={aendern}
            onSofortSichern={feldSichern}
            speicherFehler={feldFehler[f.id]}
            beantwortet={entfernt ? entfernt.beantwortet : null}
            entferntGewaehlt={entferntGewaehlt}
            wozuGeburtsdatum={wozuGeburtsdatum(e.preis)}
            werkzeug={werkzeug}
            onTyp={typAendern}
            bereich={bereich}
            // F4: Die Adresse lässt sich zwischen „einmal je Anmeldung“ und „je Person“ umsetzen (Entwurf f4-adresse-v1).
            onBereich={f.typ === 'adresse' ? (b) => verschieben(f.id, b, null) : undefined}
          />
        ) : (
          <>
            <div ref={inert} className={k.inhalt}>
              {schritt ? (
                <SchrittBalken nr={schritt.nr} name={f.frage} leer={schritt.leer} />
              ) : (
                inhalt
              )}
            </div>
            <BedingungChips formular={anzeigeFormular} feld={f} />
            {hinweisKasten(f.id)}
            {istAktiv && (
              <div className={k.festFuss}>
                <span>gehört immer dazu</span>
                <span className={k.werkzeugUnten}>{werkzeug}</span>
              </div>
            )}
          </>
        )}
        {/* ✕ beim Darüberfahren (am Handy: sobald die Frage gewählt ist) – dieselbe Regel und derselbe Weg wie der
            Papierkorb im Werkzeug: `darfEntfernen`, `entfernen` (mit „Rückgängig“ der App). */}
        {darfEntfernen(f) && (
          <button
            type="button"
            className={k.entfernen}
            aria-label={`Frage entfernen: ${f.typ === 'schritt' ? feldName(f) : f.frage || 'Trennlinie'}`}
            title="Entfernen"
            onClick={(ev) => {
              ev.stopPropagation();
              entfernen(f);
            }}
          >
            <Icon name="x" size={14} stroke={2.2} />
          </button>
        )}
      </div>,
      lueckeDanach && luecke(),
    ];
  }

  /**
   * **Der Kasten „Weitere Personen“/„Kinder“ als eigenes Element** (A2-4): ziehbar, wählbar (dann seine Bearbeitung mit
   * den Haken „Für jede weitere Person fragen“), ✕ beim Darüberfahren entfernt den Baustein. Bei „Weitere Personen“
   * steckt eine Vorschau ohne `data-feld` darin (`inert`) – die echten Felder stehen oben bei „Deine Angaben“, jede
   * Kennung nur einmal; bei „Kinder“ liegen die echten Felder mit ihren Hüllen im Kasten.
   */
  function kastenHuelle(art: 'weitere' | 'kinder', inhalt: ReactNode): ReactNode {
    const name = KASTEN_TEXT[art][0];
    const ziehbar = !kastenOffen && ziehenAn;
    const { oben, unten } = reihe(formular);
    const eigeneFragen = formular.person.filter(
      (f) => sichtbar(f) && f.id !== 'pname' && f.typ !== 'schritt',
    );
    const bearbeitung = (
      <div className={k.kastenBearbeiten} onClick={(ev) => ev.stopPropagation()}>
        <b>{art === 'weitere' ? 'Für jede weitere Person fragen' : 'Für jedes Kind fragen'}</b>
        <p className={k.kastenText}>
          {art === 'weitere'
            ? 'Die erste Person ist, wer das Formular ausfüllt. Für jede weitere kommen die angehakten Fragen noch einmal.'
            : 'Ein Elternteil meldet seine Kinder an und nimmt selbst nicht teil. Jedes Kind bekommt die Fragen in diesem Kasten.'}
        </p>
        {art === 'weitere' && (
          <ul className={k.kastenHaken}>
            {eigeneFragen.map((f) => {
              const sperre = hakenSperre(lageJetzt(), f);
              return (
                <li key={f.id}>
                  <label>
                    <input
                      type="checkbox"
                      checked={!f.nurErste}
                      disabled={!darf || !!sperre}
                      onChange={() => hakenUmschalten(f.id)}
                    />
                    <span>{feldName(f).replace(/[„“]/g, '')}</span>
                  </label>
                  {sperre && <small className={k.kastenGrund}>{sperre}</small>}
                </li>
              );
            })}
            <li>
              <label>
                <input type="checkbox" checked disabled />
                <span>Name</span>
              </label>
              <small className={k.kastenGrund}>Der Name wird immer gefragt.</small>
            </li>
          </ul>
        )}
        {art === 'weitere' && !eigeneFragen.length && (
          <p className={k.kastenText}>
            Ziehe oben im Formular erst Fragen wie Anrede oder Geburtsdatum hinein, dann kannst du
            sie hier anhaken.
          </p>
        )}
        <div className={k.kastenFuss}>
          <span className={k.werkzeugUnten}>
            <ZeilenKnopf
              label={`${name} nach oben`}
              disabled={!oben.some(sichtbar)}
              onClick={() => kastenHochRunter(-1)}
            >
              <Icon name="chev-down" size={16} style={{ transform: 'rotate(180deg)' }} />
            </ZeilenKnopf>
            <ZeilenKnopf
              label={`${name} nach unten`}
              disabled={!unten.some(sichtbar)}
              onClick={() => kastenHochRunter(1)}
            >
              <Icon name="chev-down" size={16} />
            </ZeilenKnopf>
          </span>
          <TextKnopf kompakt onClick={kastenEntfernen}>
            Entfernen
          </TextKnopf>
          <TextKnopf kompakt onClick={() => setKastenOffen(false)}>
            Fertig
          </TextKnopf>
        </div>
        {kastenGrund && <small className={k.kastenGrund}>{kastenGrund}</small>}
      </div>
    );
    return (
      <div
        key="kasten"
        className={`${k.kastenHuelle} ${kastenOffen ? k.aktiv : ''} ${ziehbar ? k.ziehbar : ''} ${ziehtKasten ? k.wirdGezogen : ''}`}
        data-kasten={art}
        // Nur wo er keine eigenen Felder trägt, ist der Kasten selbst ein Platz beim Ziehen eines Felds.
        data-kasten-platz={art === 'weitere' ? '' : undefined}
        draggable={ziehbar}
        onClick={(ev) => {
          ev.stopPropagation();
          setSperre(null);
          if (!darf) return;
          waehlen(null);
          setKastenOffen(true);
        }}
        onDragStart={(ev) => {
          if (!ziehbar || ev.target !== ev.currentTarget) return;
          ev.stopPropagation();
          ev.dataTransfer.effectAllowed = 'move';
          ev.dataTransfer.setData('text/plain', name);
          ev.dataTransfer.setDragImage(ev.currentTarget, 24, 24);
          ziehenBeginnen({ art: 'kasten', kasten: art });
        }}
        onDragEnd={ziehenEnde}
      >
        {art === 'weitere' ? (
          <div ref={inert} className={k.inhalt}>
            {inhalt}
          </div>
        ) : (
          inhalt
        )}
        {kastenOffen && bearbeitung}
        {/* ✕ beim Darüberfahren (am Handy: sobald der Kasten gewählt ist) – derselbe Weg wie „Entfernen“. */}
        {darf && (
          <button
            type="button"
            className={k.entfernen}
            aria-label={`Baustein entfernen: ${name}`}
            title="Entfernen"
            onClick={(ev) => {
              ev.stopPropagation();
              kastenEntfernen();
            }}
          >
            <Icon name="x" size={14} stroke={2.2} />
          </button>
        )}
      </div>
    );
  }

  const ansicht = {
    basis: ctBasis(),
    name: nameEntwurf || name,
    gemeinde,
    einstellungen: { ...e, wer, formular: anzeigeFormular, gestaltung },
    bildUrl,
  };

  /**
   * **Geburtsdatum fehlt, wo es gebraucht wird** (A1, Fund 11): ein Hinweis mit Knopf statt des Schalters. Der Knopf
   * setzt den Baustein auf dem Weg, den auch das Antippen in der Leiste nimmt (`einfuegen`) – an seinem Platz, wenn
   * er schon im Formular steht, sonst unter dem gewählten Feld. Von selbst ändert sich nichts.
   */
  function geburtsdatumNachtragen() {
    const fo = formularRef.current;
    const x = EMPFOHLEN.find((y) => y.id === 'birth')!;
    const vorhanden = [...fo.anmeldung, ...fo.person].find((f) => f.id === 'birth');
    const bereich = bereichVon(fo, 'birth');
    const baustein = empfohlenBaustein(x, vorhanden);
    // Bei „Weitere Personen“ gehört der Haken „Für jede weitere Person fragen“ dazu – sonst rechnet der Preis nach
    // Alter nur für die erste Person. Hängt etwas an dieser Frage, sperrt `hakenSperre` (mit Grund).
    if (kastenVon(wer) === 'weitere' && vorhanden?.nurErste) {
      const verbot = hakenSperre(lageJetzt(), vorhanden);
      if (verbot) {
        setSperre(verbot);
        return;
      }
      baustein.feld = { ...baustein.feld };
      delete baustein.feld.nurErste;
    }
    einfuegen(baustein, bereich ? { bereich, vorId: naechsteId(fo, 'birth') } : undefined);
  }
  const geburtsHinweis = geburtsdatumHinweis(formular, wozuGeburtsdatum(e.preis), wer);
  const hinweisZeile = (h: GeburtsHinweis | null) =>
    h && (
      <p className={k.geburtHinweis} role="alert">
        {h.text}{' '}
        <TextKnopf kompakt onClick={geburtsdatumNachtragen}>
          {h.knopf === 'hinzufuegen'
            ? 'Geburtsdatum hinzufügen'
            : h.knopf === 'haken'
              ? 'Für weitere Personen fragen'
              : 'als Pflicht'}
        </TextKnopf>
      </p>
    );

  const haken: BaukastenHaken = {
    feld: huelle,
    // F2c: Sobald es einen Schritt gibt, steht oben der feste Balken „Schritt 1“ – Name änderbar, sonst nichts.
    schrittEins: mitSchritten(anzeigeFormular) ? (
      <div className={`${k.schrittBalken} ${k.schrittFest}`}>
        <span className={k.schrittNr}>Schritt 1</span>
        <input
          className={k.schrittNameEingabe}
          value={ersterEntwurf}
          maxLength={60}
          aria-label="Name von Schritt 1"
          onChange={(ev) => setErsterEntwurf(ev.target.value)}
          onBlur={ersterSichern}
          onKeyDown={(ev) => {
            if (ev.key !== 'Enter') return;
            ev.preventDefault();
            ev.currentTarget.blur();
          }}
        />
        <span className={k.schrittFestText}>steht immer oben</span>
      </div>
    ) : undefined,
    kasten: kastenHuelle,
    hinweis: hinweisKnopf,
    hinweisText: (wo) => (
      <>
        {hinweisKasten(wo)}
        {wo === 'teil' && hinweisZeile(geburtsHinweis.kinder)}
      </>
    ),
    // Ein mehrzeiliges Feld, damit lange Namen umbrechen wie im Formular (am Handy wurde „TEST A5 Bauka…“
    // abgeschnitten); Enter speichert statt einer neuen Zeile.
    titel: (
      <textarea
        ref={hoeheAnpassen}
        className={k.titel}
        value={nameEntwurf}
        maxLength={100}
        rows={1}
        aria-label="Name der Veranstaltung"
        onChange={(ev) => {
          setNameEntwurf(ev.target.value.replace(/\n/g, ' '));
          hoeheAnpassen(ev.target);
        }}
        onBlur={nameSichern}
        onKeyDown={(ev) => {
          if (ev.key !== 'Enter') return;
          ev.preventDefault();
          ev.currentTarget.blur();
        }}
      />
    ),
    // Begrüßungstext als leiser Textknopf, solange er leer ist; darunter der Hinweis zum Preis (Geburtsdatum, A1).
    einleitung: (
      <>
        <textarea
          className={k.einleitung}
          value={gestaltung.text}
          maxLength={1200}
          rows={Math.max(1, gestaltung.text.split('\n').length)}
          placeholder="+ Begrüßungstext"
          aria-label="Begrüßungstext"
          onChange={(ev) => gestalten({ ...gestaltung, text: ev.target.value })}
          onBlur={designSichern}
        />
        {hinweisZeile(geburtsHinweis.preis)}
      </>
    ),
    // Das Titelbild gibt es nur hier, direkt im Bild (Alwin: „Titelbild ändern gibt es zweimal“).
    bild: (
      <div className={k.bildKnoepfe}>
        <button
          type="button"
          className={k.bildKnopf}
          disabled={bildArbeitet}
          onClick={() => bildDatei.current?.click()}
        >
          <BausteinSymbol name="bild" size={16} />
          {bildArbeitet
            ? 'Wird hochgeladen …'
            : bildUrl
              ? 'Titelbild ändern'
              : 'Titelbild hochladen'}
        </button>
        {bildUrl && !bildArbeitet && (
          <button
            type="button"
            className={k.bildKnopf}
            aria-label="Titelbild entfernen"
            title="Titelbild entfernen – dann gilt das Bild der Vorlage"
            onClick={bildWeg}
          >
            <Icon name="trash" size={16} />
          </button>
        )}
      </div>
    ),
  };

  const ausgeblendet = [...formular.anmeldung, ...formular.person].filter(
    (f) => f.art === 'eigen' && f.zustand === 'aus',
  );

  const tafelBausteine = (
    <BausteineTafel
      formular={formular}
      wer={wer}
      kastenGrund={kastenGrund}
      onKasten={(x) => {
        setBlatt(null);
        kastenAendern(x);
      }}
      onKastenZiehen={(x) => ziehenBeginnen({ art: 'kasten', kasten: x })}
      ziehbar={ziehenAn}
      onSpringen={springen}
      onNeu={(b) => {
        setBlatt(null);
        einfuegen(b);
      }}
      onZiehen={(b) => ziehenBeginnen({ art: 'neu', b })}
      ausgeblendet={ausgeblendet}
      onWiederZeigen={(f) => {
        const b = bereichVon(formular, f.id) ?? 'person';
        einfuegen({ name: f.frage, feld: { ...f, zustand: 'freiwillig' }, bereich: b });
      }}
      platz={platzBelegt({ ...e, ansichten: undefined, formular, gestaltung })}
    />
  );
  const tafelDesign = (
    <DesignTafel
      gestaltung={gestaltung}
      onGestaltung={gestalten}
      ctLogo={ctLogo}
      veranstaltungId={id}
      favoriten={favoriten}
      onMerken={farbeMerken}
    />
  );

  const wartet = stand.art === 'arbeitet' || !!designWartet.current || geaendert.current;
  const status =
    stand.art === 'fehler' ? (
      <span className={k.statusFehler} role="alert">
        {stand.text}{' '}
        <button type="button" onClick={stand.nochmal}>
          Nochmal
        </button>
      </span>
    ) : hinweis || sperre || grund ? (
      <span className={k.statusFehler} role="alert">
        {hinweis ?? sperre ?? `Nicht hier: ${grund}`}
      </span>
    ) : (
      <span className={k.status} aria-live="polite">
        {wartet ? 'Wird gespeichert …' : 'Änderungen werden von selbst gespeichert'}
      </span>
    );

  const zeigeVorschau = vorschau || !darf;

  return (
    <div className={k.baukasten} onDragEnd={ziehenEnde}>
      {/* EINE Zeile (A1, E85): zurück · Name · Formular/Bedingungen · Computer/Handy · Vorschau, rechts der Speicherhinweis.
          Am Handy bricht sie um, scrollt aber nie waagrecht. */}
      <div className={`${k.kopfzeile} ${stand.art === 'fehler' ? k.kopfleisteKlebt : ''}`}>
        <TextKnopf onClick={onZurueck}>
          <Icon name="chev-left" size={16} />
          Zurück
        </TextKnopf>
        <span className={k.kopfName} title={name}>
          {name}
        </span>
        {!zeigeVorschau && (
          <ReiterLeiste
            oben
            flach
            name="Formular oder Bedingungen"
            aktiv={blick}
            onWechsel={blickWechseln}
            reiter={[
              { id: 'formular', label: 'Formular', icon: 'dokument' },
              {
                id: 'bedingungen',
                label: 'Bedingungen',
                icon: 'liste',
                zahl: regelGruppen(formular).length,
              },
            ]}
          />
        )}
        {(zeigeVorschau || blick === 'formular') && (
          <Segment
            ariaLabel="Größe der Ansicht"
            value={geraet}
            onChange={setGeraet}
            options={[
              { value: 'computer', label: 'Computer' },
              { value: 'handy', label: 'Handy' },
            ]}
          />
        )}
        {darf && (
          <button
            type="button"
            className={k.schalterZeile}
            aria-pressed={vorschau}
            onClick={() => {
              feldSichern();
              setAktiv(null);
              neuerEntwurf(null);
              setVorschau(!vorschau);
            }}
          >
            Vorschau
            <span className={`${k.miniSchalter} ${vorschau ? k.an : ''}`} aria-hidden="true" />
          </button>
        )}
        <span className={k.kopfStatus}>
          {darf ? (
            status
          ) : (
            <span className={k.status}>Nur die Leitung kann das Formular ändern.</span>
          )}
        </span>
      </div>

      {!zeigeVorschau && blick === 'bedingungen' ? (
        <RegelListe
          formular={formular}
          darf={darf}
          onBearbeiten={(gruppe) => setRegelOffen({ gruppe })}
        />
      ) : (
        <div className={`${k.flaeche} ${zeigeVorschau ? k.ohneLeiste : ''}`}>
          <div
            ref={buehneRef}
            className={`${k.buehne} ${geraet === 'handy' ? k.handy : ''}`}
            onClick={() => {
              if (zeigeVorschau) return;
              waehlen(null);
              setKastenOffen(false);
            }}
            // Schon beim Hineinziehen „hier darf abgelegt werden“ melden – sonst legt der Browser nicht ab, wenn
            // zwischen Hineinziehen und Loslassen kein `dragover` kam (gefunden beim Durchklicken 13.10.2026).
            onDragEnter={ueberBuehne}
            onDragOver={ueberBuehne}
            onDrop={loslassen}
          >
            {zeigeVorschau ? (
              <AnmeldeFormular
                key={`vorschau-${gestaltung.vorlage}`}
                ansicht={ansicht}
                heute={heute}
                vorschau
                start={musterAntworten(e, heute)}
              />
            ) : (
              <AnmeldeFormular
                ansicht={ansicht}
                heute={heute}
                vorschau
                start={musterAntworten(e, heute)}
                baukasten={haken}
              />
            )}
          </div>

          {!zeigeVorschau && (
            <aside className={k.leiste} aria-label="Bausteine und Design">
              <Segment
                ariaLabel="Leiste"
                value={reiter}
                onChange={setReiter}
                options={[
                  { value: 'bausteine', label: 'Bausteine' },
                  { value: 'design', label: 'Design' },
                ]}
              />
              {reiter === 'bausteine' ? tafelBausteine : tafelDesign}
            </aside>
          )}
        </div>
      )}

      {!zeigeVorschau && blick === 'formular' && (
        <div className={k.mobil}>
          <button type="button" onClick={() => setBlatt('bausteine')}>
            <Icon name="plus" size={18} /> Baustein
          </button>
          <button type="button" onClick={() => setBlatt('design')}>
            Design
          </button>
        </div>
      )}
      {regelOffen && (
        <RegelFenster
          formular={formular}
          gruppe={regelOffen.gruppe}
          onSpeichern={regelSichern}
          onClose={() => setRegelOffen(null)}
        />
      )}
      {blatt && (
        <Sheet
          title={blatt === 'bausteine' ? 'Baustein hinzufügen' : 'Design'}
          onClose={() => setBlatt(null)}
          knoepfe={null}
          // B1: Die Reiter des Designers sind verschieden hoch – im mittig stehenden Fenster sprang die Reiterleiste beim
          // Wechsel um bis zu 90 px (gemessen 11.12.2026). Bildschirmfüllend steht sie immer oben.
          handyVoll={blatt === 'design'}
        >
          {blatt === 'bausteine' ? tafelBausteine : tafelDesign}
        </Sheet>
      )}

      <input
        ref={bildDatei}
        type="file"
        accept="image/*"
        hidden
        aria-label="Titelbild hochladen"
        onChange={(ev) => {
          const d = ev.target.files?.[0];
          ev.target.value = '';
          if (d) bildWaehlen(d);
        }}
      />
    </div>
  );
}
