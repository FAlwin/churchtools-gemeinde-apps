import { useEffect, useState } from 'react';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { Icon } from '@ui/icons/icons';
import { istCtBild, type AblageBild } from '@shared/website/bilder';
import type { BildRef } from '@shared/website/modell';
import { BildAnsicht } from './BildAnsicht';
import { BildWaehlen } from './BildWaehlen';
import { useBilder } from './bilderKontext';
import { Gruppe } from './Felder';
import styles from './Bilder.module.scss';

/** Die Wahl im Baustein: nur, was gespeichert wird (Kennung und Maße) – der Dateiname kommt immer aus der Liste der Ablage. */
const alsBildRef = (b: AblageBild): BildRef => b.bild;

/**
 * **Das Bildfeld im Baustein** (W4-2a, Entwurf w4-2-v1 Bild 1): Vorschaubild, Dateiname und Maße, „Ändern“ – oder, solange noch
 * kein echtes Bild gewählt ist (`'platzhalter'`), nur „Bild wählen“. Der Name steht **nicht** im Modell, er kommt aus der Liste der
 * Ablage; fehlt das Bild dort (gelöscht), steht ruhig „Bild nicht mehr in der Ablage“. Solange die Liste noch lädt oder sich
 * nicht lesen ließ, zeigt das Feld nur die Maße aus dem Baustein – kein Alarm wegen eines Netz-Schluckaufs.
 */
export function BildFeld({
  bild,
  onAendern,
  label = 'Bild',
}: {
  bild: BildRef;
  onAendern: (bild: BildRef) => void;
  label?: string;
}) {
  const { stand, anfordern } = useBilder();
  useEffect(() => {
    anfordern();
  }, [anfordern]);
  const [offen, setOffen] = useState(false);
  const echt = istCtBild(bild);
  const eintrag =
    echt && stand.art === 'fertig'
      ? stand.daten.bilder.find((b) => b.bild.id === bild.id)
      : undefined;
  const geladen = stand.art === 'fertig' && stand.daten.ablage !== null;
  const weg = echt && geladen && !eintrag;
  const masse = bild.breite && bild.hoehe ? `${bild.breite} × ${bild.hoehe}` : null;
  return (
    <Gruppe label={label}>
      <div className={styles.bildfeld}>
        {echt ? (
          <>
            <BildAnsicht bild={bild} breite={192} className={styles.vorschau} />
            <div className={styles.name}>
              {weg ? (
                <b>Bild nicht mehr in der Ablage</b>
              ) : (
                <>
                  <b>{eintrag?.name ?? 'Bild'}</b>
                  {masse}
                </>
              )}
            </div>
          </>
        ) : null}
        <FensterKnopf art="zweit" onClick={() => setOffen(true)}>
          {echt ? 'Ändern' : 'Bild wählen'}
        </FensterKnopf>
      </div>
      {offen && (
        <BildWaehlen
          gewaehlt={echt ? bild.id : null}
          onAbbrechen={() => setOffen(false)}
          onUebernehmen={([erstes]) => {
            setOffen(false);
            onAendern(alsBildRef(erstes));
          }}
        />
      )}
    </Gruppe>
  );
}

/** **„Bilder hinzufügen“ in der Galerie** (E-W37): Mehrfachwahl, alle gewählten kommen in der Reihenfolge der Wahl dazu. */
export function BilderHinzufuegen({
  platz,
  onHinzufuegen,
}: {
  platz: number;
  onHinzufuegen: (bilder: BildRef[]) => void;
}) {
  const [offen, setOffen] = useState(false);
  return (
    <>
      <FensterKnopf art="zweit" disabled={platz <= 0} onClick={() => setOffen(true)}>
        <Icon name="plus" size={16} />
        Bilder hinzufügen
      </FensterKnopf>
      {offen && (
        <BildWaehlen
          mehrfach
          platz={platz}
          onAbbrechen={() => setOffen(false)}
          onUebernehmen={(bilder) => {
            setOffen(false);
            onHinzufuegen(bilder.map(alsBildRef));
          }}
        />
      )}
    </>
  );
}
