import { useEffect, useState, useSyncExternalStore } from 'react';
import { Toast } from './Toast';
import {
  vorschlagAbonnieren,
  vorschlagBeantworten,
  vorschlagOffen,
} from '../utils/zurueckVorschlag';

/** So lange steht die Bestätigung nach „Einschalten“. */
const BESTAETIGUNG_MS = 4000;

/**
 * Der Vorschlag „Schneller zurück“ (21.12.2026) – unten als dunkler Hinweis, dort wo man nach „← Ablauf“ bzw.
 * „← Lieder“ landet. Er bleibt stehen, bis er beantwortet ist; Regeln in `utils/zurueckVorschlag.ts`.
 */
export function ZurueckVorschlag() {
  const offen = useSyncExternalStore(vorschlagAbonnieren, vorschlagOffen, vorschlagOffen);
  const [bestaetigt, setBestaetigt] = useState(false);

  useEffect(() => {
    if (!bestaetigt) return;
    const t = setTimeout(() => setBestaetigt(false), BESTAETIGUNG_MS);
    return () => clearTimeout(t);
  }, [bestaetigt]);

  if (bestaetigt) {
    return (
      <Toast message="Eingeschaltet. Ändern kannst du das unter Einstellungen › Während des Spielens." />
    );
  }
  if (!offen) return null;
  return (
    <Toast
      message={
        <>
          <strong>Schneller zurück:</strong> Zweimal schnell in die Mitte des Liedblatts tippen
          schließt es.
        </>
      }
      nebenAktion={{ label: 'Nein danke', onClick: () => vorschlagBeantworten(false) }}
      aktion={{
        label: 'Einschalten',
        onClick: () => {
          vorschlagBeantworten(true);
          setBestaetigt(true);
        },
      }}
    />
  );
}
