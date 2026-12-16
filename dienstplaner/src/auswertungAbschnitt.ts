import type { AuswertungAnsicht } from './planenAnsicht';

/** Die drei Haken der „Auswertung“ im Filter unter „Anzeige“ (Z6, R6) – Anzeige, kein Filter: Der Knopf zählt sie nicht. */
export function auswertungAbschnitt(
  a: AuswertungAnsicht,
  onAnsicht: (a: AuswertungAnsicht) => void,
) {
  return {
    titel: 'Anzeige',
    anzeige: true,
    optionen: [
      { wert: 'entwuerfe', text: 'Entwürfe mitzählen' },
      { wert: 'pausierte', text: 'Pausierte zeigen' },
      { wert: 'alsTage', text: 'Je Tag nur einmal zählen' },
    ],
    aus: [
      ...(a.ohneEntwuerfe ? ['entwuerfe'] : []),
      ...(a.pausierte ? [] : ['pausierte']),
      ...(a.alsTage ? [] : ['alsTage']),
    ],
    onAus: (aus: string[]) =>
      onAnsicht({
        ...a,
        ohneEntwuerfe: aus.includes('entwuerfe'),
        pausierte: !aus.includes('pausierte'),
        alsTage: !aus.includes('alsTage'),
      }),
  };
}
