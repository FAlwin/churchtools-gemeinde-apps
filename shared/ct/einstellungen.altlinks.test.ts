import { describe, expect, it } from 'vitest';
import { einstellungenAus, einstellungenPruefen } from './einstellungen';

const mit = (url: string) => ({
  orgName: 'Testgemeinde',
  links: [{ id: 'a', label: 'Seite', url, showOnLogin: false }],
});

describe('Links ohne //', () => {
  it('gespeichert: die Einstellungen bleiben lesbar, der Link bekommt die Striche', () => {
    const s = einstellungenAus(mit('https:gemeinde.de'));
    expect(s?.orgName).toBe('Testgemeinde');
    expect(s?.links[0].url).toBe('https://gemeinde.de/');
  });

  it('neu eingegeben: abgelehnt', () => {
    expect(() => einstellungenPruefen(mit('https:gemeinde.de'), (_s, m) => new Error(m))).toThrow(
      'Nur http(s)',
    );
  });
});
