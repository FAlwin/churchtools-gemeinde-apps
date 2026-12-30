import { describe, expect, it } from 'vitest';
import { EMPFOHLEN } from './baukasten';
import type { Feld, OeffentlicheEinstellungen } from './formular';
import { FREI_STANDARD } from './freieAntwort';
import { antworten, einstellungen } from './senden.testdaten';
import {
  alsHtml,
  alsMarkdown,
  antwortAlsText,
  teamBausteinNamen,
  teamMailTeile,
  teamMailText,
  teamMailVon,
  teamPersonen,
  type TeamPerson,
} from './teamMail';

/**
 * F7c – die Team-Mail (Entwurf `f7-mails-v1`, Klick-Runden 11/12, Messung M2). Geprüft mit den Testdaten des
 * Absendens (`senden.testdaten`): Kinder-Event, Kontakt Maria, zwei Kinder (Jonas, Lena).
 */
const BEIDE: TeamPerson[] = [
  { index: 0, name: 'Jonas Beispiel', ergebnis: 'angemeldet' },
  { index: 1, name: 'Lena Beispiel', ergebnis: 'warteliste' },
];
const mit = (t: Partial<NonNullable<OeffentlicheEinstellungen['teamMail']>>) => ({
  ...einstellungen(),
  teamMail: { an: true, text: '', ohne: [], ...t },
});
const feld = (e: OeffentlicheEinstellungen, id: string) =>
  [...e.formular.anmeldung, ...e.formular.person].find((f) => f.id === id)!;

describe('teamMailVon', () => {
  it('ohne Einstellung: an, ohne Text, alle Antworten (Standard an)', () => {
    expect(teamMailVon(einstellungen())).toEqual({ an: true, text: '', ohne: [] });
  });
});

describe('teamMailText (Markdown, M19)', () => {
  it('Nr. fett, Antworten zur Anmeldung als Liste, je Person Name fett, Stand und ihre Antworten', () => {
    const text = teamMailText(einstellungen(), antworten(), BEIDE, '7K2P9X');
    expect(text.split('\n\n')).toEqual([
      '**Anmelde-Nr.:** 7K2P9X',
      [
        '- **Telefon:** 0151 111',
        '- **Erziehungsberechtigte:** Maria Beispiel, 0151 111, Tom Beispiel, ✓ erziehungsberechtigt und einverstanden',
        '- **Unterschrift:** unterschrieben',
      ].join('\n'),
      '**Jonas Beispiel** (angemeldet)',
      '- **Allergien oder Unverträglichkeiten:** Nüsse\n- **Dürfen Fotos veröffentlicht werden?:** Ja',
      '**Lena Beispiel** (Warteliste)',
      '- **Dürfen Fotos veröffentlicht werden?:** Nein',
    ]);
  });

  it('abgewählte Fragen fehlen; eigener Text mit [Frage] – Zeilen und Absätze bleiben, je Person die verschiedenen Antworten', () => {
    const e = mit({
      text: 'Neu: [Anmelde-Nr.]\nFotos: [Dürfen Fotos veröffentlicht werden?], Tel. [Telefon]\n\n[Gibt es nicht]',
      ohne: ['allergy', 'eltern', 'sign'],
    });
    expect(teamMailText(e, antworten(), BEIDE, '7K2P9X').split('\n\n')).toEqual([
      'Neu: 7K2P9X  \nFotos: Ja, Nein, Tel. 0151 111',
      '\\[Gibt es nicht\\]',
      '**Anmelde-Nr.:** 7K2P9X',
      '- **Telefon:** 0151 111',
      '**Jonas Beispiel** (angemeldet)',
      '- **Dürfen Fotos veröffentlicht werden?:** Ja',
      '**Lena Beispiel** (Warteliste)',
      '- **Dürfen Fotos veröffentlicht werden?:** Nein',
    ]);
  });

  it('Antworten können nichts umformatieren: Markdown-Zeichen geschützt, Umbrüche werden „, “', () => {
    const a = antworten();
    a.anmeldung.tel = '*0151* _111_ [x] `y` \\';
    a.personen[0].allergy = '# Nüsse\n- Milch';
    const text = teamMailText(einstellungen(), a, BEIDE.slice(0, 1));
    expect(text).toContain('- **Telefon:** \\*0151\\* \\_111\\_ \\[x\\] \\`y\\` \\\\');
    // Mitten in der Zeile sind # und - harmlos – nur ein Umbruch würde sie zum Zeilenanfang machen.
    expect(text).toContain('- **Allergien oder Unverträglichkeiten:** # Nüsse, - Milch');
    // Im eigenen Text am Zeilenanfang: Überschrift, Liste, Nummer würden greifen – also geschützt.
    const eigen = teamMailText(
      mit({ text: '# Neu\n- da\n2026. Jahr', ohne: ['tel', 'eltern', 'sign', 'allergy', 'foto'] }),
      a,
      [],
    );
    expect(eigen).toBe('\\# Neu  \n\\- da  \n2026\\. Jahr');
  });

  it('noch zu bestätigen: Stand und Vermerk; offen Gebliebene gehören nicht hinein', () => {
    const text = teamMailText(
      mit({ ohne: ['tel', 'eltern', 'sign', 'allergy', 'foto'] }),
      antworten(),
      [
        { index: 0, name: 'Jonas Beispiel', ergebnis: 'bestaetigen' },
        { index: 1, name: 'Lena Beispiel', ergebnis: 'offen' },
      ],
    );
    expect(text).toBe(
      '**Jonas Beispiel** (muss die Anmeldung noch per Mail bestätigen)\n\nDie Person muss ihre Anmeldung noch per Mail bestätigen – erst dann kommt sie bei euch an.',
    );
    expect(teamPersonen(BEIDE.concat({ index: 2, name: 'X', ergebnis: 'ausgebucht' }))).toEqual(
      BEIDE,
    );
  });

  it('ausgeblendete Fragen zählen nicht (wie beim Absenden)', () => {
    const e = einstellungen();
    // „Fotos?“ nur zeigen, wenn „Allergien“ leer ist – bei Jonas (Nüsse) ausgeblendet, seine Antwort fällt weg.
    feld(e, 'foto').bed = { modus: 'alle', regeln: [{ feld: 'allergy', op: 'leer' }] };
    const text = teamMailText(e, antworten(), BEIDE);
    expect(text).toContain(
      '**Jonas Beispiel** (angemeldet)\n\n- **Allergien oder Unverträglichkeiten:** Nüsse\n\n**Lena',
    );
    expect(text).toContain(
      '**Lena Beispiel** (Warteliste)\n\n- **Dürfen Fotos veröffentlicht werden?:** Nein',
    );
    expect(text).not.toContain(':** Ja');
  });

  it('lange Fragen ganz, ein eigener Kurzname bleibt vorne (Fund 21)', () => {
    const e = einstellungen();
    // Gekürzt (45 Zeichen) wären „… (KidsWoche)“ und „… (TeensWoche)“ dieselbe Zeile gewesen.
    feld(e, 'allergy').frage =
      'Mit welchem Leiter möchtest du gerne zusammen in eine Gruppe? (KidsWoche)';
    feld(e, 'foto').frage =
      'Mit welchem Leiter möchtest du gerne zusammen in eine Gruppe? (TeensWoche)';
    const text = teamMailText(e, antworten(), BEIDE);
    expect(text).toContain(
      '- **Mit welchem Leiter möchtest du gerne zusammen in eine Gruppe? (KidsWoche):** Nüsse',
    );
    expect(text).toContain(
      '- **Mit welchem Leiter möchtest du gerne zusammen in eine Gruppe? (TeensWoche):** Nein',
    );
    feld(e, 'foto').kurz = 'Leiter Teens';
    expect(teamMailText(e, antworten(), BEIDE)).toContain('- **Leiter Teens:** Nein');
  });

  it('Vorschau: eigene Werte statt Antworten; HTML aus denselben Teilen, Sonderzeichen geschützt', () => {
    const teile = teamMailTeile(
      mit({ ohne: ['eltern', 'sign', 'allergy', 'foto', 'note'], text: 'Tel. [Telefon] <b>' }),
      { anmeldung: {}, personen: [{}] },
      [{ index: 0, name: 'Vorname Nachname', ergebnis: 'angemeldet' }],
      'ABC234',
      () => '…',
    );
    expect(alsMarkdown(teile)).toBe(
      'Tel. … <b>\n\n**Anmelde-Nr.:** ABC234\n\n- **Telefon:** …\n\n**Vorname Nachname** (angemeldet)',
    );
    expect(alsHtml(teile)).toBe(
      '<p>Tel. … &lt;b&gt;</p><p><b>Anmelde-Nr.:</b> ABC234</p><ul><li><b>Telefon:</b> …</li></ul><p><b>Vorname Nachname</b> (angemeldet)</p>',
    );
  });
});

describe('antwortAlsText', () => {
  it('Ankreuzen, Mehrfachauswahl mit freier Antwort, Adresse, leer', () => {
    const check = { id: 'ok', typ: 'check' } as Feld;
    expect(antwortAlsText(check, { ok: true })).toBe('ja');
    expect(antwortAlsText(check, { ok: false })).toBeNull();
    const multi = {
      id: 'b',
      typ: 'multi',
      antworten: ['Küche', 'Technik'],
      frei: { name: FREI_STANDARD, textfeld: 'immer' },
    } as Feld;
    expect(antwortAlsText(multi, { b: ['Küche', FREI_STANDARD], 'b.frei': 'Fotos' })).toBe(
      'Küche · Fotos',
    );
    const adresse = EMPFOHLEN.find((x) => x.id === 'adresse')!.feld;
    expect(
      antwortAlsText(adresse, {
        [adresse.id]: { strasse: 'Hauptstr. 4', plz: '53797', ort: 'Lohmar' },
      }),
    ).toBe('Hauptstr. 4, 53797 Lohmar');
    expect(antwortAlsText({ id: 't', typ: 'text' } as Feld, { t: '  ' })).toBeNull();
  });
});

describe('antwortAlsText – Liste mit Zeilen (F6b)', () => {
  it('lesbar wie in ChurchTools (`listeLesbar`), nur vollständige Zeilen; ohne Zeile nichts', () => {
    const liste = {
      id: 'inv',
      typ: 'liste',
      liste: {
        spalten: [
          { id: 'a', name: 'Was', art: 'text' },
          { id: 'b', name: 'Anzahl', art: 'zahl' },
        ],
        max: 10,
      },
    } as Feld;
    expect(
      antwortAlsText(liste, { inv: { zeilen: [{ a: 'Zelt', b: '2' }, { a: 'Kocher' }] } }),
    ).toBe('Was · Anzahl\nZelt · 2');
    expect(antwortAlsText(liste, { inv: { zeilen: [{}] } })).toBeNull();
  });
});

describe('teamBausteinNamen', () => {
  it('jede Frage der Tabelle (Kurzname) und die Anmelde-Nr.', () => {
    expect(teamBausteinNamen(einstellungen())).toEqual([
      'Allergien oder Unverträglichkeiten',
      'Dürfen Fotos veröffentlicht werden?',
      'Telefon',
      'Erziehungsberechtigte',
      'Unterschrift',
      'Bemerkungen',
      'Anmelde-Nr.',
    ]);
  });
});
