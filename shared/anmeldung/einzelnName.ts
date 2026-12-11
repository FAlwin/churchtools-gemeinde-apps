import type { Antworten, Feld, OeffentlicheEinstellungen } from './formular';
import { ersteFuelltAus } from './teilnehmende';

/**
 * **Wer ausfüllt, gibt den Namen nur einmal an** (E79, Abnahme AC 2027; seit A2-3b auch bei „Weitere Personen“, E86).
 * Bei `wer: 'einzeln'` und `'familie'` ist Person 1, wer ausfüllt (`ersteFuelltAus`): Der Name aus „Deine Angaben“
 * ist zugleich der Name von Person 1 – ihr eigenes Namensfeld entfällt. Nur Person 1: Die weiteren Personen bei
 * „Weitere Personen“ nennen ihren Namen selbst. Die Datenform bleibt: Gespeichert und geschickt wird weiter
 * `personen[0].<Namensfeld>` (ein eigenes Formular je Person), eingesetzt von `kontaktnameEinsetzen`. Bei „Kinder
 * anmelden“ füllt der Elternteil aus und nimmt nicht teil – dort bleibt alles, wie es ist.
 *
 * Die EINE Stelle dieser Regel: Das öffentliche Formular zeichnet das Namensfeld über `personNameVersteckt` nicht mehr
 * und rechnet mit den eingesetzten Antworten (Pflichtprüfung, Zusammenfassung, Absenden, Baukasten-Vorschau). „Von
 * Hand“ (`VonHandFenster`) braucht sie nicht: Dort setzt `handStart` beide Namen aus dem ChurchTools-Profil.
 */

type Nur = Pick<OeffentlicheEinstellungen, 'wer' | 'formular'>;

/** Die beiden Namensfelder – nur, wenn die Regel gilt (Person 1 füllt aus, beide Felder da und eingeschaltet). */
function namensfelder(e: Nur): { kontakt: Feld; person: Feld } | null {
  if (!ersteFuelltAus(e.wer)) return null;
  const kontakt = e.formular.anmeldung.find((f) => f.typ === 'name');
  const person = e.formular.person.find((f) => f.typ === 'name');
  if (!kontakt || !person || kontakt.zustand === 'aus' || person.zustand === 'aus') return null;
  return { kontakt, person };
}

/** **Wird dieses Personenfeld bei Person `i` (0 = erste) nicht gezeichnet?** Das Namensfeld von Person 1, wenn sie ausfüllt. */
export function personNameVersteckt(e: Nur, f: Feld, i: number): boolean {
  return i === 0 && namensfelder(e)?.person.id === f.id;
}

/** **Person 1 heißt wie der Kontakt** – wenn sie ausfüllt; sonst unverändert (dieselbe Antwort-Angabe zurück). */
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
