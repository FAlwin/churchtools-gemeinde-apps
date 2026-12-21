import { Toast } from './Toast';

/**
 * Der Hinweis nach „Ablauf ändern“ am Original (Fund 1, 21.12.2026): Die neue Version ist leer, die Anmerkungen liegen
 * am Original. **Er bleibt stehen, bis er beantwortet ist** (Alwin, 21.12.2026 – ein Hinweis, der nach sechs Sekunden
 * von selbst verschwindet, ist hier zu schnell weg): „Übernehmen …“ öffnet die Rückfrage, „Schließen“ lässt alles, wie es
 * ist. Deshalb nicht über `showToast` (läuft ab), sondern wie `ZurueckVorschlag` als eigener `Toast`.
 */
export function AnmerkungenAmOriginal({
  meldung,
  onUebernehmen,
  onSchliessen,
}: {
  /** Die Meldung des Speicherns („Version „…“ mit eigenem Ablauf angelegt.“). */
  meldung: string;
  onUebernehmen: () => void;
  onSchliessen: () => void;
}) {
  return (
    <Toast
      message={`${meldung} Deine Anmerkungen liegen am Original.`}
      nebenAktion={{ label: 'Schließen', onClick: onSchliessen }}
      aktion={{ label: 'Übernehmen …', onClick: onUebernehmen }}
    />
  );
}
