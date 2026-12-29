import { describe, expect, it } from 'vitest';
import { einwilligungText } from './einwilligung';

describe('einwilligungText – der Text am Datenschutz-Haken', () => {
  it('nennt den Veranstalter mit dem Namen aus ChurchTools', () => {
    expect(einwilligungText('Sommerlager e.V.', null)).toBe(
      'Ich bin einverstanden, dass der Veranstalter (Sommerlager e.V.) die Angaben für diese Veranstaltung speichert.',
    );
  });

  it.each([null, undefined, '', '   '])(
    'ohne Namen (%j): „der Veranstalter“, keine leere Klammer',
    (n) => {
      expect(einwilligungText(n, null)).toBe(
        'Ich bin einverstanden, dass der Veranstalter die Angaben für diese Veranstaltung speichert.',
      );
    },
  );

  it('mit Löschtag: der Tag und der Hinweis auf den Änderungsverlauf', () => {
    const text = einwilligungText('ECG', '2027-05-01');
    expect(text).toContain('Am Sa, 01.05.2027 werden sie aus der Anmeldung gelöscht.');
    expect(text).toContain('Änderungsverlauf');
  });
});
