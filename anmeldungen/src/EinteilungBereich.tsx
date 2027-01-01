import { useState, type ComponentProps } from 'react';
import { useLaden, type Ladestand } from '@ui/ct/useLaden';
import { FehlerKasten } from '@ui/erweiterung/ErweiterungsSeite';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { Sheet } from '@ui/fenster/Sheet';
import { feldKandidaten } from '@shared/anmeldung/einteilungLesen';
import type { OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import { EinteilenFenster } from './EinteilenFenster';
import { wahlLesen, wahlMerken } from './einteilungGemerkt';
import { EinteilungReiter } from './EinteilungReiter';
import type { EinteilungsFeld } from './einteilungsFeld';
import { ctFelderLesen } from './formularFelder';
import { ladeMitglieder } from './mitglieder';
import s from './Startseite.module.scss';

/** **Der Bereich „Einteilung“** (H4) – über die Adresse auch erreichbar, wenn es (noch) keine gibt. */
export function EinteilungBereich({
  lage,
  darf,
  onEinteilen,
  onNeu,
  ...rest
}: Omit<
  ComponentProps<typeof EinteilungReiter>,
  'feld' | 'einteilungen' | 'onWechsel' | 'onWeitere'
> & {
  lage: Ladestand<EinteilungsFeld[]>;
  /** Darf einrichten – dann lässt sich hier eine Einteilung anfangen. */
  darf: boolean;
  onEinteilen: () => void;
  /** Die Einteilungen neu lesen. */
  onNeu: () => void;
}) {
  const { veranstaltung, e, onGespeichert } = rest;
  const [gewaehlt, setGewaehlt] = useState(() => wahlLesen(veranstaltung));
  const [weitere, setWeitere] = useState(false);
  const waehlen = (feld: number) => {
    wahlMerken(veranstaltung, feld);
    setGewaehlt(feld);
  };

  if (lage.art === 'fehler') return <FehlerKasten fehler={lage.fehler} onNochmal={onNeu} />;
  if (lage.art !== 'fertig') return <p className={s.leise}>Wird geladen …</p>;
  const alle = lage.daten;
  if (alle.length) {
    // Die gewählte kann in ChurchTools gelöscht sein – dann die erste.
    const { feld } = alle.find((x) => x.feld === gewaehlt) ?? alle[0];
    return (
      <>
        <EinteilungReiter
          {...rest}
          // Jede Einteilung mit eigenem Zustand: Auswahl, Suche und Meldungen gehören zu ihr.
          key={feld}
          feld={feld}
          einteilungen={alle}
          onWechsel={waehlen}
          onWeitere={darf ? () => setWeitere(true) : undefined}
        />
        {weitere && (
          <EinteilenStart
            id={veranstaltung}
            e={e}
            schon={alle.map((x) => x.feld)}
            onClose={() => setWeitere(false)}
            onFertig={(neu) => {
              setWeitere(false);
              waehlen(neu);
              onNeu();
              onGespeichert();
            }}
          />
        )}
      </>
    );
  }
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
  schon = [],
  onClose,
  onFertig,
}: {
  id: number;
  e: OeffentlicheEinstellungen;
  /** Felder, an denen schon eine Einteilung hängt. */
  schon?: number[];
  onClose: () => void;
  onFertig: (feld: number) => void;
}) {
  const { stand, neu } = useLaden(async () => {
    const [felder, mitglieder] = await Promise.all([ctFelderLesen(id), ladeMitglieder(id)]);
    return mitglieder ? feldKandidaten(e, felder, mitglieder, schon) : [];
    // `e` und `schon` nur beim Öffnen: Lädt die Seite dahinter neu, soll das Eingetippte stehen bleiben.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  if (stand.art === 'fertig')
    return (
      <EinteilenFenster
        veranstaltung={id}
        kandidaten={stand.daten}
        weitere={schon.length > 0}
        onClose={onClose}
        onFertig={onFertig}
      />
    );
  return (
    <Sheet
      title={schon.length ? 'Weitere Einteilung' : 'Einteilen'}
      onClose={onClose}
      knoepfe={null}
    >
      {stand.art === 'fehler' ? (
        <FehlerKasten fehler={stand.fehler} onNochmal={neu} />
      ) : (
        <p className={s.leise}>Wird geladen …</p>
      )}
    </Sheet>
  );
}
