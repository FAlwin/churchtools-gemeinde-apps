import { useEffect, useMemo, useState } from 'react';
import { useLaden } from '@ui/ct/useLaden';
import { Sheet } from '@ui/fenster/Sheet';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { Segment } from '@ui/bedienung/Segment';
import { TextKnopf } from '@ui/bedienung/TextKnopf';
import { Schalter } from '@ui/bedienung/Schalter';
import { listenPdf } from '@ui/teilen/listenPdf';
import { downloadPdf, sharePdf } from '@ui/teilen/sharePdf';
import { downloadExcel, shareExcel } from '@ui/teilen/excel';
import type { OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import { listenZahlen, type ListenAnmeldung } from '@shared/anmeldung/liste';
import {
  druckDateiname,
  druckTabelle,
  druckWahlFuer,
  listenAngebot,
  teilnehmerSpalten,
  zaehlbareFragen,
  type DruckSortierung,
  type ListenArt,
  type DruckWahl,
} from '@shared/anmeldung/druckliste';
import { druckExcel } from '@shared/anmeldung/excelListe';
import { aendereEinstellungen } from './einrichten';
import { SpaltenHaken } from './SpaltenHaken';
import { spaltenInGruppen } from './spaltenGruppen';
import { fehlerMeldung } from './zustand';
import s from './Startseite.module.scss';
import a from './AnmeldungenReiter.module.scss';
import d from './DrucklisteFenster.module.scss';
import { datumUhrText } from '@shared/ct/zeit';

/** Eine eigene Ansicht des Teams als Vorlage: ihr Name und die Spalten, die die Druckliste davon kennt. */
export interface DruckAnsicht {
  id: string;
  name: string;
  spalten: string[];
}

/** Was in der Zeile „Liste“ gewählt ist: eine feste Liste, eine eigene Ansicht oder „Frei zusammenstellen“. */
type Auswahl = ListenArt | 'frei' | `ansicht:${string}`;

/**
 * **Druckliste** (A8, Entwurf `a8-druckliste-v1`, abgenommen 23.10.2026) – Listen als PDF oder Excel-Datei (H2), auf
 * Wunsch mit Warteliste; Vorschau, PDF und Excel kommen aus derselben Tabelle (`druckTabelle`). Vorn stehen die Listen, die zum Formular passen,
 * „＋ weitere“ öffnet den Rest (A8-2). Bei den Teilnehmern: Spalten aus den Fragen und Sortierung – die Wahl merkt sich
 * die Veranstaltung, gespeichert beim Teilen/Herunterladen, wenn sie sich geändert hat und man sie ändern darf.
 *
 * Das PDF entsteht, sobald sich etwas ändert, nicht erst beim Antippen: iOS öffnet das Teilen-Menü nur direkt nach
 * dem Tippen (wie im Teilen-Fenster der Musik-App).
 *
 * Paket D (Entwurf `d-ansichten-druckliste-v1`): Die Spalten sind eine Hakenliste mit Kurznamen (`SpaltenHaken`); jede
 * eigene Ansicht ist zugleich eine Vorlage (ihre Spalten kommen vorbelegt), „Frei zusammenstellen“ lässt sich als
 * Ansicht merken; „Unten zählen“ zählt je Auswahl-Spalte die Antworten (`antwortZaehlung` – Vorschau und PDF gleich).
 */
export function DrucklisteFenster({
  id,
  e,
  veranstaltung,
  gemeinde,
  liste,
  darf,
  gefiltert = null,
  ansichten = [],
  ansichtId = null,
  onAlsAnsicht,
  onGemerkt,
  onClose,
}: {
  id: number;
  e: OeffentlicheEinstellungen;
  veranstaltung: string;
  gemeinde: string | null;
  liste: ListenAnmeldung[];
  darf: boolean;
  /**
   * Die Filter der Tabelle als Text (R2, „Druckliste nimmt immer das Gefilterte“) – `liste` ist dann schon gefiltert
   * (`gefilterteListe`); das Fenster sagt es nur dazu. `null`: ungefiltert.
   */
  gefiltert?: string | null;
  /** Die eigenen Ansichten der Veranstaltung – jede ist eine Vorlage für die Spalten. */
  ansichten?: DruckAnsicht[];
  /** Die Ansicht, aus der die Druckliste geöffnet wurde (Reiter aktiv) – sie ist vorgewählt. */
  ansichtId?: string | null;
  /** „Als Ansicht merken …“ – die Spalten, die gerade angehakt sind; die Seite legt die Ansicht an. */
  onAlsAnsicht?: (spalten: string[]) => void;
  /** Die Wahl wurde gespeichert – die Seite liest die Einstellungen neu. */
  onGemerkt: () => void;
  onClose: () => void;
}) {
  const gemerkt = useMemo(() => druckWahlFuer(e), [e]);
  // Aus einer eigenen Ansicht heraus geöffnet: ihre Spalten sind vorbelegt.
  const startAnsicht = ansichten.find((x) => x.id === ansichtId);
  const [auswahl, setAuswahl] = useState<Auswahl>(
    startAnsicht ? `ansicht:${startAnsicht.id}` : 'teilnehmer',
  );
  const [wahl, setWahl] = useState<DruckWahl>(
    startAnsicht ? { ...gemerkt, spalten: startAnsicht.spalten } : gemerkt,
  );
  const [mitWarteliste, setMitWarteliste] = useState(false);
  const angebot = useMemo(() => listenAngebot(e), [e]);
  const ansicht = auswahl.startsWith('ansicht:')
    ? ansichten.find((x) => `ansicht:${x.id}` === auswahl)
    : undefined;
  // Ansichten und „Frei zusammenstellen“ sind Teilnehmerlisten mit eigenen Spalten.
  const art: ListenArt = angebot.find((l) => l.art === auswahl)?.art ?? 'teilnehmer';
  const [alleZeigen, setAlleZeigen] = useState(false);
  const gewaehlt = angebot.find((l) => l.art === art) ?? angebot[0];
  const listenTitel = ansicht?.name ?? gewaehlt.titel;
  // „Unten zählen“: von selbst an, sobald eine Auswahl-Spalte gewählt ist (`null` = noch nicht entschieden).
  const [zaehlenWahl, setZaehlenWahl] = useState<boolean | null>(null);
  const kannZaehlen = art === 'teilnehmer' && zaehlbareFragen(e, wahl.spalten).length > 0;
  const zaehlen = kannZaehlen && (zaehlenWahl ?? true);
  const [merkFehler, setMerkFehler] = useState<string | null>(null);
  const [geladen, setGeladen] = useState(false);
  const [format, setFormat] = useState<'pdf' | 'excel'>('pdf');

  const spalten = teilnehmerSpalten(e);
  const tabelle = useMemo(
    () => druckTabelle(art, e, liste, wahl, mitWarteliste, zaehlen),
    [art, e, liste, wahl, mitWarteliste, zaehlen],
  );
  // Dieselben Zahlen wie oben im Reiter.
  const { belegt: mitPlatz, wartend } = listenZahlen(e, liste);
  const titel = gemeinde ? `${gemeinde} · ${veranstaltung}` : veranstaltung;
  const [stand] = useState(() => `Stand ${datumUhrText(new Date())}`);

  // Wer während des Bauens umschaltet, bekommt das PDF zur NEUEN Wahl – das alte wird verworfen (`useLaden`).
  const gebaut = useLaden(
    () => listenPdf({ titel, liste: listenTitel, stand, ...tabelle }),
    [titel, stand, tabelle, listenTitel],
  ).stand;
  const pdf = gebaut.art === 'fertig' ? gebaut.daten : null;
  const excel = format === 'excel';
  const fehler = gebaut.art === 'fehler' && !excel ? gebaut.fehler.text : null;
  // „Heruntergeladen“ gilt nur für die Datei, die heruntergeladen wurde.
  useEffect(() => {
    setGeladen(false);
  }, [titel, stand, tabelle, listenTitel, format]);

  /** Spalten ändern: Wer Haken setzt, stellt frei zusammen – die Wahl springt auf „Frei zusammenstellen“. */
  const spaltenSetzen = (neu: (w: DruckWahl) => string[]) => {
    setWahl((w) => ({ ...w, spalten: neu(w) }));
    setAuswahl('frei');
  };
  const umschalten = (schluessel: string) =>
    spaltenSetzen((w) =>
      // In der Reihenfolge der Spalten, nicht der Klicks – so steht es auch auf dem Blatt.
      spalten
        .map((x) => x.schluessel)
        .filter((k) => (k === schluessel ? !w.spalten.includes(k) : w.spalten.includes(k))),
    );
  const waehlen = (neu: Auswahl) => {
    setAuswahl(neu);
    if (neu === 'teilnehmer') setWahl((w) => ({ ...w, spalten: gemerkt.spalten }));
    const x = ansichten.find((y) => `ansicht:${y.id}` === neu);
    if (x) setWahl((w) => ({ ...w, spalten: x.spalten }));
  };

  /** Die Wahl merken – ein Fehler dabei hält das Drucken nicht auf, er wird nur genannt. */
  function merken() {
    const gleich =
      wahl.sortierung === gemerkt.sortierung &&
      wahl.spalten.join('|') === gemerkt.spalten.join('|');
    // Die Spalten einer Ansicht gehören der Ansicht, nicht der Druck-Wahl der Veranstaltung.
    if (!darf || gleich || ansicht) return;
    setMerkFehler(null);
    aendereEinstellungen(id, (x) => ({ ...x, druck: wahl })).then(onGemerkt, (x: unknown) =>
      setMerkFehler(`Die Spaltenwahl ist nicht gemerkt: ${fehlerMeldung(x).text}`),
    );
  }

  const datei = druckDateiname(veranstaltung, listenTitel);
  // Die Excel-Datei ist sofort fertig, sie entsteht erst beim Tippen – das PDF muss vorher da sein (siehe oben).
  const blatt = () => druckExcel(e, tabelle, { liste: listenTitel, titel, stand });
  const bereit = excel || !!pdf;
  const sichtbar = angebot.filter((l) => l.passt || alleZeigen || l.art === auswahl);
  const listenKnopf = (id: Auswahl, text: string, eigene = false) => (
    <button
      key={id}
      type="button"
      className={s.filterChip}
      aria-pressed={id === auswahl}
      onClick={() => waehlen(id)}
    >
      {eigene && <span className={d.punkt} aria-hidden="true" />}
      {text}
    </button>
  );
  const hakenZeile = (x: { schluessel: string; titel: string }) => ({
    ...x,
    an: wahl.spalten.includes(x.schluessel),
  });

  return (
    <Sheet
      title="Druckliste"
      onClose={onClose}
      knoepfe={
        <>
          <FensterKnopf
            art="hell"
            disabled={!bereit}
            onClick={() => {
              if (excel) downloadExcel(blatt(), datei);
              else if (pdf) downloadPdf(pdf, datei);
              setGeladen(true);
              merken();
            }}
          >
            Herunterladen
          </FensterKnopf>
          <FensterKnopf
            disabled={!bereit}
            onClick={() => {
              if (excel) void shareExcel(blatt(), datei);
              else if (pdf) void sharePdf(pdf, datei);
              merken();
            }}
          >
            {bereit ? 'Teilen …' : 'PDF wird erstellt …'}
          </FensterKnopf>
        </>
      }
    >
      <p className={a.unterTitel}>{veranstaltung} · aus ChurchTools, Stand jetzt</p>
      {gefiltert && (
        <p className={a.hinweisBlau}>
          Nur, wer zu den Filtern der Tabelle passt: {gefiltert}. Für alle vorher die Filter
          entfernen.
        </p>
      )}
      <section className={a.teil}>
        <h3>Liste</h3>
        <div className={d.chips}>
          {sichtbar.map((l) => listenKnopf(l.art, l.titel))}
          {ansichten.map((x) => listenKnopf(`ansicht:${x.id}`, x.name, true))}
          {listenKnopf('frei', 'Frei zusammenstellen')}
          {sichtbar.length < angebot.length && (
            <button type="button" className={d.weitere} onClick={() => setAlleZeigen(true)}>
              ＋ weitere
            </button>
          )}
        </div>
        {ansichten.length > 0 && (
          <p className={a.leise}>Punkt = eine eigene Ansicht deines Teams.</p>
        )}
        {gewaehlt.hinweis && !ansicht && auswahl !== 'frei' && (
          <p className={a.hinweisBlau}>{gewaehlt.hinweis}</p>
        )}
      </section>
      <section className={a.teil}>
        <h3>Einstellungen</h3>
        <div className={d.zeile}>
          <span>Datei</span>
          <Segment
            value={format}
            options={[
              { value: 'pdf', label: 'PDF' },
              { value: 'excel', label: 'Excel' },
            ]}
            onChange={setFormat}
            ariaLabel="Datei"
          />
        </div>
        {wartend > 0 && (
          <div className={d.zeile}>
            <span>Wer</span>
            <Segment
              value={mitWarteliste ? 'alle' : 'platz'}
              options={[
                { value: 'platz', label: `Mit Platz (${mitPlatz})` },
                { value: 'alle', label: `Auch Warteliste (${mitPlatz + wartend})` },
              ]}
              onChange={(v) => setMitWarteliste(v === 'alle')}
              ariaLabel="Wer"
            />
          </div>
        )}
        {art === 'teilnehmer' && (
          <>
            <SpaltenHaken
              zweiSpaltig
              ueberschrift={`Spalten · ${wahl.spalten.length} gewählt`}
              gruppen={spaltenInGruppen(spalten.map(hakenZeile))}
              onWechsel={umschalten}
              onAlle={() => spaltenSetzen(() => spalten.map((x) => x.schluessel))}
              onKeine={() => spaltenSetzen(() => [])}
            />
            {kannZaehlen && (
              <button
                type="button"
                className={d.schalterZeile}
                aria-pressed={zaehlen}
                onClick={() => setZaehlenWahl(!zaehlen)}
              >
                <Schalter an={zaehlen} />
                <span>
                  <b>Unten zählen</b>
                  <small>
                    Je Auswahl-Spalte, wie oft jede Antwort vorkommt – zum Beispiel je
                    T-Shirt-Größe.
                  </small>
                </span>
              </button>
            )}
            {auswahl === 'frei' && onAlsAnsicht && (
              <div>
                <TextKnopf
                  disabled={wahl.spalten.length === 0}
                  onClick={() => onAlsAnsicht(wahl.spalten)}
                >
                  Als Ansicht merken …
                </TextKnopf>
              </div>
            )}
            <div className={d.zeile}>
              <span>Sortiert nach</span>
              <Segment<DruckSortierung>
                value={wahl.sortierung}
                options={[
                  { value: 'nachname', label: 'Nachname' },
                  { value: 'alter', label: 'Alter' },
                  { value: 'anmeldung', label: 'Anmeldung' },
                ]}
                onChange={(v) => setWahl((w) => ({ ...w, sortierung: v }))}
                ariaLabel="Sortiert nach"
              />
            </div>
          </>
        )}
      </section>
      <section className={a.teil}>
        <h3>Vorschau</h3>
        <div className={d.papier} aria-label="Vorschau">
          <div className={d.kopf}>
            <b>{titel}</b>
            <span>{listenTitel}</span>
          </div>
          {tabelle.oben && <p className={d.oben}>{tabelle.oben}</p>}
          <table>
            <thead>
              <tr>
                {/* Zwei Fragen können gleich heißen (Test-Instanz: zweimal „Anzahl“) – Schlüssel ist die Stelle. */}
                {tabelle.kopf.map((k, i) => (
                  <th key={i}>{k}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tabelle.zeilen.map((z, i) =>
                'abschnitt' in z ? (
                  <tr key={i} className={d.abschnitt}>
                    <td colSpan={tabelle.kopf.length}>{z.abschnitt}</td>
                  </tr>
                ) : (
                  <tr key={i}>
                    {z.zellen.map((t, j) => (
                      <td key={j}>{t}</td>
                    ))}
                  </tr>
                ),
              )}
            </tbody>
          </table>
          <p className={d.summe}>{tabelle.summe}</p>
          {tabelle.zaehlung?.map((z) => (
            <div key={z.titel} className={d.zaehlung}>
              <b>{z.titel}</b>
              <span>{z.zahlen.join(' · ')}</span>
            </div>
          ))}
          <div className={d.fuss}>
            <span>{stand}</span>
            <span>
              {pdf && !excel
                ? `${pdf.getNumberOfPages()} ${pdf.getNumberOfPages() === 1 ? 'Seite' : 'Seiten'}`
                : ''}
            </span>
          </div>
        </div>
        <p className={a.leise}>
          {excel
            ? 'Die Datei verlässt ChurchTools – nur weitergeben, was gebraucht wird, und nach der Veranstaltung löschen.'
            : 'Das PDF verlässt ChurchTools – nur drucken, was gebraucht wird, und nach der Veranstaltung wegwerfen.'}
        </p>
      </section>
      {(fehler || merkFehler) && (
        <p className={a.hinweisRot} role="alert">
          {fehler ?? merkFehler}
        </p>
      )}
      {geladen && (
        <p className={a.leise} role="status">
          Heruntergeladen
        </p>
      )}
    </Sheet>
  );
}
