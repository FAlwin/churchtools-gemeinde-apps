/**
 * **Hat die Person in ChurchTools keine E-Mail-Adresse?** Die eine Regel dafür (Anmelde-Tool, Nachweise E69).
 *
 * Nur eine **gelesene** Person kann „keine E-Mail“ haben: `p` fehlt (nicht gelesen, nicht sichtbar, nicht geladen) heißt
 * „unbekannt“, nicht „keine“ – sonst hielte jede Stelle ohne Personen-Daten alle für adresslos. Gemessen 02.12.2026 (M15):
 * `GET /persons?ids[]=…` liefert eine Person ohne Adresse mit `email: ""` (auch für eine Vertrauensperson ohne Admin-Recht);
 * eine nicht sichtbare Person fehlt in der Antwort.
 *
 * Warum es zählt (M14/M15): Ohne Adresse scheitert der Ablauf einer Nachweis-Art an der Mail bzw. der Einladung
 * (`email.missing`) und bleibt stehen – es entstehen keine Folgeaufgaben.
 */
export function ohneEmail(p: { email?: string | null } | null | undefined): boolean {
  return !!p && !p.email?.trim();
}
