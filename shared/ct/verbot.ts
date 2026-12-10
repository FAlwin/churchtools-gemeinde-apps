/**
 * Ist das ein „verboten" von ChurchTools selbst – oder ein 403 von irgendetwas dazwischen? EINE Regel für den Browser
 * (`ui/ct/verbindung.ts`) und die ProPresenter-Brücke (A17-2b).
 *
 * Nur die JSON-Antwort von ChurchTools trägt `messageKey`/`message` (gemessen: `error.forbidden.view`,
 * „Forbidden to edit person files", „Keine ausreichende Berechtigung"). Ein 403 ohne diesen Rumpf
 * (Proxy, Firewall) kann vorübergehend sein und darf den Abgleich NICHT dauerhaft abschalten.
 */
export function istCtVerbot(body: unknown): boolean {
  if (!body || typeof body !== 'object') return false;
  const b = body as { messageKey?: unknown; message?: unknown };
  const key = typeof b.messageKey === 'string' ? b.messageKey : '';
  const msg = typeof b.message === 'string' ? b.message : '';
  return key.startsWith('error.forbidden') || /forbidden|berechtigung/i.test(msg);
}
