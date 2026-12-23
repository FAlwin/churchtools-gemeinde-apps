/**
 * Ist das ein „verboten" von ChurchTools selbst – oder ein 403 von irgendetwas dazwischen? EINE Regel für den Browser
 * (`ui/ct/verbindung.ts`) und die ProPresenter-Brücke (A17-2b).
 *
 * Nur die JSON-Antwort von ChurchTools trägt `messageKey`/`message` (gemessen: `error.forbidden.view`,
 * „Forbidden to edit person files", „Keine ausreichende Berechtigung"). Ein 403 ohne diesen Rumpf
 * (Proxy, Firewall) kann vorübergehend sein und darf den Abgleich NICHT dauerhaft abschalten.
 *
 * Beim Schreiben in den Speicher einer Erweiterung steht oben nur „server.error“, der Grund erst in `errors[].message`
 * (gemessen 23.12.2026, `edit custom data`) – sonst hieße ein fehlendes Recht „ChurchTools antwortet gerade nicht“.
 */
export function istCtVerbot(body: unknown): boolean {
  if (!body || typeof body !== 'object') return false;
  const { errors } = body as { errors?: unknown };
  return sagtVerboten(body) || (Array.isArray(errors) && errors.some(sagtVerboten));
}

function sagtVerboten(teil: unknown): boolean {
  if (!teil || typeof teil !== 'object') return false;
  const { messageKey, message } = teil as { messageKey?: unknown; message?: unknown };
  return (
    (typeof messageKey === 'string' && messageKey.startsWith('error.forbidden')) ||
    (typeof message === 'string' && /forbidden|berechtigung/i.test(message))
  );
}
