import type { ComponentProps } from 'react';
import { useLaden, type Ladestand } from '@ui/ct/useLaden';
import { FehlerKasten } from '@ui/erweiterung/ErweiterungsSeite';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { Sheet } from '@ui/fenster/Sheet';
import { feldKandidaten } from '@shared/anmeldung/einteilungLesen';
import type { OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import { EinteilenFenster } from './EinteilenFenster';
import { EinteilungReiter } from './EinteilungReiter';
import { ctFelderLesen } from './formularFelder';
import { ladeMitglieder } from './mitglieder';
import s from './Startseite.module.scss';

/** **Der Bereich „Einteilung“** (H4) – über die Adresse auch erreichbar, wenn es (noch) keine gibt. */
export function EinteilungBereich({
  lage,
  darf,
  onEinteilen,
  onNochmal,
  ...rest
}: Omit<ComponentProps<typeof EinteilungReiter>, 'feld'> & {
  lage: Ladestand<{ feld: number | null }>;
  /** Darf einrichten – dann lässt sich hier eine Einteilung anfangen. */
  darf: boolean;
  onEinteilen: () => void;
  onNochmal: () => void;
}) {
  if (lage.art === 'fehler') return <FehlerKasten fehler={lage.fehler} onNochmal={onNochmal} />;
  if (lage.art !== 'fertig') return <p className={s.leise}>Wird geladen …</p>;
  if (lage.daten.feld !== null) return <EinteilungReiter {...rest} feld={lage.daten.feld} />;
  return (
    <>
      <p>Hier gibt es noch keine Einteilung in Gruppen.</p>
      {darf && (
        <div>
          <FensterKnopf onClick={onEinteilen}>Einteilen …</FensterKnopf>
        </div>
      )}
    </>
  );
}

/** Erst nachsehen, welche Felder sich übernehmen lassen, dann das Fenster „Einteilen“. */
export function EinteilenStart({
  id,
  e,
  onClose,
  onFertig,
}: {
  id: number;
  e: OeffentlicheEinstellungen;
  onClose: () => void;
  onFertig: (feld: number) => void;
}) {
  const { stand, neu } = useLaden(async () => {
    const [felder, mitglieder] = await Promise.all([ctFelderLesen(id), ladeMitglieder(id)]);
    return mitglieder ? feldKandidaten(e, felder, mitglieder, []) : [];
    // `e` nur beim Öffnen: Lädt die Seite dahinter neu, soll das Eingetippte stehen bleiben.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  if (stand.art === 'fertig')
    return (
      <EinteilenFenster
        veranstaltung={id}
        kandidaten={stand.daten}
        onClose={onClose}
        onFertig={onFertig}
      />
    );
  return (
    <Sheet title="Einteilen" onClose={onClose} knoepfe={null}>
      {stand.art === 'fehler' ? (
        <FehlerKasten fehler={stand.fehler} onNochmal={neu} />
      ) : (
        <p className={s.leise}>Wird geladen …</p>
      )}
    </Sheet>
  );
}
