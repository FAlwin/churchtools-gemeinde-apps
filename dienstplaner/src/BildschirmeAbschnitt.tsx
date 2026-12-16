import { lazy, Suspense, useState } from 'react';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import type { InfoGruppe } from '@shared/types/index';
import styles from './BildschirmeAbschnitt.module.scss';

// Das Fenster samt Vorschau (Bühnen-Fläche, Demo-Daten) wird erst beim Öffnen geladen.
const BildschirmEinrichten = lazy(() =>
  import('./BildschirmEinrichten').then((m) => ({ default: m.BildschirmEinrichten })),
);

/**
 * **Bereich „Bildschirme“ der Einstellungen** (A17-4b, seit EO-1 eine Unterseite; Entwurf `a17-4b-buehne-ablauf.html`): die Adresse für ProPresenter,
 * einen Infoscreen oder einen Monitor am Bühnenrand zusammenstellen. **Gespeichert wird nichts** – jeder Bildschirm zeigt, was
 * in seiner Adresse steht; das Konto „Bühne“ bleibt nur lesend. Nur für Planer (das entscheidet der Aufrufer) und immer da,
 * unabhängig davon, ob sich eine ProPresenter-Brücke meldet.
 */
export function BildschirmeAbschnitt({ gruppen }: { gruppen: readonly InfoGruppe[] }) {
  const [offen, setOffen] = useState(false);
  return (
    <>
      <p className={styles.leise}>
        Eine Adresse für ProPresenter, einen Infoscreen oder einen Monitor am Bühnenrand – jeder
        Bildschirm zeigt, was in seiner Adresse steht.
      </p>
      <FensterKnopf art="zweit" onClick={() => setOffen(true)}>
        Adresse zusammenstellen …
      </FensterKnopf>
      {offen && (
        <Suspense fallback={null}>
          <BildschirmEinrichten gruppen={gruppen} onClose={() => setOffen(false)} />
        </Suspense>
      )}
    </>
  );
}
