import { useState } from 'react';
import type { Absence, AbsenceReason, NeueAbsence } from '@shared/types/index';
import { FensterKnopf } from '../fenster/FensterKnopf';
import { Sheet } from '../fenster/Sheet';
import { anzahlTage } from '@shared/ct/wochen';
import { SCHNELLWAHL, schnellwahlZeitraum, type SchnellwahlId } from './schnellwahl';
import { zeitraumKurz } from './absenceDatum';
import styles from './Abwesenheiten.module.scss';

/** Was das Fenster gerade tut: neu eintragen (mit Starttag) oder einen eigenen Eintrag ändern. */
export type Entwurf = { art: 'neu'; tag: string } | { art: 'aendern'; absence: Absence };

interface AbsenceSheetProps {
  entwurf: Entwurf;
  heute: string;
  laeuft: boolean;
  loeschtGerade: boolean;
  /** Gründe der Gemeinde aus ChurchTools; leer, solange sie laden oder nicht abrufbar sind. */
  gruende: AbsenceReason[];
  /** Vorbelegter Grund beim Anlegen: der vom Server als `standard` gekennzeichnete. */
  standardGrund?: number | null;
  /**
   * Vergangene Einträge (Seite „Einträge → Früher", 19.09.2026) sind **nur zum Ansehen**: Was war,
   * wird nicht rückwirkend geändert – die Felder sind gesperrt, Speichern und Löschen fehlen.
   */
  nurLesen?: boolean;
  onClose: () => void;
  /**
   * Das Fenster liegt über einem anderen („Alle Einträge …“ im Dienstplaner): „‹“ und „Abbrechen“ führen dorthin zurück, das X
   * (`onClose`) schließt beide – die Fensterregel (`docs/entwicklung/design-system.md`). Ohne: wie bisher.
   */
  zurueck?: () => void;
  onSubmit: (neu: NeueAbsence) => void;
  onDelete: (a: Absence) => void;
}

/**
 * Ein Fenster für beides: **eintragen** und **ändern** (#177, nach Alwins Durchklick am 05.09.2026).
 *
 * Vorher brauchte ein Urlaub vier Schritte – Tag antippen, zweiten Tag antippen, Leiste unten,
 * Fenster. Jetzt öffnet ein Knopf dieses Fenster: oben **Schnellwahl** für die üblichen Fälle,
 * darunter Von–Bis zum Feinjustieren. Beim Ändern stehen die Werte des Eintrags drin und unten gibt
 * es **Löschen** – der Weg, den die frühere Papierkorb-Zeile allein nicht bot.
 */
export function AbsenceSheet({
  entwurf,
  heute,
  laeuft,
  loeschtGerade,
  gruende,
  standardGrund = null,
  nurLesen = false,
  onClose,
  zurueck,
  onSubmit,
  onDelete,
}: AbsenceSheetProps) {
  const start = entwurf.art === 'neu' ? entwurf.tag : entwurf.absence.startDate;
  const [von, setVon] = useState(start);
  const [bis, setBis] = useState(entwurf.art === 'neu' ? entwurf.tag : entwurf.absence.endDate);
  const [kommentar, setKommentar] = useState(
    entwurf.art === 'aendern' ? entwurf.absence.comment : '',
  );
  const [wahl, setWahl] = useState<SchnellwahlId | null>(entwurf.art === 'neu' ? 'tag' : null);
  /**
   * Der Grund kommt aus ChurchTools (Wunsch Alwin, 05.09.2026: „man kann da Gründe einstellen") –
   * beim Ändern der des Eintrags, beim Anlegen der Standard. `null` heißt „nicht angefasst": Dann
   * entscheidet der Server, und ein Urlaub bleibt Urlaub, selbst wenn die Liste gerade fehlt.
   */
  const [grund, setGrund] = useState<number | null>(
    entwurf.art === 'aendern' ? entwurf.absence.reasonId : standardGrund,
  );
  const [loeschFrage, setLoeschFrage] = useState(false);
  const ungueltig = !von || !bis || bis < von;

  const schnellwahl = (id: SchnellwahlId): void => {
    const z = schnellwahlZeitraum(id, entwurf.art === 'neu' ? entwurf.tag : von);
    setWahl(id);
    setVon(z.startDate);
    setBis(z.endDate);
  };

  const tage = ungueltig ? 0 : anzahlTage(von, bis);

  return (
    <Sheet
      title={
        entwurf.art === 'neu'
          ? 'Zeitraum eintragen'
          : nurLesen
            ? 'Vergangene Abwesenheit'
            : 'Abwesenheit ändern'
      }
      onClose={onClose}
      zurueck={zurueck}
      onAbbrechen={zurueck}
      cancelLabel={nurLesen ? 'Schließen' : 'Abbrechen'}
      knoepfe={
        nurLesen ? null : (
          <FensterKnopf
            disabled={ungueltig || laeuft}
            onClick={() =>
              onSubmit({
                startDate: von,
                endDate: bis,
                comment: kommentar.trim() || undefined,
                reasonId: grund ?? undefined,
              })
            }
          >
            {laeuft
              ? 'Wird gespeichert …'
              : entwurf.art === 'neu'
                ? `Eintragen${tage > 1 ? ` (${tage} Tage)` : ''}`
                : 'Speichern'}
          </FensterKnopf>
        )
      }
    >
      {/* Schnellauswahl nur beim Eintragen: Ein bestehender Eintrag hat schon seinen Zeitraum. */}
      {entwurf.art === 'neu' && (
        <div className={styles.chips} role="group" aria-label="Schnellauswahl">
          {SCHNELLWAHL.map((s) => (
            <button
              key={s.id}
              className={`${styles.chip}${wahl === s.id ? ' ' + styles.chipAn : ''}`}
              onClick={() => schnellwahl(s.id)}
            >
              {s.label}
            </button>
          ))}
        </div>
      )}

      <div className={styles.zwei}>
        <div className={styles.feld}>
          <label htmlFor="verf-von">Von</label>
          <input
            id="verf-von"
            type="date"
            value={von}
            min={nurLesen ? undefined : heute}
            disabled={nurLesen}
            onChange={(e) => {
              setVon(e.target.value);
              setWahl(null);
              if (bis < e.target.value) setBis(e.target.value);
            }}
          />
        </div>
        <div className={styles.feld}>
          <label htmlFor="verf-bis">Bis</label>
          <input
            id="verf-bis"
            type="date"
            value={bis}
            min={von}
            disabled={nurLesen}
            onChange={(e) => {
              setBis(e.target.value);
              setWahl(null);
            }}
          />
        </div>
      </div>

      <div className={styles.feld}>
        <label htmlFor="verf-kommentar">Kommentar (optional)</label>
        <input
          id="verf-kommentar"
          type="text"
          maxLength={200}
          placeholder="z. B. Urlaub, Dienstreise"
          value={kommentar}
          disabled={nurLesen}
          onChange={(e) => setKommentar(e.target.value)}
        />
      </div>

      {gruende.length > 0 && (
        <div className={styles.feld}>
          <label htmlFor="verf-grund">Grund</label>
          <select
            id="verf-grund"
            value={grund ?? ''}
            disabled={nurLesen}
            onChange={(e) => setGrund(e.target.value ? Number(e.target.value) : null)}
          >
            {gruende.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {ungueltig && von && bis && (
        <div className={styles.fehler}>Das Ende liegt vor dem Anfang.</div>
      )}

      {nurLesen && (
        <p className={styles.frageText}>Liegt in der Vergangenheit – nur zum Ansehen.</p>
      )}

      {entwurf.art === 'aendern' &&
        !nurLesen &&
        /**
         * **Löschen fragt immer nach** (Alwin 04.11.2026, Dienstplaner E7-2): Seit es kein Kennzeichen mehr gibt, sieht
         * jeder Eintrag aus wie in ChurchTools gemacht – und ein gelöschter Urlaub ist weg. Bis dahin fragte nur ein
         * Eintrag ohne „[Musikteam]“ nach.
         */
        (loeschFrage ? (
          <div className={styles.loeschFrage}>
            <p>
              <b>Abwesenheit löschen?</b> {entwurf.absence.reason ?? 'Abwesend'}{' '}
              {zeitraumKurz(entwurf.absence, heute)} – der Eintrag verschwindet auch in ChurchTools.
            </p>
            <div className={styles.zwei}>
              <button className={styles.behalten} onClick={() => setLoeschFrage(false)}>
                Behalten
              </button>
              <button
                className={styles.loeschenWide}
                disabled={loeschtGerade}
                onClick={() => onDelete(entwurf.absence)}
              >
                {loeschtGerade ? 'Wird gelöscht …' : 'Ja, löschen'}
              </button>
            </div>
          </div>
        ) : (
          <button
            className={styles.loeschenWide}
            disabled={loeschtGerade}
            onClick={() => setLoeschFrage(true)}
          >
            {loeschtGerade ? 'Wird gelöscht …' : 'Löschen'}
          </button>
        ))}
    </Sheet>
  );
}
