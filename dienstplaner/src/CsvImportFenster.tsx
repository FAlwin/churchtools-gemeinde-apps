import { useRef, useState, type ReactNode } from 'react';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { Sheet } from '@ui/fenster/Sheet';
import { Segment } from '@ui/bedienung/Segment';
import { FehlerKasten } from '@ui/erweiterung/ErweiterungsSeite';
import { LaufStand } from '@ui/einrichtung/LaufStand';
import { einrichtungsMeldung } from '@ui/einrichtung/meldung';
import { useLauf } from '@ui/einrichtung/useLauf';
import { useLaden } from '@ui/ct/useLaden';
import type { Fehlermeldung } from '@ui/ct/fehlerMeldung';
import { Angehalten } from '@shared/ct/lauf';
import {
  auftraegeAus,
  importPruefen,
  KEINE_WAHL,
  werUndWann,
  type ImportWahl,
  type PruefAngaben,
} from '@shared/dienstplan/csvImportPruefen';
import type { SchubladenStand } from '@shared/dienstplan/entwuerfe';
import { spanneLang } from '@shared/dienstplan/planBlatt';
import { gruppenName } from '@shared/dienstplan/plan';
import type { CsvImportAnschluss } from './csvImportAnschluss';
import { dateiLesen, type CsvDatei } from './csvImportDatei';
import { CsvImportFertig, type CsvImportAusgang } from './CsvImportFertig';
import { CsvImportPruefen } from './CsvImportPruefen';
import { CsvImportSpalten } from './CsvImportSpalten';
import { spaltenAus, zuordnungAus, type SpaltenEntwurf } from './csvSpaltenEntwurf';
import { useCsvDaten, type CsvQuelle } from './useCsvDaten';
import styles from './CsvImport.module.scss';

export interface CsvImportDaten extends CsvQuelle {
  anschluss: CsvImportAnschluss;
}

type Schritt = 'datei' | 'pruefen' | 'schreibt' | 'fertig';
const SCHRITTE = ['1 Datei', '2 Prüfen', '3 Fertig'];
const NUMMER: Record<Schritt, number> = { datei: 0, pruefen: 1, schreibt: 1, fertig: 2 };

const anzahl = (n: number) => `${n} ${n === 1 ? 'Antwort' : 'Antworten'}`;

/** Warum in die Ablage der Dienstgruppe nichts geschrieben werden kann – vor dem Übernehmen gesagt. */
function ablageSatz(stand: SchubladenStand, name: string): Fehlermeldung | null {
  if (stand === 'bereit') return null;
  return {
    text:
      stand === 'nur-lesen'
        ? `Du darfst die Antworten von „${name}“ nur ansehen. Zum Einlesen brauchst du das Recht, sie zu ändern.`
        : `Der Speicher der Antworten für „${name}“ ist nicht eingerichtet oder nicht für dich freigegeben.`,
    nochmal: false,
  };
}

/**
 * **„Aus CSV einlesen“** (Scheibe Z4, Entwurf A): Datei wählen → prüfen → fertig. Gelesen und verglichen wird auf dem Gerät,
 * geschrieben erst nach „übernehmen“ (`shared/dienstplan/csvImportSchreiben.ts`).
 */
export function CsvImportFenster({
  onClose,
  anschluss,
  ...quelle
}: CsvImportDaten & { onClose: () => void }) {
  const { plan, gruppen, heute } = quelle;
  const [gruppenWahl, setGruppenWahl] = useState(
    gruppen.length === 1 ? String(gruppen[0].gruppe?.id) : '',
  );
  const [schritt, setSchritt] = useState<Schritt>('datei');
  const [dateiFehler, setDateiFehler] = useState<string | null>(null);
  const [datei, setDatei] = useState<CsvDatei | null>(null);
  const [spalten, setSpalten] = useState<SpaltenEntwurf | null>(null);
  const [wahl, setWahl] = useState<ImportWahl>(KEINE_WAHL);
  // Festgehalten: Danach lädt „Planen“ neu, und die Prüfung hier rechnete schon mit dem neuen Stand.
  const [ausgang, setAusgang] = useState<CsvImportAusgang | null>(null);
  const [schreibFehler, setSchreibFehler] = useState<string | null>(null);
  const feld = useRef<HTMLInputElement>(null);
  const lauf = useLauf();

  const gruppe = gruppen.find((g) => String(g.gruppe?.id) === gruppenWahl);
  const name = gruppe ? gruppenName(gruppe) : '';
  const csv = useCsvDaten({
    ...quelle,
    gruppe,
    spalten: plan.spalten.map((_, i) => i),
    ladeAntworten: anschluss.ladeAntworten,
  });
  const gruppeId = gruppe?.gruppe?.id;
  const { ablageStand } = anschluss;
  const ablage = useLaden<SchubladenStand>(
    () => (gruppeId === undefined ? null : ablageStand({ id: gruppeId, name })),
    [ablageStand, gruppeId, name],
  );
  const laedt = csv.laedt || ablage.stand.art === 'laedt';
  const sperre: Fehlermeldung | null =
    csv.sperre ??
    (ablage.stand.art === 'fehler'
      ? ablage.stand.fehler
      : ablage.stand.art === 'fertig'
        ? ablageSatz(ablage.stand.daten, name)
        : null);

  const zuordnung = datei && spalten ? zuordnungAus(spalten) : null;
  const angaben: PruefAngaben | null =
    datei && zuordnung && gruppe && csv.tabelle && !laedt && !sperre
      ? {
          kopf: datei.kopf,
          zeilen: datei.zeilen,
          zuordnung,
          termine: plan.spalten,
          stand: csv.tabelle,
          heute,
          nurAbwesend: csv.nurAbwesend,
          darfAbwesenheiten: anschluss.darfAbwesenheiten,
          gruppe,
          daten: csv.daten,
        }
      : null;
  const pruefung = angaben && schritt === 'pruefen' ? importPruefen(angaben, wahl) : null;
  const auftraege = pruefung ? auftraegeAus(pruefung.eintraege, plan.spalten, csv.antworten) : [];

  const gewaehlt = async (f: File | undefined) => {
    if (!f) return;
    const r = await dateiLesen(f);
    if (!r.ok) {
      setDateiFehler(r.text);
      return;
    }
    setDateiFehler(null);
    setDatei(r.datei);
    setSpalten(spaltenAus(r.datei.kopf));
    setWahl(KEINE_WAHL);
    setSchreibFehler(null);
    setSchritt('pruefen');
  };

  const uebernehmen = async () => {
    if (gruppeId === undefined || !pruefung || !angaben) return;
    const wer = auftraege.map(({ personId, termin }) =>
      werUndWann(
        { personId, terminId: termin.id, nameText: '', terminText: '', zeilen: [] },
        angaben,
      ),
    );
    const vorherNicht = pruefung.eintraege.filter((e) => e.art === 'nicht').length;
    setSchreibFehler(null);
    setSchritt('schreibt');
    try {
      const ergebnis = await anschluss.schreiben(gruppeId, auftraege, lauf.starten());
      setAusgang({ ergebnis, wer, vorherNicht });
      setSchritt('fertig');
    } catch (e) {
      setSchreibFehler(
        `Es wurde nichts übernommen. ${e instanceof Angehalten ? 'Du hast angehalten.' : einrichtungsMeldung(e).text}`,
      );
      setSchritt('pruefen');
    }
  };

  const zeitraum = plan.spalten.length
    ? spanneLang(plan.spalten[0].tag, plan.spalten[plan.spalten.length - 1].tag)
    : '';
  const waehlbar = !!gruppe && !sperre && csv.tabelle?.personen.length !== 0;
  const knoepfe: Record<Schritt, ReactNode> = {
    // „Datei wählen …“ steht im Fenster, unten nur „Abbrechen“.
    datei: <></>,
    pruefen: (
      <FensterKnopf disabled={auftraege.length === 0} onClick={() => void uebernehmen()}>
        {`${anzahl(auftraege.length)} übernehmen`}
      </FensterKnopf>
    ),
    schreibt: <FensterKnopf disabled>Wird übernommen …</FensterKnopf>,
    fertig: <FensterKnopf onClick={onClose}>Fertig</FensterKnopf>,
  };

  return (
    <Sheet
      title={name ? `Antworten einlesen · ${name}` : 'Antworten einlesen'}
      onClose={onClose}
      // Ein Tipp daneben oder Escape soll die ausgesuchten Namen und Termine nicht verwerfen.
      onHintergrund={schritt === 'pruefen' ? () => {} : onClose}
      mittel
      beschaeftigt={schritt === 'schreibt'}
      cancelLabel={schritt === 'datei' ? 'Abbrechen' : null}
      links={
        schritt === 'pruefen' ? (
          <FensterKnopf art="zweit" onClick={() => setSchritt('datei')}>
            Andere Datei
          </FensterKnopf>
        ) : undefined
      }
      knoepfe={knoepfe[schritt]}
    >
      <div className={styles.inhalt}>
        <ol className={styles.weg}>
          {SCHRITTE.map((t, i) => (
            <li
              key={t}
              className={i <= NUMMER[schritt] ? styles.an : undefined}
              aria-current={i === NUMMER[schritt] ? 'step' : undefined}
            >
              {t}
            </li>
          ))}
        </ol>

        {schritt === 'datei' && (
          <>
            {dateiFehler ? (
              <div className={styles.fehler} role="alert">
                <b>Es wurde nichts eingelesen.</b> {dateiFehler}
              </div>
            ) : (
              <p>
                Wähle die Datei. Danach siehst du, was übernommen wird. Erst dann wird etwas
                gespeichert.
              </p>
            )}
            {gruppen.length > 1 && (
              <>
                <h3>Dienstgruppe</h3>
                <Segment<string>
                  className={styles.gruppen}
                  ariaLabel="Dienstgruppe"
                  value={gruppenWahl}
                  options={gruppen.map((g) => ({
                    value: String(g.gruppe?.id),
                    label: gruppenName(g),
                  }))}
                  onChange={setGruppenWahl}
                />
                {!gruppe && <p className={styles.leise}>Wähle eine Dienstgruppe.</p>}
              </>
            )}
            <div
              className={styles.ablage}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (waehlbar) void gewaehlt(e.dataTransfer.files[0]);
              }}
            >
              <b>CSV-Datei mit Antworten</b>
              <span className={styles.leise}>
                Aus Excel, Numbers oder dem Export von hier. Die Datei bleibt auf deinem Gerät.
              </span>
              <FensterKnopf disabled={!waehlbar} onClick={() => feld.current?.click()}>
                Datei wählen …
              </FensterKnopf>
            </div>
            <input
              ref={feld}
              type="file"
              accept=".csv,.txt,text/csv,text/plain"
              aria-label="CSV-Datei"
              hidden
              onChange={(e) => {
                void gewaehlt(e.target.files?.[0]);
                // Sonst meldete dieselbe, inzwischen korrigierte Datei beim zweiten Mal nichts.
                e.target.value = '';
              }}
            />
          </>
        )}

        {schritt !== 'fertig' && sperre && (
          <FehlerKasten
            fehler={sperre}
            onNochmal={() => {
              csv.neuLaden();
              ablage.neu();
            }}
          />
        )}
        {schritt !== 'fertig' && csv.tabelle?.personen.length === 0 && (
          <p className={styles.leise}>Diese Dienstgruppe hat keine Mitglieder.</p>
        )}

        {schritt === 'pruefen' && datei && spalten && (
          <>
            {laedt && <p className={styles.leise}>Die heutigen Antworten werden geladen …</p>}
            {schreibFehler && (
              <div className={styles.fehler} role="alert">
                {schreibFehler}
              </div>
            )}
            {pruefung && angaben && (
              <CsvImportPruefen
                pruefung={pruefung}
                angaben={angaben}
                wahl={wahl}
                onWahl={setWahl}
                zeitraum={zeitraum}
                abwesenheitenFehlen={csv.abwesenheitenFehlen}
              />
            )}
            <CsvImportSpalten
              datei={datei}
              spalten={spalten}
              erkannt={zuordnung !== null}
              onAendern={(neu) => {
                setSpalten(neu);
                setWahl(KEINE_WAHL);
              }}
            />
          </>
        )}
        {schritt === 'schreibt' && (
          <LaufStand
            anzeige={lauf.anzeige}
            text={lauf.anzeige.fortschritt ? 'Wird übernommen, Person' : 'Wird übernommen …'}
            onAnhalten={lauf.anhalten}
          />
        )}
        {schritt === 'fertig' && ausgang && <CsvImportFertig {...ausgang} />}
      </div>
    </Sheet>
  );
}
