import { describe, expect, it } from 'vitest';
import { istCtVerbot } from './verbot';

describe('istCtVerbot – 403 von ChurchTools oder von etwas dazwischen', () => {
  it('ChurchTools-Rumpf mit messageKey oder Meldung: Verbot', () => {
    expect(istCtVerbot({ messageKey: 'error.forbidden.view' })).toBe(true);
    expect(istCtVerbot({ message: 'Keine ausreichende Berechtigung' })).toBe(true);
    expect(istCtVerbot({ message: 'Forbidden to edit person files' })).toBe(true);
  });

  it('ohne ChurchTools-Rumpf (Proxy, Firewall): kein Verbot – kann vorübergehend sein', () => {
    expect(istCtVerbot(null)).toBe(false);
    expect(istCtVerbot('<html>403</html>')).toBe(false);
    expect(istCtVerbot({ message: 'Bad gateway' })).toBe(false);
  });
});
