import { describe, expect, it } from 'vitest';
import { bestaetigenPlan } from '@shared/anmeldung/bestaetigen';
import {
  JONAS,
  LOTTE,
  MIRIAM,
  familie,
  preise,
  stand,
  verlauf,
} from '@shared/anmeldung/familie.testdaten';
import { anmeldungenAus } from '@shared/anmeldung/liste';
import { STICHTAG } from '@shared/anmeldung/liste.testdaten';
import { abgelehntText, bestaetigenMailText } from './anfrageText';
import { ARTEN } from './aufmerksamkeitArten';
import { anfragenText } from './anzeige';

/** Was das Fenster über die Mails sagt – sie lassen sich nicht zurückholen. */
const x = preise();
const sagt = (
  ids: number[],
  status: ('active' | 'requested')[] = ['requested', 'requested', 'requested'],
  mitBestaetigung = true,
) => {
  const a = anmeldungenAus(x, stand(familie(x, 31000, ...status), verlauf), STICHTAG)[0];
  return bestaetigenMailText(
    bestaetigenPlan(x, a, ids, { belegt: 0, max: null, wartend: 0 }, '2026-10-20'),
    { mitBestaetigung, kostet: true, schonJemand: status.includes('active') },
  );
};

describe('bestaetigenMailText', () => {
  it('nennt die Mail mit dem Betrag – auch nach einer Übergabe', () => {
    expect(sagt([MIRIAM, JONAS, LOTTE])).toContain('nur in der Mail für Miriam Beispiel');
    expect(sagt([MIRIAM, JONAS, LOTTE])).not.toContain('fertige Mail');
    expect(sagt([JONAS, LOTTE])).toMatch(/nur in der Mail für Jonas Beispiel.*fertige Mail/);
    expect(sagt([JONAS])).toContain('stehen mit drin');
  });

  it('steht der Betrag bei jemandem, dessen Bestätigung schon raus ist, sagt es das', () => {
    expect(sagt([JONAS], ['active', 'requested', 'requested'])).toMatch(
      /Der Betrag steht nicht darin.*fertige Mail/,
    );
  });

  it('ohne eingerichtete Mails', () => {
    expect(sagt([JONAS], undefined, false)).toContain('nicht eingerichtet');
  });
});

describe('abgelehntText', () => {
  const r = (abbruch: boolean) => ({
    fertig: [{ name: 'Jonas Beispiel' }] as never,
    abbruch: abbruch ? { fehler: new Error('x') } : null,
    zurueck: async () => {},
  });
  const alle = [{ name: 'Jonas Beispiel' }, { name: 'Lotte Beispiel' }];

  it('der Hinweis zur Mail nur, wenn ChurchTools sie schickt – auch nach einem Abbruch', () => {
    const t = (abbruch: boolean, mail: boolean) =>
      abgelehntText(r(abbruch) as never, alle, true, mail).hinweis;
    expect(t(false, false)).toBeNull();
    expect(t(false, true)).toMatch(/^„Rückgängig“ stellt die Anfrage wieder her/);
    expect(t(true, false)).not.toContain('Rückgängig');
    expect(t(true, true)).toMatch(/Betrag ist noch nicht angepasst.*„Anfrage eingegangen“/);
  });
});

describe('Startseite', () => {
  it('Anfragen in Worten, mit der ältesten', () => {
    const t = (n: number, seit: string | null) => anfragenText({ n, seit }, '2026-10-20');
    expect(t(3, '2026-10-18')).toBe('3 Anfragen warten auf eine Antwort, die älteste seit 2 Tagen');
    expect(t(1, '2026-10-19')).toBe('1 Anfrage wartet auf eine Antwort – seit gestern');
    expect(t(2, '2026-10-20')).toBe('2 Anfragen warten auf eine Antwort');
    expect(t(2, null)).toBe('2 Anfragen warten auf eine Antwort');
  });

  it('die Überschrift zählt über alle Veranstaltungen', () => {
    const h = (n: number) => ({ art: 'anfragen' as const, v: {} as never, n, seit: null });
    expect(ARTEN.anfragen.hinweis({ art: 'anfragen', hinweise: [h(2), h(3)] })).toBe(
      '5 Anfragen warten auf eine Antwort',
    );
  });
});
