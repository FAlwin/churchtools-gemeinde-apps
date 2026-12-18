import { SchalterKnopf } from '@ui/bedienung/SchalterKnopf';
import { RUECKBLICK_SPALTEN, type MeineAnzeige } from './meineAnzeige';
import { Erklaerung, type ErklaerungPunkt } from './Erklaerung';
import karten from './EinstellungenKarten.module.scss';

/**
 * Die Schalter von „Meine Anzeige“ – Wortlaut aus dem abgenommenen Entwurf `live-2.html`, Abschnitt 8, seit EO-3 nach **Ort**
 * sortiert (Entwurf `einstellungen-ordnung.html`): erst die Live-Ansicht, dann der Ablauf, dann der Termin. Die zwei Spalten
 * gehören zum Rückblick und stehen eingerückt darunter.
 */
const SCHALTER: { feld: keyof MeineAnzeige; label: string; ort?: string }[] = [
  { feld: 'minutenKnoepfe', label: '„−1 / +1 Min“', ort: 'Live-Ansicht' },
  { feld: 'infosMeinerGruppen', label: 'Infos meiner Dienstgruppen', ort: 'Live-Ansicht' },
  { feld: 'schnittBeimPlanen', label: 'Durchschnitt beim Bearbeiten', ort: 'Ablauf' },
  { feld: 'rueckblick', label: 'Rückblick', ort: 'Termin' },
  { feld: 'spalteSchnitt', label: 'Spalte „Ø bisher“' },
  { feld: 'spalteAbweichung', label: 'Spalte „±“' },
];

const ERKLAERUNG: readonly ErklaerungPunkt[] = [
  {
    wort: 'Gilt für',
    text: 'dich, auf allen deinen Geräten. Andere sehen weiter ihre eigene Anzeige.',
  },
  { wort: 'Speichern', text: 'Ein Schalter wirkt sofort, ohne „Speichern“.' },
];

/**
 * **Bereich „Meine Anzeige“** (L4-5, A15; kompakt seit EO-3): eine Karte mit einem Schalter je Zeile, nach Ort sortiert, mit
 * dem Ort als Unterzeile. Die Schalter wirken sofort und zählen nie als Änderung der Seite. Die zwei Spalten sind gesperrt
 * (ausgegraut, ihr Wert bleibt), solange der Rückblick aus ist – `RUECKBLICK_SPALTEN`, dieselbe Regel wie in der Übersicht.
 * Der Hinweis, dass der Abgleich mit ChurchTools aussteht, bleibt offen.
 */
export function MeineAnzeigeAbschnitt({
  anzeige,
  setzen,
  abgleichFehler,
}: {
  anzeige: MeineAnzeige;
  setzen: (teil: Partial<MeineAnzeige>) => void;
  abgleichFehler: boolean;
}) {
  return (
    <>
      <div className={karten.karte}>
        {SCHALTER.map((sch) => {
          const spalte = RUECKBLICK_SPALTEN.includes(sch.feld);
          return (
            <div
              key={sch.feld}
              className={`${karten.schalterZeile}${spalte ? ` ${karten.ein}` : ''}`}
            >
              <SchalterKnopf
                an={anzeige[sch.feld]}
                // Die zwei Spalten gehören zum Rückblick: Ist er aus, sind sie ausgegraut (ihr Wert bleibt erhalten).
                disabled={spalte && !anzeige.rueckblick}
                onClick={() => setzen({ [sch.feld]: !anzeige[sch.feld] })}
              >
                <span className={karten.lab}>
                  {sch.label}
                  {sch.ort && <small>{sch.ort}</small>}
                </span>
              </SchalterKnopf>
            </div>
          );
        })}
      </div>
      {abgleichFehler && (
        <p className={karten.leise} role="status">
          Noch nicht in ChurchTools gespeichert – deine Auswahl gilt vorerst nur auf diesem Gerät
          und wird nachgeholt.
        </p>
      )}
      <Erklaerung punkte={ERKLAERUNG} />
    </>
  );
}
