import felder from './Fensterfelder.module.scss';

/**
 * **Das Feld „Gruppe“ in den Fenstern der Protokolle – EINE Stelle** (W18, 07.12.2026): Neues Protokoll, Neue Sitzung,
 * Protokoll nachtragen, Punkt vorschlagen, To-Do und Reihe wählen ihre Gruppe damit. Vorher stand dieselbe Auswahl fünfmal
 * im Quelltext. Was nach dem Wechsel passiert (Zuständige aussortieren, „Für“ neu vorbelegen), bleibt beim Fenster
 * (`onWahl`).
 */
export function GruppeFeld({
  gruppen,
  wert,
  gesperrt = false,
  onWahl,
}: {
  gruppen: readonly { id: number; name: string }[];
  /** Die gewählte Gruppe. */
  wert: number | undefined;
  gesperrt?: boolean;
  onWahl: (gruppe: number) => void;
}) {
  return (
    <label className={felder.feld}>
      <span>Gruppe</span>
      <select
        className={felder.eingabe}
        value={wert}
        disabled={gesperrt}
        onChange={(e) => onWahl(Number(e.target.value))}
      >
        {gruppen.map((g) => (
          <option key={g.id} value={g.id}>
            {g.name}
          </option>
        ))}
      </select>
    </label>
  );
}
