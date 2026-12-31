import { useState, type ReactNode } from 'react';
import { AnsichtWahl } from '@ui/bedienung/AnsichtWahl';
import { FilterKnopf } from '@ui/bedienung/FilterKnopf';
import { KlickZeile } from '@ui/bedienung/KlickZeile';
import { TextKnopf } from '@ui/bedienung/TextKnopf';
import { Werkzeugzeile } from '@ui/bedienung/Werkzeugzeile';
import { HANDY_BREITE, useMedienAbfrage } from '@ui/bedienung/useMedienAbfrage';
import { Icon } from '@ui/icons/icons';
import { ctBasis } from '@ui/ct/basis';
import type { Hinweis, Veranstaltung } from '@shared/anmeldung/uebersicht';
import { aufmerksamkeitZaehlen, zaehlText } from '@shared/anmeldung/nachweisStand';
import { loeschStartText } from '@shared/anmeldung/nachweisLoeschen';
import type { Start } from './start';
import type { ReiterId } from './reiter';
import type { Uebersicht } from './veranstaltungen';
import type { Aenderung } from './Rueckgaengig';
import { nachrueckText, zuVielText } from '@shared/anmeldung/begrenzung';
import { Fuellstand } from './Fuellstand';
import { EinrichtenFenster } from './EinrichtenFenster';
import { EndgueltigLoeschenFenster } from './EndgueltigLoeschenFenster';
import { insArchiv } from './archiv';
import { STATUS } from './einrichten';
import { fehlerMeldung } from './zustand';
import type { NachweisEinstiegDaten } from './nachweisArten';
import {
  ARTEN,
  artEtikett,
  artHinweis,
  artTitel,
  artZahlText,
  buendeln,
  type ArtTon,
  nachweiseBrauchen,
  nachweiseZeilenText,
  nachweisArtenMitStand,
  nachweisZustaende,
  type ArtGruppe,
} from './aufmerksamkeitArten';
import type { NachweisFilter } from './NachweisSeite';
import { Etikett } from '@ui/bedienung/Etikett';
import {
  STAND_TEXT,
  anfragenText,
  anzahlText,
  datumText,
  kachel,
  monatTitel,
  schlussText,
} from './anzeige';
import styles from './Startseite.module.scss';
import f from './Formular.module.scss';

/**
 * **Die Startseite der Anmeldungen** (A2, #480; seit Paket A3 mit Reitern, Fund 8). **Start** zeigt nur, was jetzt dran ist:
 * „Braucht deine Aufmerksamkeit“ (seit A3b nach Art gebündelt, zugeklappt: `aufmerksamkeitArten.ts`) und „Als Nächstes“.
 * **Veranstaltungen** hat die Liste (Anstehend · Entwürfe · Vorbei, Filter „Gruppen“), „Deine Gruppen“ und den Hinweis
 * „Mails und Löschen einrichten“, **Nachweise** alles, was mit Nachweisen auf dich wartet, und die Karte der Nachweis-Arten.
 * Welcher Reiter offen ist, hält die App in der Adresse.
 */

type Ansicht = 'anstehend' | 'entwuerfe' | 'vorbei';

/** Wie viele Veranstaltungen „Als Nächstes“ auf Start zeigt. */
const NAECHSTE = 3;

interface Props {
  start: Start;
  uebersicht: Uebersicht;
  heute: string;
  zeitzone: string;
  /** Welcher Reiter offen ist (Paket A3). */
  reiter: ReiterId;
  /** In einen anderen Reiter wechseln („Alle Veranstaltungen ansehen“). */
  onReiter: (id: ReiterId) => void;
  /** Der grüne „Neue Veranstaltung“ (R3) – im Reiter „Veranstaltungen“ steht er auch dort, nicht nur auf Start; am Handy nie (dort schwebt das Plus). */
  neu?: ReactNode;
  /** Eine Veranstaltung zum Einrichten öffnen (A3). */
  onOeffnen: (id: number) => void;
  /** Zum Archiv der gelöschten Veranstaltungen (A4-Nachtrag); fehlt, wenn es die Gruppenart nicht gibt. */
  onArchiv?: () => void;
  /** Zur Seite „Nachweise“ (N1b), mit der Ansicht (N2a: „Braucht Aufmerksamkeit“); fehlt, wenn die Person sie nicht sehen darf. */
  onNachweise?: (filter: NachweisFilter) => void;
  /** Der Stand der Nachweise (N2a): ohne ihn (nicht lesbar) bleibt die Karte wie in N1b, ohne Zahlen. */
  nachweise?: NachweisEinstiegDaten;
  /** Gruppen-Admin: darf jede Veranstaltung freigeben (A5). */
  admin?: boolean;
  /** Nach einer Änderung von hier aus (A9-4: endgültig gelöscht, ins Archiv) – meldet sie und lädt neu. */
  onGeaendert?: (a: Aenderung) => void;
}

function gruppenUrl(id: number): string {
  return `${ctBasis()}/groups/${id}`;
}

function Kachel({ tag, grau }: { tag: string | null; grau?: boolean }) {
  if (!tag) {
    return (
      <span className={`${styles.kachel} ${styles.kachelGrau}`} aria-hidden="true">
        <Icon name="calendar" size={18} />
      </span>
    );
  }
  const k = kachel(tag);
  return (
    <span className={`${styles.kachel}${grau ? ' ' + styles.kachelGrau : ''}`} aria-hidden="true">
      <b>{k.tag}</b>
      <small>{k.monat}</small>
    </span>
  );
}

/**
 * Führt eine Zeile nach ChurchTools, steht das klein dabei (E24) – die Zeile selbst ist der Link
 * (`KlickZeile href`), kein eigener Knopf daneben.
 */
function NachCt() {
  return (
    <small className={styles.nachCt}>
      in ChurchTools <Icon name="external" size={12} />
    </small>
  );
}

function EinrichtenSammelZeile({
  anzahl,
  offen,
  onUmschalten,
}: {
  anzahl: number;
  offen: boolean;
  onUmschalten: () => void;
}) {
  return (
    <KlickZeile
      className={styles.zeile}
      onClick={onUmschalten}
      ariaExpanded={offen}
      pfeil={offen ? 'auf' : 'zu'}
    >
      <Kachel tag={null} grau />
      <div className={styles.mitte}>
        <b>
          {anzahlText(anzahl, 'Veranstaltung', 'Veranstaltungen')}: Mails und Löschen einrichten
        </b>
        <small>Bisher löscht ChurchTools ihre Anmeldungen nie.</small>
      </div>
    </KlickZeile>
  );
}

const TON_KLASSE: Record<ArtTon, { kreis: string; linie: string }> = {
  blau: { kreis: styles.tonBlau, linie: styles.linieBlau },
  orange: { kreis: styles.tonOrange, linie: styles.linieOrange },
  gruen: { kreis: styles.tonGruen, linie: styles.linieGruen },
  rot: { kreis: styles.tonRot, linie: styles.linieRot },
  grau: { kreis: styles.tonGrau, linie: styles.linieGrau },
};

/** Das Symbol einer Art im getönten Kreis – Symbol und Ton kommen aus der Tabelle `ARTEN`. */
function ArtSymbol({ art }: { art: keyof typeof ARTEN }) {
  const { symbol, ton } = ARTEN[art];
  return (
    <span className={`${styles.sym} ${TON_KLASSE[ton].kreis}`} aria-hidden="true">
      <Icon name={symbol} size={20} />
    </span>
  );
}

/**
 * Eine Art von „Braucht deine Aufmerksamkeit“ (A3c, Entwurf `a3-aufmerksamkeit-v2`, Fassung 1): eine Überschrift mit
 * Symbol im getönten Kreis, Hinweiszeile und der Zahl als Kapsel – keine Veranstaltung. Zugeklappt; antippen zeigt die
 * Einträge (Pfeil nach unten/oben), jeder führt wie bisher an seine Stelle. Höchstens ein Etikett: die Zahl.
 */
function ArtZeile({
  g,
  heute,
  offen,
  onUmschalten,
}: {
  g: ArtGruppe;
  heute: string;
  offen: boolean;
  onUmschalten: () => void;
}) {
  const etikett = artEtikett(g, heute);
  return (
    <KlickZeile
      className={styles.zeile}
      onClick={onUmschalten}
      ariaExpanded={offen}
      pfeil={offen ? 'auf' : 'zu'}
    >
      <ArtSymbol art={g.art} />
      <div className={styles.mitte}>
        <b>{artTitel(g)}</b>
        <small>
          {artHinweis(g)}
          {etikett && ` · ${etikett.text}`}
        </small>
      </div>
      {/* Die Zahl: das Etikett der Bedienregeln (neutral) – keine eigene Pille; der Termin „nächste:“ steht deshalb in der Hinweiszeile. */}
      <Etikett title={artZahlText(g)}>{g.hinweise.length}</Etikett>
    </KlickZeile>
  );
}

function HinweisZeile({
  h,
  heute,
  gruppenName,
  onOeffnen,
  admin,
  darfArchivieren,
  onEndgueltig,
  onInsArchiv,
  onEinrichten,
}: {
  h: Hinweis;
  heute: string;
  gruppenName: (id: number) => string;
  onOeffnen: (id: number) => void;
  admin: boolean;
  /** Leitung der Gruppe oder Admin – nur sie dürfen in ChurchTools archivieren (gemessen 13.10.2026). */
  darfArchivieren: (gruppeId: number) => boolean;
  onEndgueltig: (v: Veranstaltung) => void;
  onInsArchiv: (v: Veranstaltung) => void;
  onEinrichten: (v: Veranstaltung) => void;
}) {
  if (h.art === 'kaputt') {
    return (
      <KlickZeile className={styles.zeile} href={gruppenUrl(h.id)}>
        <Kachel tag={null} grau />
        <div className={styles.mitte}>
          <b>{h.name}</b>
          <span className={styles.chips}>
            <Etikett ton="rot">Einstellungen lassen sich nicht lesen</Etikett>
            <NachCt />
          </span>
          <small>
            {gruppenName(h.gruppeId)} · Die Beschreibung der Gruppe wurde wohl in ChurchTools
            geändert. Bis das behoben ist, fehlt die Veranstaltung in der Liste.
          </small>
        </div>
      </KlickZeile>
    );
  }
  const v = h.v;
  if (h.art === 'endgueltig') {
    // A9-4 (D3, D4, D8): Wer darf, löscht gleich; die Leitung ohne Recht legt ins Archiv, dort löscht ein Admin.
    const archiv = !h.darf && darfArchivieren(v.gruppeId);
    const inhalt = (
      <>
        <Kachel tag={v.tag} grau />
        <div className={styles.mitte}>
          <b>{v.name}</b>
          {/* Kein Etikett „Anmeldungen gelöscht“: das sagt schon die Überschrift der Art (A3c). */}
          {!h.darf && !archiv && (
            <span className={styles.chips}>
              <NachCt />
            </span>
          )}
          <small>
            Seit dem {datumText(h.seit)} – die Antworten stehen aber noch im Verlauf der Gruppe.{' '}
            {h.darf ? 'Jetzt endgültig löschen?' : 'Endgültig löschen kann ein Admin – im Archiv.'}
          </small>
        </div>
      </>
    );
    // „Endgültig löschen“ fragt im Fenster nach (Namen eintippen) – die ganze Zeile darf es öffnen. „Ins Archiv“ legt
    // sofort ab (mit „Rückgängig“): Das bleibt ein eigener, stiller Knopf, damit ein Fehlklick auf die Zeile nichts tut.
    if (h.darf)
      return (
        <KlickZeile className={styles.zeile} onClick={() => onEndgueltig(v)}>
          {inhalt}
        </KlickZeile>
      );
    if (archiv)
      return (
        <div className={styles.zeile}>
          {inhalt}
          <TextKnopf onClick={() => onInsArchiv(v)}>Ins Archiv</TextKnopf>
        </div>
      );
    return (
      <KlickZeile className={styles.zeile} href={gruppenUrl(v.id)}>
        {inhalt}
      </KlickZeile>
    );
  }
  if (h.art === 'einrichten') {
    // A9-5 (F1, F3): für alle in der Gruppe; wer Routinen verwalten darf, öffnet gleich die Rückfrage, alle anderen die Veranstaltung.
    return (
      <KlickZeile
        className={styles.zeile}
        onClick={() => (h.darf ? onEinrichten(v) : onOeffnen(v.id))}
      >
        <Kachel tag={v.tag} grau={v.phase === 'vorbei'} />
        <div className={styles.mitte}>
          <b>{v.name}: Mails und Löschen einrichten</b>
          <small>
            Bisher löscht ChurchTools die Anmeldungen nie.
            {!h.darf && ' Einrichten kann, wer in ChurchTools Routinen verwalten darf.'}
          </small>
        </div>
      </KlickZeile>
    );
  }
  if (h.art === 'ohneFormular') {
    // E120: an der Erweiterung vorbei angemeldet – die Zeile öffnet die Veranstaltung, dort zeigt die Nachprüfung, wer es ist.
    return (
      <KlickZeile className={styles.zeile} onClick={() => onOeffnen(v.id)}>
        <Kachel tag={v.tag} />
        <div className={styles.mitte}>
          <b>{v.name}</b>
          <span className={styles.chips}>
            <Etikett ton="rot">
              {anzahlText(h.n, 'Anmeldung', 'Anmeldungen')} ohne Anmeldeformular
            </Etikett>
          </span>
          <small>
            {gruppenName(v.gruppeId)} · Über die ChurchTools-Seite angemeldet oder direkt in
            ChurchTools eingetragen. Wer es ist, steht in der Nachprüfung.
          </small>
        </div>
      </KlickZeile>
    );
  }
  if (h.art === 'nachweise') {
    // N3d (E25): nur für die Leitung; die Zeile öffnet die Veranstaltung (freigegeben → Reiter „Anmeldungen“, dort die Spalte).
    return (
      <KlickZeile className={styles.zeile} onClick={() => onOeffnen(v.id)}>
        <Kachel tag={v.tag} />
        <div className={styles.mitte}>
          <b>{v.name}</b>
          <span className={styles.chips}>
            <Etikett ton="rot">
              {anzahlText(h.n, 'Person ohne gültigen Nachweis', 'Personen ohne gültigen Nachweis')}
            </Etikett>
          </span>
          <small>
            {gruppenName(v.gruppeId)} · Wer es ist, steht im Reiter „Anmeldungen“ in der Spalte des
            Nachweises.
          </small>
        </div>
      </KlickZeile>
    );
  }
  const text =
    h.art === 'freigabe'
      ? {
          etikett: <Etikett ton="blau">wartet auf Freigabe</Etikett>,
          // Admins dürfen jede freigeben (A3-Abnahme: Alwin las „kann die Leitung“, obwohl er selbst darf).
          zeile: h.darfFreigeben
            ? `${gruppenName(v.gruppeId)} · Freigeben kannst du als Leitung der Gruppe.`
            : admin
              ? `${gruppenName(v.gruppeId)} · Freigeben kannst du als Admin.`
              : `${gruppenName(v.gruppeId)} · Freigeben kann die Leitung der Gruppe.`,
        }
      : h.art === 'anfragen'
        ? {
            etikett: <Etikett ton="blau">{anzahlText(h.n, 'Anfrage', 'Anfragen')}</Etikett>,
            zeile: anfragenText(h, heute),
          }
        : h.art === 'nachruecken'
          ? {
              etikett: (
                <Etikett ton="blau">
                  {nachrueckText({
                    nach: v.einstellungen.begrenzung ? 'anmeldungen' : 'personen',
                    frei: h.frei,
                  }) ?? 'Plätze frei'}
                </Etikett>
              ),
              zeile: `${anzahlText(h.wartend, 'Person wartet', 'Personen warten')} auf der Warteliste. Wer rückt nach?`,
            }
          : h.art === 'ueberbucht'
            ? {
                etikett: <Etikett ton="rot">{h.lage.zuViel} zu viel</Etikett>,
                zeile: `${zuVielText(h.lage)}. Bitte klärt, wer kommen kann.`,
              }
            : {
                etikett: (
                  <Etikett ton="rot">{anzahlText(h.offen, 'Zahlung', 'Zahlungen')} offen</Etikett>
                ),
                zeile: 'In der Liste „bezahlt“ abhaken, sobald das Geld da ist.',
              };
  // Entschieden wird hier in der Veranstaltung.
  const hier = h.art === 'freigabe' || h.art === 'anfragen';
  const inhalt = (
    <>
      <Kachel tag={v.tag} />
      <div className={styles.mitte}>
        <b>{v.name}</b>
        <span className={styles.chips}>
          {text.etikett}
          {!hier && <NachCt />}
        </span>
        <small>{text.zeile}</small>
      </div>
    </>
  );
  return hier ? (
    <KlickZeile className={styles.zeile} onClick={() => onOeffnen(v.id)}>
      {inhalt}
    </KlickZeile>
  ) : (
    // Nachrücken und Zahlungen gehen bis zur Anmeldungsliste (A7) in ChurchTools.
    <KlickZeile className={styles.zeile} href={gruppenUrl(v.id)}>
      {inhalt}
    </KlickZeile>
  );
}

function VeranstaltungZeile({
  v,
  gruppenName,
  heute,
  zeitzone,
  onOeffnen,
}: {
  v: Veranstaltung;
  gruppenName: (id: number) => string;
  heute: string;
  zeitzone: string;
  onOeffnen: (id: number) => void;
}) {
  const teile = [v.tag ? datumText(v.tag) : 'Datum folgt', gruppenName(v.gruppeId), v.preis];
  const schluss = schlussText(v, heute, zeitzone);
  const wartend = v.belegung?.wartend ?? 0;
  const angefragt = v.belegung?.angefragt ?? 0;
  return (
    // Die ganze Zeile öffnet die Veranstaltung (E24). „In ChurchTools“ steht dort im Kopf – ein Klick weiter.
    <KlickZeile className={styles.zeile} onClick={() => onOeffnen(v.id)}>
      <Kachel tag={v.tag} grau={v.phase === 'vorbei'} />
      <div className={styles.mitte}>
        <b>{v.name}</b>
        <small>{teile.join(' · ')}</small>
        <span className={styles.chips}>
          {v.phase === 'entwurf' && <Etikett>Entwurf</Etikett>}
          {v.anmeldung && (
            <Etikett
              ton={v.anmeldung === 'offen' ? 'gruen' : v.anmeldung === 'voll' ? 'rot' : 'neutral'}
            >
              {STAND_TEXT[v.anmeldung]}
            </Etikett>
          )}
          {schluss && <small>{schluss}</small>}
          {angefragt > 0 && <small>{angefragt} angefragt</small>}
          {wartend > 0 && <small>{wartend} auf der Warteliste</small>}
          {v.termin?.ort && <small>{v.termin.ort}</small>}
        </span>
      </div>
      <Fuellstand v={v} />
    </KlickZeile>
  );
}

export function Startseite({
  start,
  uebersicht,
  heute,
  zeitzone,
  reiter,
  onReiter,
  neu,
  onOeffnen,
  onArchiv,
  onNachweise,
  nachweise,
  admin = false,
  onGeaendert = () => {},
}: Props) {
  const [ansicht, setAnsicht] = useState<Ansicht>('anstehend');
  const handy = useMedienAbfrage(HANDY_BREITE);
  const [loeschen, setLoeschen] = useState<Veranstaltung | null>(null);
  const [einrichten, setEinrichten] = useState<Veranstaltung | null>(null);
  const [einrichtenOffen, setEinrichtenOffen] = useState(false);
  const [hinweisFehler, setHinweisFehler] = useState<string | null>(null);
  const leitung = new Set(start.gruppen.filter((g) => g.leitung).map((g) => g.id));
  const darfArchivieren = (gruppeId: number) => admin || leitung.has(gruppeId);
  async function insArchivLegen(v: Veranstaltung) {
    setHinweisFehler(null);
    try {
      // Abgelaufen heißt freigegeben (Status 1) – „Rückgängig“ holt sie samt Abläufen zurück.
      onGeaendert(await insArchiv(v.id, v.name, STATUS.freigegeben));
    } catch (e) {
      setHinweisFehler(`„${v.name}“: ${fehlerMeldung(e).text}`);
    }
  }
  const [auswahl, setAuswahl] = useState<Set<number>>(
    () => new Set(start.gruppen.map((g) => g.id)),
  );

  const namen = new Map(start.gruppen.map((g) => [g.id, g.name]));
  const gruppenName = (id: number) => namen.get(id) ?? 'Gruppe';
  const { einteilung, hinweise } = uebersicht;
  const liste = einteilung[ansicht].filter((v) => auswahl.has(v.gruppeId));

  // Monatsüberschriften: eine je Monat, in der Reihenfolge der Liste.
  const monate: { titel: string; eintraege: Veranstaltung[] }[] = [];
  for (const v of liste) {
    const titel = monatTitel(v.tag);
    const letzter = monate[monate.length - 1];
    if (letzter?.titel === titel) letzter.eintraege.push(v);
    else monate.push({ titel, eintraege: [v] });
  }

  // Gruppen im Filter („Gruppen“): ausgeschaltet sind die, die nicht in der Auswahl stehen.
  const gruppenAus = start.gruppen.filter((g) => !auswahl.has(g.id)).map((g) => String(g.id));

  // Nachweise (N2a): je Art, die ich sehen darf, mit dem Stand für heute.
  // N5b: dazu je Art die Vorschläge „Angaben löschen“ – nur, wer die Personen sieht (Vertrauensperson, Admin).
  const nachweisArten = nachweisArtenMitStand(nachweise, heute);
  const nachweisFaelle = nachweisArten
    .map((k) => ({ ...k, auf: aufmerksamkeitZaehlen(k.staende) }))
    .filter((k) => k.auf.summe > 0);
  const loeschFaelle = onNachweise ? nachweisArten.filter((k) => k.vorschlaege > 0) : [];

  // A3b: Was wohin gehört, entscheidet `buendeln` – Nachweis-Themen in den Reiter „Nachweise“, „einrichten“ in
  // „Veranstaltungen“, der Rest bleibt auf Start (je Art eine Zeile).
  const {
    start: artGruppen,
    nachweiseInVeranstaltungen,
    einrichten: einrichtenHinweise,
  } = buendeln(hinweise, !!onNachweise);
  const zahlStart = artGruppen.reduce((s, g) => s + g.hinweise.length, 0);
  const zahlNachweise = onNachweise
    ? nachweiseBrauchen(nachweisArten, nachweiseInVeranstaltungen)
    : 0;
  const [artOffen, setArtOffen] = useState<Set<string>>(() => new Set());
  const artUmschalten = (art: string) =>
    setArtOffen((alt) => {
      const neu = new Set(alt);
      if (!neu.delete(art)) neu.add(art);
      return neu;
    });
  const zeile = (h: Hinweis) => (
    <HinweisZeile
      key={`${h.art}-${h.art === 'kaputt' ? h.id : h.v.id}`}
      h={h}
      heute={heute}
      gruppenName={gruppenName}
      onOeffnen={onOeffnen}
      admin={admin}
      darfArchivieren={darfArchivieren}
      onEndgueltig={setLoeschen}
      onEinrichten={setEinrichten}
      onInsArchiv={(v) => void insArchivLegen(v)}
    />
  );

  const aufmerksamKarte = (zahlStart > 0 || zahlNachweise > 0) && (
    <section className={styles.karte} aria-labelledby="aufmerksamkeit">
      <div className={styles.kopf}>
        <h2 id="aufmerksamkeit">Braucht deine Aufmerksamkeit</h2>
        {zahlStart > 0 && <span className={styles.leise}>{zahlStart}</span>}
      </div>
      <div className={styles.liste}>
        {artGruppen.map((g) => (
          <div key={g.art} className={styles.art}>
            <ArtZeile
              g={g}
              heute={heute}
              offen={artOffen.has(g.art)}
              onUmschalten={() => artUmschalten(g.art)}
            />
            {artOffen.has(g.art) && (
              <div
                className={`${styles.kasten} ${TON_KLASSE[ARTEN[g.art].ton].linie}`}
                role="group"
                aria-label={artTitel(g)}
              >
                {g.hinweise.map(zeile)}
              </div>
            )}
          </div>
        ))}
        {zahlNachweise > 0 && (
          <KlickZeile
            className={`${styles.zeile} ${styles.art}`}
            onClick={() => onReiter('nachweise')}
          >
            <ArtSymbol art="nachweise" />
            <div className={styles.mitte}>
              <b>{nachweiseZeilenText(zahlNachweise)}</b>
              <small>Wer es ist, steht im Reiter „Nachweise“.</small>
            </div>
          </KlickZeile>
        )}
      </div>
      {hinweisFehler && (
        <p className={f.fehler} role="alert">
          {hinweisFehler}
        </p>
      )}
    </section>
  );

  // „Als Nächstes“ (Start): die nächsten anstehenden Veranstaltungen aller meiner Gruppen – der Rest steht im Reiter „Veranstaltungen“.
  const naechste = einteilung.anstehend.slice(0, NAECHSTE);
  const naechsteKarte = (
    <section className={styles.karte} aria-labelledby="naechste">
      <div className={styles.kopf}>
        <h2 id="naechste">Als Nächstes</h2>
      </div>
      <div className={styles.liste}>
        {naechste.length === 0 ? (
          <div className={styles.leer}>
            <span className={styles.leise}>
              {start.gruppen.length === 0
                ? 'Du bist in keiner Gruppe. Veranstaltungen gehören immer zu einer Gruppe – frag die Verantwortlichen deiner Gemeinde.'
                : 'Keine anstehenden Veranstaltungen.'}
            </span>
          </div>
        ) : (
          naechste.map((v) => (
            <VeranstaltungZeile
              key={v.id}
              v={v}
              gruppenName={gruppenName}
              heute={heute}
              zeitzone={zeitzone}
              onOeffnen={onOeffnen}
            />
          ))
        )}
      </div>
      <p className={styles.hinweis}>
        <TextKnopf onClick={() => onReiter('veranstaltungen')}>
          Alle Veranstaltungen ansehen
        </TextKnopf>
      </p>
    </section>
  );

  const veranstaltungenKarte = (
    <section className={styles.karte} aria-labelledby="veranstaltungen">
      <div className={styles.kopf}>
        <h2 id="veranstaltungen">Veranstaltungen</h2>
        {neu}
      </div>
      <div className={styles.werkzeuge}>
        <Werkzeugzeile
          handy={handy}
          ariaLabel="Veranstaltungen"
          links={
            <AnsichtWahl<Ansicht>
              ariaLabel="Auswahl"
              value={ansicht}
              onChange={setAnsicht}
              handy={handy}
              options={[
                { value: 'anstehend', label: 'Anstehend', anzahl: einteilung.anstehend.length },
                { value: 'entwuerfe', label: 'Entwürfe', anzahl: einteilung.entwuerfe.length },
                { value: 'vorbei', label: 'Vorbei', anzahl: einteilung.vorbei.length },
              ]}
            />
          }
          rechts={
            <FilterKnopf
              still
              abschnitte={[
                {
                  titel: 'Gruppen',
                  optionen: start.gruppen.map((g) => ({ wert: String(g.id), text: g.name })),
                  aus: gruppenAus,
                  onAus: (aus) =>
                    setAuswahl(
                      new Set(
                        start.gruppen.filter((g) => !aus.includes(String(g.id))).map((g) => g.id),
                      ),
                    ),
                },
              ]}
            />
          }
        />
      </div>
      <div className={styles.liste}>
        {start.gruppen.length === 0 ? (
          <div className={styles.leer}>
            <b>Hier sind noch keine Veranstaltungen für dich.</b>
            <span className={styles.leise}>
              Jede Veranstaltung gehört zu einer ChurchTools-Gruppe. Du siehst die Veranstaltungen
              der Gruppen, in denen du Mitglied bist. Fehlt dir eine Gruppe, frag deren Leitung.
            </span>
          </div>
        ) : liste.length === 0 ? (
          <div className={styles.leer}>
            <span className={styles.leise}>
              {ansicht === 'entwuerfe'
                ? 'Keine Entwürfe.'
                : ansicht === 'vorbei'
                  ? 'Noch nichts vorbei.'
                  : 'Keine anstehenden Veranstaltungen für diese Auswahl.'}
            </span>
          </div>
        ) : (
          monate.map((m) => (
            <div key={m.titel}>
              <div className={styles.monat}>{m.titel}</div>
              {m.eintraege.map((v) => (
                <VeranstaltungZeile
                  key={v.id}
                  v={v}
                  gruppenName={gruppenName}
                  heute={heute}
                  zeitzone={zeitzone}
                  onOeffnen={onOeffnen}
                />
              ))}
            </div>
          ))
        )}
      </div>
    </section>
  );
  // A3b: „Mails und Löschen einrichten“ steht nicht mehr auf Start, sondern dezent über der Liste – aufklappbar.
  const einrichtenHinweis = einrichtenHinweise.length > 0 && (
    <section
      className={`${styles.karte} ${styles.dezent}`}
      aria-label="Mails und Löschen einrichten"
    >
      <EinrichtenSammelZeile
        anzahl={einrichtenHinweise.length}
        offen={einrichtenOffen}
        onUmschalten={() => setEinrichtenOffen((x) => !x)}
      />
      {einrichtenOffen && <div className={styles.unter}>{einrichtenHinweise.map(zeile)}</div>}
    </section>
  );
  const archivFuss = (
    <p className={styles.fussnote}>
      Welche Veranstaltungen du siehst, entscheidet ChurchTools: die deiner Gruppen. Bearbeiten und
      freigeben darf die Leitung der Gruppe.
      {onArchiv && (
        <>
          {' '}
          <button type="button" className={styles.titelKnopf} onClick={onArchiv}>
            Gelöschte Veranstaltungen (Archiv)
          </button>
        </>
      )}
    </p>
  );
  const gruppenKarte = (
    <section className={styles.karte} aria-labelledby="deine-gruppen">
      <div className={styles.kopf}>
        <h2 id="deine-gruppen">Deine Gruppen</h2>
      </div>
      <ul className={styles.liste}>
        {start.gruppen.length === 0 && (
          <li className={styles.zeile}>
            <span className={styles.leise}>
              Du bist in keiner Gruppe. Veranstaltungen gehören immer zu einer Gruppe – frag die
              Verantwortlichen deiner Gemeinde, wenn du Anmeldungen anlegen möchtest.
            </span>
          </li>
        )}
        {start.gruppen.map((g) => {
          const n = uebersicht.offen.get(g.id) ?? 0;
          const verborgen = uebersicht.verborgen.get(g.id) ?? 0;
          return (
            <li key={g.id} className={styles.zeile}>
              <span className={`${styles.kachel} ${styles.kachelGrau}`} aria-hidden="true">
                <Icon name="people" size={18} />
              </span>
              <div className={styles.mitte}>
                <b>{g.name}</b>
                <small>
                  {n > 0 ? anzahlText(n, 'Veranstaltung', 'Veranstaltungen') : 'nichts geplant'}
                  {verborgen > 0 && ' · Untergruppen für dich nicht freigegeben'}
                </small>
              </div>
              <Etikett ton={g.leitung ? 'blau' : 'neutral'}>
                {g.leitung ? 'Leitung' : 'Mitglied'}
              </Etikett>
            </li>
          );
        })}
      </ul>
      <p className={styles.hinweis}>
        Alle in der Gruppe: Anmeldungen bearbeiten (bezahlt, nachrücken, absagen). Die Leitung
        ändert außerdem Eckdaten, Preise, Formular und Gestaltung und gibt frei.
      </p>
    </section>
  );
  // A3b: Alles, was mit Nachweisen auf dich wartet – je Art und Zustand EINE Zeile mit einem Etikett.
  const brauchtDichKarte = onNachweise && nachweisFaelle.length > 0 && (
    <section className={styles.karte} aria-labelledby="nachweise-braucht">
      <div className={styles.kopf}>
        <h2 id="nachweise-braucht">Braucht dich</h2>
        <span className={styles.leise}>
          {anzahlText(
            nachweisFaelle.reduce((s, k) => s + k.auf.summe, 0),
            'Person',
            'Personen',
          )}
        </span>
      </div>
      <ul className={styles.liste}>
        {nachweisFaelle.flatMap((k) =>
          nachweisZustaende(k.auf).map((z) => (
            <li key={`${k.art.id}-${z.zustand}`}>
              <KlickZeile className={styles.zeile} onClick={() => onNachweise('aufmerksam')}>
                <span className={`${styles.kachel} ${styles.kachelGrau}`} aria-hidden="true">
                  <Icon name="kreis-haken" size={18} />
                </span>
                <div className={styles.mitte}>
                  <b>{k.art.name}</b>
                  <small>{anzahlText(z.n, 'Person', 'Personen')}</small>
                </div>
                <Etikett ton={z.ton}>{z.etikett}</Etikett>
              </KlickZeile>
            </li>
          )),
        )}
      </ul>
    </section>
  );
  const loeschenKarte = onNachweise && loeschFaelle.length > 0 && (
    <section className={styles.karte} aria-labelledby="nachweise-loeschen">
      <div className={styles.kopf}>
        <h2 id="nachweise-loeschen">Angaben löschen?</h2>
      </div>
      <ul className={styles.liste}>
        {loeschFaelle.map((k) => (
          <li key={k.art.id}>
            <KlickZeile className={styles.zeile} onClick={() => onNachweise('aufmerksam')}>
              <span className={`${styles.kachel} ${styles.kachelGrau}`} aria-hidden="true">
                <Icon name="kreis-haken" size={18} />
              </span>
              <div className={styles.mitte}>
                <b>{loeschStartText(k.art.name, k.vorschlaege)}</b>
              </div>
              <Etikett ton="blau">{k.vorschlaege}</Etikett>
            </KlickZeile>
          </li>
        ))}
      </ul>
    </section>
  );
  const nachweiseVeranstaltungenKarte = onNachweise && nachweiseInVeranstaltungen.length > 0 && (
    <section className={styles.karte} aria-labelledby="nachweise-veranstaltungen">
      <div className={styles.kopf}>
        <h2 id="nachweise-veranstaltungen">In Veranstaltungen</h2>
        <span className={styles.leise}>
          {anzahlText(nachweiseInVeranstaltungen.length, 'Veranstaltung', 'Veranstaltungen')}
        </span>
      </div>
      <div className={styles.liste}>{nachweiseInVeranstaltungen.map(zeile)}</div>
    </section>
  );
  const nachweiseKarte = onNachweise && (
    <section className={styles.karte} aria-labelledby="nachweise-karte">
      <div className={styles.kopf}>
        <h2 id="nachweise-karte">Nachweise</h2>
      </div>
      <ul className={styles.liste}>
        {nachweisArten.length === 0 ? (
          <li>
            <KlickZeile className={styles.zeile} onClick={() => onNachweise('alle')}>
              <span className={`${styles.kachel} ${styles.kachelGrau}`} aria-hidden="true">
                <Icon name="kreis-haken" size={18} />
              </span>
              <div className={styles.mitte}>
                <b>Führungszeugnis &amp; Co.</b>
                <small>Nachweis-Arten ansehen und einrichten</small>
              </div>
            </KlickZeile>
          </li>
        ) : (
          nachweisArten.map((k) => (
            <li key={k.art.id}>
              <KlickZeile className={styles.zeile} onClick={() => onNachweise('alle')}>
                <span className={`${styles.kachel} ${styles.kachelGrau}`} aria-hidden="true">
                  <Icon name="kreis-haken" size={18} />
                </span>
                <div className={styles.mitte}>
                  <b>{k.art.name}</b>
                  <small>{zaehlText(k.staende)}</small>
                </div>
              </KlickZeile>
            </li>
          ))
        )}
      </ul>
    </section>
  );

  return (
    <>
      {reiter === 'start' && (
        <div className={styles.einspaltig}>
          {aufmerksamKarte}
          {naechsteKarte}
        </div>
      )}
      {reiter === 'veranstaltungen' && (
        <div className={styles.raster}>
          <div className={styles.spalte}>
            {einrichtenHinweis}
            {veranstaltungenKarte}
            {archivFuss}
          </div>
          <div className={styles.spalte}>{gruppenKarte}</div>
        </div>
      )}
      {reiter === 'nachweise' && onNachweise && (
        <div className={styles.einspaltig}>
          {brauchtDichKarte}
          {loeschenKarte}
          {nachweiseVeranstaltungenKarte}
          {nachweiseKarte}
        </div>
      )}
      {einrichten && (
        <EinrichtenFenster
          id={einrichten.id}
          name={einrichten.name}
          onClose={() => setEinrichten(null)}
          onEingerichtet={(text) => {
            onGeaendert({ text: `„${einrichten.name}“: ${text}`, rueckgaengig: null });
            setEinrichten(null);
          }}
        />
      )}
      {loeschen && (
        <EndgueltigLoeschenFenster
          id={loeschen.id}
          name={loeschen.name}
          ohneAnmeldungen
          onClose={() => setLoeschen(null)}
          onGeloescht={() => {
            onGeaendert({
              text: `„${loeschen.name}“ wurde endgültig gelöscht.`,
              rueckgaengig: null,
            });
            setLoeschen(null);
          }}
        />
      )}
    </>
  );
}
