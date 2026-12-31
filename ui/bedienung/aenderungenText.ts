/** „1 Änderung nicht gespeichert“ – der Text der `SpeicherLeiste`. */
export function aenderungenText(n: number): string {
  return `${n} ${n === 1 ? 'Änderung' : 'Änderungen'} nicht gespeichert`;
}
