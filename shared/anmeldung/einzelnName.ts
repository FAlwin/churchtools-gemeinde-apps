import type { Antworten, Feld, OeffentlicheEinstellungen } from './formular';

/**
 * **Einzelpersonen fragen den Namen nur einmal** (E79, Abnahme AC 2027). Bei `wer: 'einzeln'` meldet sich die Person
 * selbst an: Der Name aus „Deine Kontaktdaten“ ist zugleich der Name von Person 1 – das zweite, leere Namensfeld
 * unter „Wer nimmt teil?“ entfällt. Die Datenform bleibt: Gespeichert und geschickt wird weiter `personen[0].<Namensfeld>`
 * (ein eigenes Formular je Person), eingesetzt von `kontaktnameEinsetzen`. Familie und Kinder bleiben, wie sie sind.
 *
 * Die EINE Stelle dieser Regel: Das öffentliche Formular zeichnet das Namensfeld über `personNameVersteckt` nicht mehr
 * und rechnet mit den eingesetzten Antworten (Pflichtprüfung, Zusammenfassung, Absenden, Baukasten-Vorschau). „Von
 * Hand“ (`VonHandFenster`) braucht sie nicht: Dort setzt `handStart` beide Namen aus dem ChurchTools-Profil.
 */

type Nur = Pick<OeffentlicheEinstellungen, 'wer' | 'formular'>;

/** Die beiden Namensfelder – nur, wenn die Regel gilt (Einzelperson, beide Felder da und eingeschaltet). */
function namensfelder(e: Nur): { kontakt: Feld; person: Feld } | null {
  if (e.wer !== 'einzeln') return null;
  const kontakt = e.formular.anmeldung.find((f) => f.typ === 'name');
  const person = e.formular.person.find((f) => f.typ === 'name');
  if (!kontakt || !person || kontakt.zustand === 'aus' || person.zustand === 'aus') return null;
  return { kontakt, person };
}

/** **Wird dieses Personenfeld nicht gezeichnet?** Das Namensfeld von Person 1 bei Einzelpersonen. */
export function personNameVersteckt(e: Nur, f: Feld): boolean {
  return namensfelder(e)?.person.id === f.id;
}

/** **Person 1 heißt wie der Kontakt** – bei Einzelpersonen; sonst unverändert (dieselbe Antwort-Angabe zurück). */
export function kontaktnameEinsetzen(e: Nur, a: Antworten): Antworten {
  const n = namensfelder(e);
  if (!n || a.personen.length === 0) return a;
  const name = a.anmeldung[n.kontakt.id];
  if (a.personen[0][n.person.id] === name) return a;
  return {
    ...a,
    personen: a.personen.map((p, i) => (i === 0 ? { ...p, [n.person.id]: name } : p)),
  };
}
