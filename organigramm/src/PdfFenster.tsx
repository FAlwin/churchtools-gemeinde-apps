import { useCallback, useMemo, useRef, useState } from 'react';
import { Sheet } from '@ui/fenster/Sheet';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { ZeilenKnopf } from '@ui/bedienung/ZeilenKnopf';
import { Icon } from '@ui/icons/icons';
import { svgSeitenPdf } from '@ui/teilen/svgSeitenPdf';
import { downloadPdf, oeffnePdf } from '@ui/teilen/sharePdf';
import { ladeGemeindeLogo } from '@ui/ct/logo';
import { useLaden } from '@ui/ct/useLaden';
import type { Knoten } from '@shared/organigramm/gruppen';
import { sichtFarbe } from '@shared/organigramm/farbe';
import type { Rolle } from '@shared/organigramm/mitglieder';
import { OHNE_GRENZE, type PersonenGrenze, type PersonenWahl } from '@shared/organigramm/personen';
import {
  anordnen,
  knotenAmPfad,
  sichtbarerBaum,
  type AnordnungsArt,
} from '@shared/organigramm/ansichten';
import { DiagrammBild } from './DiagrammBild';
import { SpitzenAuswahl } from './SpitzenAuswahl';
import { BlattSeite, ListenInhalt, type BlattKopf } from './BlattSeite';
import { messung, useSchrift } from './messung';
import { pdfPersonenWahl, personenInhalt, type RollenFilter } from './kastenPersonen';
import { RollenAuswahl } from './RollenAuswahl';
import type { MitgliederDaten } from './ladeMitglieder';
import { textBreite } from './textBreite';
import {
  einpassen,
  KLEINSTE_PT,
  listenSeiten,
  PAPIERE,
  papierFuer,
  pdfDateiname,
  schriftPt,
  type ListenMass,
  type PapierWahl,
} from './blatt';
import { ANSICHT_NAMEN, type BaumAnsicht } from './auswahl';
import fenster from './GruppenFenster.module.scss';
import styles from './PdfFenster.module.scss';
import { heuteImKalender } from '@shared/ct/zeit';
import { tagPunkt } from '@shared/ct/datum';

type PdfArt = AnordnungsArt | 'liste';
const ARTEN = (['oben', 'links', 'mindmap', 'liste'] as const).map((a: PdfArt) => ({
  wert: a,
  name: ANSICHT_NAMEN[a],
}));

interface Props {
  /** Der Baum wie im Reiter (ohne für alle Ausgeblendetes, große Bereiche zuerst). */
  baum: readonly Knoten[];
  gemeinde: string;
  /** Was im Reiter aufgeklappt ist – gilt, wenn nicht „alles aufgeklappt“ gewählt ist. */
  offen: ReadonlySet<string>;
  /** Anfangen bei – vom Reiter übernommen. */
  spitze: string | null;
  /** Ansicht des Reiters; Karten gibt es auf Papier nicht, dann von oben. */
  ansicht: BaumAnsicht;
  /** Typfarben der Gemeinde – für die Kachel vor jedem Namen (O7b-8). */
  typFarben: ReadonlyMap<number, string | null>;
  /**
   * Personen (O7b-6b): das Häkchen ist an, wenn der Reiter Personen zeigt, und zeigt dessen Stufe – bei „Aus“ im Reiter
   * die Rollen (Alwin, 29.10.2026).
   */
  personen: {
    wahl: PersonenWahl;
    mitglieder: MitgliederDaten | null;
    rollen: ReadonlyMap<number, Rolle>;
    /** Wie viel man von den Personen je Gruppe sehen darf (#915 C) – die PDF zeigt nie mehr als der Reiter. */
    grenze?: PersonenGrenze;
  };
  /** „Welche Rollen“ (#915) – vom Reiter übernommen; hier geändert gilt es nur für diese PDF (wie der Ausschnitt). */
  rollenFilter: Pick<RollenFilter, 'rollen' | 'aus'>;
  onSchliessen: () => void;
  /** Für Tests: das Datum auf dem Blatt. */
  heute?: Date;
}

/**
 * **Organigramm als PDF** (O7b-4, Entwurf `o7b-4-pdf-v1.html`, abgenommen 28.10.2026): Ansicht, Ausschnitt, Papier,
 * „Alles aufgeklappt“ und das Logo der Gemeinde, mit Vorschau. Die Vorschau IST das Blatt – dieselben Seiten werden zur
 * PDF (`svgSeitenPdf`). Gedruckt wird aus der geöffneten PDF: So bleibt quer auch in Safari quer, und am Rand steht
 * keine Adresse des Browsers.
 *
 * Die PDF entsteht, sobald sich etwas ändert, nicht erst beim Antippen: Safari öffnet ein neues Fenster nur direkt im
 * Klick (wie die Druckliste der Anmeldungen und das Teilen-Fenster der Musik-App).
 */
export function PdfFenster({
  baum,
  gemeinde,
  offen,
  spitze,
  ansicht,
  typFarben,
  personen,
  rollenFilter,
  onSchliessen,
  heute,
}: Props) {
  const [art, setArt] = useState<PdfArt>(ansicht === 'karten' ? 'oben' : ansicht);
  const [ausschnitt, setAusschnitt] = useState<string | null>(
    spitze !== null && knotenAmPfad(baum, spitze) ? spitze : null,
  );
  const [papierWahl, setPapierWahl] = useState<PapierWahl>('passend');
  const [alles, setAlles] = useState(true);
  const [mitLogo, setMitLogo] = useState(true);
  const [mitPersonen, setMitPersonen] = useState(personen.wahl !== 'aus');
  const [rollenAus, setRollenAus] = useState(rollenFilter.aus);
  const [blatt, setBlatt] = useState(0);
  const [datum] = useState(() => heute ?? new Date());

  const messRef = useRef<HTMLDivElement>(null);
  const schrift = useSchrift(messRef);
  const { mitglieder, rollen, wahl, grenze = OHNE_GRENZE } = personen;
  const farbe = useMemo(() => sichtFarbe(typFarben), [typFarben]);
  const wartet = mitPersonen && mitglieder === null;
  const inhalt = useMemo(
    () =>
      mitPersonen
        ? personenInhalt(mitglieder, rollen, pdfPersonenWahl(wahl), rollenAus, grenze)
        : undefined,
    [mitPersonen, mitglieder, rollen, wahl, rollenAus, grenze],
  );
  const { breite, hoehe, kasten, kuerzen } = useMemo(
    () => messung(schrift, inhalt),
    [schrift, inhalt],
  );
  const seitenRef = useRef<(SVGSVGElement | null)[]>([]);

  // Das Logo ist Beiwerk: Lädt es nicht, steht das Blatt ohne da.
  const logoStand = useLaden(() => ladeGemeindeLogo(), []).stand;
  const logo = logoStand.art === 'fertig' ? logoStand.daten : null;

  const sicht = useMemo(
    () => sichtbarerBaum(baum, gemeinde, ausschnitt, offen, alles),
    [baum, gemeinde, ausschnitt, offen, alles],
  );
  const anordnung = useMemo(
    () => (art === 'liste' ? null : anordnen(art, sicht, breite, hoehe)),
    [art, sicht, breite, hoehe],
  );
  const papier = papierFuer(papierWahl, anordnung?.rahmen ?? null);
  const lage = anordnung ? einpassen(anordnung.rahmen, papier) : null;
  // Breite in der Schrift des Blatts – für Umbruch und Kürzen der Liste, eine Stelle für Verteilen und Zeichnen.
  const mass = useCallback<ListenMass>(
    (t, f, groesse) => textBreite(t, f, schrift.name, groesse),
    [schrift.name],
  );
  const listen = useMemo(
    () =>
      anordnung
        ? null
        : listenSeiten(
            sicht,
            papier,
            inhalt && {
              inhalt,
              mass,
            },
          ),
    [anordnung, sicht, papier, inhalt, mass],
  );
  const seitenZahl = listen ? listen.length : 1;
  const gezeigt = Math.min(blatt, seitenZahl - 1);

  const stand = `Stand ${tagPunkt(heuteImKalender(datum))}`;
  const kopf = useMemo<BlattKopf>(
    () => ({
      titel: 'Organigramm',
      unter: ausschnitt === null ? gemeinde : `${gemeinde} · ${sicht.name}`,
      stand,
      logo: mitLogo ? logo : null,
      fuss: `${gemeinde} · Organigramm aus ChurchTools`,
    }),
    [ausschnitt, gemeinde, sicht.name, stand, mitLogo, logo],
  );

  // Nach jedem Zeichnen die PDF zu genau diesen Seiten. Wer während des Bauens umschaltet, bekommt die PDF zur NEUEN
  // Wahl – die alte wird verworfen.
  const gebaut = useLaden(() => {
    // Mit Personen erst, wenn die Mitglieder da sind – sonst gab es kurz eine PDF ohne Personen zum Herunterladen
    // (Test-Instanz 29.10.2026: „PDF / Drucken“ gleich nach dem Öffnen der Seite).
    if (wartet) return null;
    const seiten = seitenRef.current
      .slice(0, seitenZahl)
      .filter((s): s is SVGSVGElement => s !== null)
      .map((svg) => ({ svg, breite: papier.breite, hoehe: papier.hoehe }));
    return svgSeitenPdf(seiten, { titel: `Organigramm – ${sicht.name}`, thema: stand });
    // Gelesen wird das GEZEICHNETE Blatt (`seitenRef`) – was es zeichnet (Anordnung, Liste, Kopf, Kürzen), steht deshalb
    // in den deps, ohne im Rumpf vorzukommen. Für `useLaden` hält die Prüfregel das für überflüssig (für `useEffect` nicht).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anordnung, listen, papier, kopf, kuerzen, sicht.name, stand, seitenZahl, wartet]);
  const pdf = gebaut.stand.art === 'fertig' ? gebaut.stand.daten : null;
  const fehler = gebaut.stand.art === 'fehler';

  const pt = lage ? schriftPt(lage.massstab) : null;
  const hinweis = listen
    ? listen.length > 1
      ? `Die Liste läuft über ${listen.length} Seiten.`
      : ''
    : pt !== null && pt < KLEINSTE_PT
      ? `Die Schrift wird sehr klein (etwa ${pt.toFixed(1).replace('.', ',')} pt). Besser A3 wählen, einen Ausschnitt nehmen oder „Alles aufgeklappt“ ausschalten.`
      : `${papierWahl === 'passend' ? `Passend gewählt: ${papier.label}. ` : ''}Schrift im Diagramm etwa ${Math.round(pt ?? 0)} pt.`;
  const datei = pdfDateiname(sicht.name, datum);

  return (
    <Sheet
      title="Organigramm als PDF"
      onClose={onSchliessen}
      mittel
      knoepfe={
        <>
          <FensterKnopf art="hell" disabled={!pdf} onClick={() => pdf && downloadPdf(pdf, datei)}>
            Herunterladen
          </FensterKnopf>
          <FensterKnopf disabled={!pdf} onClick={() => pdf && oeffnePdf(pdf, datei)}>
            {pdf || fehler ? 'PDF öffnen' : 'PDF wird erstellt …'}
          </FensterKnopf>
        </>
      }
    >
      <div ref={messRef} className={styles.wahl}>
        <label className={fenster.beschriftung}>
          Ansicht
          <select
            className={fenster.feld}
            value={art}
            onChange={(e) => setArt(e.target.value as PdfArt)}
          >
            {ARTEN.map((a) => (
              <option key={a.wert} value={a.wert}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        <div className={fenster.beschriftung}>
          <span aria-hidden="true">Ausschnitt</span>
          <SpitzenAuswahl
            label="Ausschnitt"
            baum={baum}
            wert={ausschnitt}
            onWahl={(w) => {
              setAusschnitt(w);
              setBlatt(0);
            }}
            feldKlasse={fenster.feld}
          />
        </div>
        <label className={fenster.beschriftung}>
          Papier
          <select
            className={fenster.feld}
            value={papierWahl}
            onChange={(e) => setPapierWahl(e.target.value as PapierWahl)}
          >
            <option value="passend">Passend</option>
            {PAPIERE.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
        {mitPersonen && (
          <div className={fenster.beschriftung}>
            <span aria-hidden="true">Welche Rollen</span>
            <RollenAuswahl
              rollen={rollenFilter.rollen}
              aus={rollenAus}
              onAus={setRollenAus}
              feldKlasse={fenster.feld}
            />
          </div>
        )}
      </div>
      <div className={styles.haken}>
        <label>
          <input type="checkbox" checked={alles} onChange={(e) => setAlles(e.target.checked)} />
          Alles aufgeklappt
        </label>
        <label>
          <input
            type="checkbox"
            checked={mitPersonen}
            onChange={(e) => setMitPersonen(e.target.checked)}
          />
          Personen
        </label>
        {logo && (
          <label>
            <input
              type="checkbox"
              checked={mitLogo}
              onChange={(e) => setMitLogo(e.target.checked)}
            />
            Logo der Gemeinde
          </label>
        )}
      </div>

      <div className={styles.vorschau} role="figure" aria-label="Vorschau">
        {Array.from({ length: seitenZahl }, (_, i) => (
          <BlattSeite
            key={i}
            svgRef={(el) => {
              seitenRef.current[i] = el;
            }}
            papier={papier}
            kopf={kopf}
            nr={i + 1}
            von={seitenZahl}
            verborgen={i !== gezeigt}
          >
            {anordnung && lage ? (
              <g transform={`translate(${lage.x} ${lage.y}) scale(${lage.massstab})`}>
                <DiagrammBild
                  anordnung={anordnung}
                  kuerzen={kuerzen}
                  farbe={farbe}
                  zeilen={(k) => kasten(k).zeilen}
                />
              </g>
            ) : (
              <ListenInhalt papier={papier} zeilen={listen?.[i] ?? []} farbe={farbe} mass={mass} />
            )}
          </BlattSeite>
        ))}
      </div>
      {seitenZahl > 1 && (
        <div className={styles.blaettern}>
          <ZeilenKnopf
            label="Vorige Seite"
            disabled={gezeigt === 0}
            onClick={() => setBlatt(gezeigt - 1)}
          >
            <Icon name="chev-left" size={16} />
          </ZeilenKnopf>
          Seite {gezeigt + 1} von {seitenZahl}
          <ZeilenKnopf
            label="Nächste Seite"
            disabled={gezeigt >= seitenZahl - 1}
            onClick={() => setBlatt(gezeigt + 1)}
          >
            <Icon name="chev-right" size={16} />
          </ZeilenKnopf>
        </div>
      )}
      {hinweis && (
        <p className={pt !== null && pt < KLEINSTE_PT ? fenster.fehler : fenster.leise}>
          {hinweis}
        </p>
      )}
      {wartet && (
        <p className={fenster.leise} role="status">
          Die Mitglieder werden noch geladen – die PDF kommt gleich.
        </p>
      )}
      <p className={fenster.leise}>Zum Drucken die PDF öffnen und dort drucken.</p>
      {fehler && (
        <p className={fenster.fehler} role="alert">
          Die PDF ließ sich gerade nicht erstellen.{' '}
          <button type="button" className={fenster.link} onClick={gebaut.neu}>
            Noch einmal versuchen
          </button>
        </p>
      )}
    </Sheet>
  );
}
