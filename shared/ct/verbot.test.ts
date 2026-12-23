import { describe, expect, it } from 'vitest';
import { istCtVerbot } from './verbot';

describe('istCtVerbot – 403 von ChurchTools oder von etwas dazwischen', () => {
  it('ChurchTools-Rumpf mit messageKey oder Meldung: Verbot', () => {
    expect(istCtVerbot({ messageKey: 'error.forbidden.view' })).toBe(true);
    expect(istCtVerbot({ message: 'Keine ausreichende Berechtigung' })).toBe(true);
    expect(istCtVerbot({ message: 'Forbidden to edit person files' })).toBe(true);
  });

  it('oben nur „server.error“, der Grund in `errors` (Speicher der Erweiterung, gemessen 23.12.2026): Verbot', () => {
    const rumpf = (message: string) => ({
      message: 'A server error occurred',
      translatedMessage: 'server.error',
      messageKey: 'server.error',
      args: [],
      errors: [{ message }],
    });
    expect(
      istCtVerbot(
        rumpf(
          'Keine ausreichende Berechtigung. Die Berechtigung "Daten in Kategorie bearbeiten (edit custom data): 167 - gemeinde-stream" ist notwendig.',
        ),
      ),
    ).toBe(true);
    expect(istCtVerbot(rumpf('Deadlock found'))).toBe(false);
    expect(istCtVerbot({ errors: 'berechtigung' })).toBe(false);
    expect(istCtVerbot({ errors: [null] })).toBe(false);
  });

  it('ohne ChurchTools-Rumpf (Proxy, Firewall): kein Verbot – kann vorübergehend sein', () => {
    expect(istCtVerbot(null)).toBe(false);
    expect(istCtVerbot('<html>403</html>')).toBe(false);
    expect(istCtVerbot({ message: 'Bad gateway' })).toBe(false);
  });
});
