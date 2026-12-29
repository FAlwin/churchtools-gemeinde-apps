/** Was eine Seite über ihre Herkunft sagt – genug, um sie in einem neuen Aufbau wiederzufinden. */
export interface SeitenHerkunft {
  songIdx: number;
  songId?: number;
  localPage?: number;
}

/**
 * **Die Seite im neuen Aufbau, die dasselbe Lied hält:** seine letzte, die nicht hinter der bisherigen liegt. −1, wenn das
 * Lied nicht mehr an seinem Platz im Ablauf steht (entfernt, davor eingefügt, verschoben).
 */
export function seiteNachUmbau(vorher: SeitenHerkunft, owners: readonly SeitenHerkunft[]): number {
  let ziel = -1;
  owners.forEach((o, i) => {
    const gleich = o.songIdx === vorher.songIdx && o.songId === vorher.songId;
    if (gleich && (ziel < 0 || (o.localPage ?? 0) <= (vorher.localPage ?? 0))) ziel = i;
  });
  return ziel;
}
