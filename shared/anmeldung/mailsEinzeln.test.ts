import { describe, expect, it } from 'vitest';
import { OHNE_EIGENEN_TEXT, ablaufMails } from './ablaeufe';
import { bescheidMail, grussZeilen, standardGruss } from './bewegung';
import { rundmailVorlage } from './rundmail';
import { SYSTEMFELDER } from './formular';
import { einstellungen } from './senden.testdaten';
import type { OeffentlicheEinstellungen } from './formular';

/**
 * E80 (Abnahme AC 2027): Bei Veranstaltungen für Einzelpersonen sprechen alle Standardmails die Person direkt an (du),
 * der Gruß nennt das Team der Veranstaltung. Familie und Kinder bleiben bei „ihr“. Die Tests laufen gegen die echten
 * Mail-Bauer – `ablaufMails` (Ablauf-Mails in ChurchTools), `bescheidMail` (Mails „Von Hand“), `grussZeilen`.
 */
const CT = new Map<string, string>([
  ...SYSTEMFELDER.map((f): [string, string] => [f.name, `{{{groupMemberField.${f.id}}}}`]),
  ['Wartelistenplatz', '{{{groupMember.waitinglistPosition}}}'],
  ['Check-in-Code (QR-Code)', '{{{groupMember.checkInCodeQr}}}'],
]);

function mit(wer: OeffentlicheEinstellungen['wer'], preis = true): OeffentlicheEinstellungen {
  const e = einstellungen();
  e.wer = wer;
  e.bezahlung = { ...e.bezahlung, kontoinhaber: 'Gemeinde e.V.', iban: 'DE89370400440532013000' };
  if (!preis) e.bezahlung = { ...e.bezahlung, iban: '' };
  e.preis = {
    ...e.preis,
    grundpreis: { art: 'fest', betragCent: 5000, gilt: 'person', auswahlName: '', optionen: [] },
  };
  return e;
}
const mails = (e: OeffentlicheEinstellungen, qr = false) =>
  ablaufMails(e, 'AC 2027', CT, { platz: OHNE_EIGENEN_TEXT, warte: OHNE_EIGENEN_TEXT }, qr);

describe('Gruß mit Absender', () => {
  it('Standard: „Viele Grüße“ + Team – dein bei Einzelpersonen, euer sonst', () => {
    expect(standardGruss({ wer: 'einzeln' }, 'AC 2027')).toEqual([
      'Viele Grüße',
      'dein Team von „AC 2027“',
    ]);
    for (const wer of ['familie', 'kinder'] as const)
      expect(standardGruss({ wer }, 'AC 2027')).toEqual(['Viele Grüße', 'euer Team von „AC 2027“']);
  });

  it('grussZeilen: Fragen-Zeile, dann der Gruß; ein eigener Gruß ersetzt BEIDE Standardzeilen', () => {
    const e = { ...mit('einzeln'), kontakt: 'info@x.de' };
    expect(grussZeilen(e, 'AC 2027')).toEqual([
      '',
      'Bei Fragen: info@x.de',
      '',
      'Viele Grüße',
      'dein Team von „AC 2027“',
    ]);
    expect(grussZeilen(e, 'AC 2027', ' Liebe Grüße\nAnna ')).toEqual([
      '',
      'Bei Fragen: info@x.de',
      '',
      'Liebe Grüße\nAnna',
    ]);
  });

  it('Ablauf-Mails: alle Modi enden mit dem Gruß; eigener Gruß der Leitung ersetzt ihn', () => {
    for (const [wer, team] of [
      ['einzeln', 'dein'],
      ['familie', 'euer'],
      ['kinder', 'euer'],
    ] as const) {
      const m = mails(mit(wer));
      for (const art of ['platz', 'warte', 'erinnerung'] as const)
        expect(m[art].html).toContain(`Viele Grüße<br>${team} Team von „AC 2027“</p>`);
    }
    const eigen = ablaufMails(mit('einzeln'), 'AC 2027', CT, {
      platz: { ...OHNE_EIGENEN_TEXT, gruss: 'Bis bald!' },
      warte: OHNE_EIGENEN_TEXT,
    });
    expect(eigen.platz.html).toContain('<p>Bis bald!</p>');
    expect(eigen.platz.html).not.toContain('Team von');
  });
});

describe('Ablauf-Mails (ablaufMails)', () => {
  it('einzeln: du-Form in Bestätigung, Warteliste, Erinnerung, Code und Zahlung', () => {
    const e = mit('einzeln');
    const m = mails(e, true);
    expect(m.platz.html).toContain('<p>Hallo {{person.firstName}},</p>');
    expect(m.platz.html).toContain('deine Anmeldung zu „AC 2027“');
    expect(m.platz.html).toContain('ist bestätigt – du bist dabei.');
    expect(m.platz.html).toContain('Dein Check-in-Code – bitte beim Ankommen zeigen');
    expect(m.warte.html).toContain('deine Anmeldung zu „AC 2027“');
    expect(m.warte.html).toContain(
      'Im Moment ist kein Platz frei – du stehst auf Platz {{{groupMember.waitinglistPosition}}} der Warteliste.',
    );
    expect(m.warte.html).toMatch(/Wird ein Platz frei, bekommst du eine Mail/);
    expect(m.erinnerung.html).toContain('bald ist es so weit: du bist bei „AC 2027“ dabei');
    for (const art of ['platz', 'warte', 'erinnerung'] as const)
      expect(m[art].html).not.toMatch(/\bihr\b|\beuch\b|\beure?\b|Anmeldung von/i);
  });

  it('einzeln ohne Konto: „Wie du bezahlst, sagen wir dir noch.“', () => {
    const e = mit('einzeln', false);
    expect(mails(e).platz.html).toContain('Wie du bezahlst, sagen wir dir noch.');
  });

  it('familie: wie bisher (Name der Person, „ihr“)', () => {
    const m = mails(mit('familie'), true);
    expect(m.platz.html).toContain('die Anmeldung von {{person.firstName}} zu „AC 2027“');
    expect(m.platz.html).toContain('{{person.firstName}} ist dabei.');
    expect(m.platz.html).toContain('Check-in-Code für {{person.firstName}}');
    expect(m.warte.html).toContain('{{person.firstName}} steht auf Platz');
    expect(m.erinnerung.html).toContain('{{person.firstName}} ist bei „AC 2027“ dabei');
    expect(m.platz.html).not.toContain('deine Anmeldung');
  });
});

describe('Mails „Von Hand“ (bescheidMail)', () => {
  const basis = {
    veranstaltung: 'AC 2027',
    x: { email: 'anton@beispiel.test', wer: 'Anton Abnahme', nr: 'HAND01' },
    person: { vor: 'Anton', nach: 'Abnahme' },
    heute: '2026-10-22',
  };
  const angemeldet = (e: OeffentlicheEinstellungen, warteplatz: number | null) =>
    bescheidMail(e, {
      ...basis,
      art: 'angemeldet',
      betragCent: warteplatz === null ? 600 : 0,
      rueckzahlungCent: 0,
      warteplatz,
    });

  it('einzeln: angemeldet, Warteliste, nachgerückt, abgemeldet in du-Form mit Gruß', () => {
    const e = mit('einzeln');
    const platz = angemeldet(e, null);
    expect(platz.betreff).toBe('AC 2027: Deine Anmeldung');
    expect(platz.text).toMatch(
      /^Hallo Anton,\n\nwie besprochen haben wir dich für „AC 2027“ angemeldet – du bist dabei\.\n\nDeine Anmelde-Nr\.: HAND01\n\nBitte überweise/,
    );
    expect(platz.text).toMatch(/Viele Grüße\ndein Team von „AC 2027“$/);
    const warte = angemeldet(e, 2);
    expect(warte.betreff).toBe('AC 2027: Deine Anmeldung (Warteliste)');
    expect(warte.text).toContain('du stehst auf der Warteliste (Platz 2)');
    const nach = bescheidMail(e, {
      ...basis,
      art: 'nachgerueckt',
      betragCent: 0,
      rueckzahlungCent: 0,
    });
    expect(nach.betreff).toBe('AC 2027: Du hast einen Platz');
    expect(nach.text).toContain(
      'Für dich ist ein Platz frei geworden – du bist jetzt bei „AC 2027“ dabei.',
    );
    const ab = bescheidMail(e, { ...basis, art: 'abgesagt', betragCent: 0, rueckzahlungCent: 600 });
    expect(ab.text).toContain('haben wir dich von „AC 2027“ abgemeldet.');
    expect(ab.text).toContain('überweisen wir dir zurück.');
    for (const m of [platz, warte, nach, ab])
      expect(m.text).not.toMatch(/\bihr\b|\beuch\b|\beure?\b/i);
  });

  it('einzeln ohne Konto: „Wie du bezahlst, sagen wir dir noch.“', () => {
    expect(angemeldet(mit('einzeln', false), null).text).toContain(
      'Wie du bezahlst, sagen wir dir noch.',
    );
  });

  it('familie: wie bisher (Anrede an den Kontakt, Name der Person, „euer Team“)', () => {
    const e = mit('familie');
    const platz = angemeldet(e, null);
    expect(platz.betreff).toBe('AC 2027: Anmeldung für Anton');
    expect(platz.text).toMatch(
      /^Hallo Anton Abnahme,\n\nwie besprochen haben wir Anton für „AC 2027“ angemeldet – Anton ist dabei\.\n\nEure Anmelde-Nr\./,
    );
    expect(platz.text).toMatch(/Viele Grüße\neuer Team von „AC 2027“$/);
    const ab = bescheidMail(e, { ...basis, art: 'abgesagt', betragCent: 0, rueckzahlungCent: 600 });
    expect(ab.text).toContain('überweisen wir euch zurück.');
  });
});

describe('Rundmail-Vorlagen', () => {
  it('einzeln: du-Form und dein Team; familie: ihr und euer Team', () => {
    const z = rundmailVorlage('zahlung', mit('einzeln'), 'AC 2027', '2026-10-19').text;
    expect(z).toContain('für deine Anmeldung [Anmelde-Nr.]');
    expect(z).toContain('Bitte überweise ihn an:');
    expect(z).toContain('Hast du schon überwiesen?');
    expect(z).toMatch(/dein Team von „AC 2027“$/);
    const f = rundmailVorlage('zahlung', mit('familie'), 'AC 2027', '2026-10-19').text;
    expect(f).toContain('für eure Anmeldung');
    expect(f).toMatch(/euer Team von „AC 2027“$/);
  });
});
