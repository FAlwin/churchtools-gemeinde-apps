import { describe, expect, it } from 'vitest';
import type { GruppenRolle } from '../ct/rollenRechte';
import {
  freigabeMails,
  leitungEmpfaenger,
  leitungsRollen,
  leitungsTypen,
  leitungVon,
  mailGruppe,
  mailText,
  ohneMich,
  zurueckEmpfaenger,
  type GruppenMitglied,
} from './mail';
import { vorschlag } from './rechte';
import { WEBSITE_LEITUNG, WEBSITE_REDAKTEUR, zugangFuer } from './zugang';

/**
 * Die Mails im Freigabe-Weg (W3b-3): wer bekommt was, was steht drin. Reine Regeln – kein ChurchTools. Die Vorbelegung der
 * Leitung wird mit `vorschlag` (`rechte.ts`) verglichen, nicht gegen handgeschriebene Rollen-Listen.
 */
const ROLLEN: GruppenRolle[] = [
  { id: 3290, name: 'Leiter', leitung: true },
  { id: 3291, name: 'Co-Leiter', leitung: true },
  { id: 3287, name: 'Mitarbeiter', leitung: false },
];
const m = (personId: number, rolleId: number | null, email?: string): GruppenMitglied => ({
  personId,
  rolleId,
  ...(email ? { email } : {}),
});
const LINK = 'https://ecg.church.tools/ccm/website/';

describe('Wer ist „Leitung“?', () => {
  it('der gespeicherte Wert (vom Admin gesetzt) gilt – auch wenn er von der Vorbelegung abweicht', () => {
    expect(leitungsRollen([3287], ROLLEN)).toEqual([3287]);
  });

  it('fehlt der Wert (bestehende Installationen): dieselbe Vorbelegung wie in „Wer darf was“ – berechnet mit `vorschlag`', () => {
    const erwartet = vorschlag(ROLLEN)
      .filter((r) => r.stufe === 'leitung')
      .map((r) => r.rolle);
    expect(erwartet).toEqual([3290, 3291]);
    expect(leitungsRollen(null, ROLLEN)).toEqual(erwartet);
  });

  it('ein leerer Wert heißt „niemand“ – er wird nicht still durch die Vorbelegung ersetzt', () => {
    expect(leitungsRollen([], ROLLEN)).toEqual([]);
  });
});

describe('Von der Rechte-Rolle zur Mitglieder-Rolle (leitungsTypen)', () => {
  /** Zeilen wie `GET /groups/344/roles` auf der Test-Instanz (gemessen 23.11.2026). */
  const ROH = [
    { id: 3290, groupTypeRoleId: 16, name: 'Leiter', isLeader: true },
    { id: 3293, groupTypeRoleId: 17, name: 'Co-Leiter', isLeader: true },
    { id: 3287, groupTypeRoleId: 15, name: 'Mitarbeiter', isLeader: false },
  ];

  it('übersetzt die group_role-IDs der Leitung in die Rollen, die an den Mitgliedern stehen', () => {
    expect(leitungsTypen([3290, 3293], ROH)).toEqual([16, 17]);
  });

  it('eine Mitglieder-Rolle mit derselben Zahl wie eine group_role wird nicht verwechselt', () => {
    expect(leitungsTypen([16], ROH)).toEqual([]);
  });

  it('Zeilen ohne lesbare Nummern und unlesbare Rollen fallen weg', () => {
    expect(leitungsTypen([3290], [{ id: 3290 }, { groupTypeRoleId: 16 }])).toEqual([]);
    expect(leitungsTypen([3290], null)).toEqual([]);
  });

  it('zusammen mit leitungEmpfaenger: die Leitung aus dem Wert erreicht die Mitglieder mit groupTypeRoleId', () => {
    const mitglieder = [m(1, 16), m(2, 15)];
    expect(
      leitungEmpfaenger(mitglieder, leitungsTypen([3290], ROH), 9).map((p) => p.personId),
    ).toEqual([1]);
  });
});

describe('Empfänger: die Leitung (Einreichen, Löschen anfragen)', () => {
  const mitglieder = [m(1, 16, 'helene@example.org'), m(2, 17), m(3, 15), m(4, null), m(5, 15)];

  it('nur Mitglieder mit einer Leitungs-Rolle', () => {
    expect(leitungEmpfaenger(mitglieder, [16, 17], 5).map((p) => p.personId)).toEqual([1, 2]);
  });

  it('die Adresse reist mit, wenn bekannt – sonst fehlt das Feld ganz (kein leerer Text)', () => {
    const an = leitungEmpfaenger(mitglieder, [16, 17], 5);
    expect(an[0]).toEqual({ personId: 1, email: 'helene@example.org' });
    expect(an[1]).toEqual({ personId: 2 });
    expect('email' in an[1]).toBe(false);
  });

  it('nie an sich selbst: die handelnde Leitung wird herausgenommen', () => {
    expect(leitungEmpfaenger(mitglieder, [16, 17], 1).map((p) => p.personId)).toEqual([2]);
  });

  it('niemand übrig (die einzige Leitung reicht selbst ein): leere Liste – kein Fehler', () => {
    expect(leitungEmpfaenger([m(1, 16)], [16], 1)).toEqual([]);
  });

  it('niemand hat die Rolle: leere Liste', () => {
    expect(leitungEmpfaenger(mitglieder, [9999], 5)).toEqual([]);
  });

  it('eine Person mit zwei Mitgliedschaften (zwei Rollen) bekommt nur eine Mail', () => {
    const doppelt = [m(1, 16), m(1, 17), m(2, 16)];
    expect(leitungEmpfaenger(doppelt, [16, 17], 9).map((p) => p.personId)).toEqual([1, 2]);
  });

  it('nur über eine Untergruppe dabei (Rolle null) zählt nicht als Leitung', () => {
    expect(leitungEmpfaenger([m(4, null)], [16], 9)).toEqual([]);
  });
});

describe('Empfänger: die Einreichenden', () => {
  it('Zurückgeben: die Person, die eingereicht hatte – nicht der Handelnde, nicht „unbekannt“', () => {
    expect(zurueckEmpfaenger(5, 1)).toBe(5);
    expect(zurueckEmpfaenger(1, 1)).toBeNull();
    expect(zurueckEmpfaenger(null, 1)).toBeNull();
  });

  it('Freigeben: EINE Mail je Person mit allen ihren Seiten (Alles freigeben) – nicht eine je Seite', () => {
    const mails = freigabeMails(
      [
        { titel: 'A', einreicher: 5 },
        { titel: 'B', einreicher: 6 },
        { titel: 'C', einreicher: 5 },
      ],
      1,
    );
    expect(mails).toEqual([
      { personId: 5, seiten: ['A', 'C'], bereich: null },
      { personId: 6, seiten: ['B'], bereich: null },
    ]);
  });

  it('Seiten, die der Handelnde selbst eingereicht hat, und Seiten ohne bekannten Einreichenden entfallen', () => {
    expect(
      freigabeMails(
        [
          { titel: 'A', einreicher: 1 },
          { titel: 'B', einreicher: null },
          { titel: 'C', einreicher: 5 },
        ],
        1,
      ),
    ).toEqual([{ personId: 5, seiten: ['C'], bereich: null }]);
  });

  it('niemand übrig: keine Mail', () => {
    expect(freigabeMails([{ titel: 'A', einreicher: 1 }], 1)).toEqual([]);
    expect(freigabeMails([], 1)).toEqual([]);
  });
});

describe('Mailtexte: kurz, mit Link', () => {
  it('Einreichen: Betreff, wer, welche Seite, Link auf die Erweiterung', () => {
    const t = mailText({ art: 'eingereicht', wer: 'Rita Redakteurin', seite: 'Jugendabend' }, LINK);
    expect(t.betreff).toBe('Website: „Jugendabend“ wartet auf Freigabe');
    expect(t.html).toContain('Rita Redakteurin');
    expect(t.html).toContain('„Jugendabend“');
    expect(t.html).toContain(`href="${LINK}"`);
    expect(t.html).toContain('Freigaben');
  });

  it('Löschen anfragen', () => {
    const t = mailText({ art: 'loeschenAngefragt', wer: 'Rita', seite: 'Alte Seite' }, LINK);
    expect(t.betreff).toBe('Website: „Alte Seite“ – Löschen angefragt');
    expect(t.html).toContain('zu löschen');
  });

  it('Zurückgeben: mit der Anmerkung; Zeilenumbrüche bleiben Zeilenumbrüche', () => {
    const t = mailText(
      {
        art: 'zurueck',
        wer: 'Helene',
        seite: 'Jugendabend',
        anmerkung: 'Foto tauschen.\nUnd der Titel.',
      },
      LINK,
    );
    expect(t.betreff).toBe('Website: „Jugendabend“ zurückgegeben');
    expect(t.html).toContain('Foto tauschen.<br>Und der Titel.');
    expect(t.html).toContain(`href="${LINK}"`);
  });

  it('Freigeben: eine Seite → ihr Name im Betreff; mehrere → Anzahl im Betreff, Liste im Text', () => {
    const eine = mailText({ art: 'freigegeben', wer: 'Helene', seiten: ['Jugendabend'] }, LINK);
    expect(eine.betreff).toBe('Website: „Jugendabend“ ist freigegeben');
    const mehr = mailText({ art: 'freigegeben', wer: 'Helene', seiten: ['A', 'B', 'C'] }, LINK);
    expect(mehr.betreff).toBe('Website: 3 Seiten sind freigegeben');
    expect(mehr.html).toContain('<li>„A“</li><li>„B“</li><li>„C“</li>');
    expect(mehr.html).toContain(`href="${LINK}"`);
  });

  it('HTML-Schutz: Titel, Namen und Anmerkung bleiben Text – nichts davon wird als Tag gelesen', () => {
    const boese = '<script>alert(1)</script>';
    for (const t of [
      mailText({ art: 'eingereicht', wer: boese, seite: boese }, LINK),
      mailText({ art: 'loeschenAngefragt', wer: boese, seite: boese }, LINK),
      mailText({ art: 'zurueck', wer: boese, seite: boese, anmerkung: boese }, LINK),
      mailText({ art: 'freigegeben', wer: boese, seiten: [boese] }, LINK),
      mailText({ art: 'freigegeben', wer: boese, seiten: [boese, boese] }, LINK),
    ]) {
      expect(t.html).not.toContain('<script>');
      expect(t.html).toContain('&lt;script&gt;');
    }
  });

  it('der Betreff ist reiner Text: einzeilig, nicht HTML-geschützt (sonst stünde „&lt;“ im Betreff)', () => {
    const t = mailText({ art: 'eingereicht', wer: 'Rita', seite: 'A & B\nzwei <Zeilen>' }, LINK);
    expect(t.betreff).toBe('Website: „A & B zwei <Zeilen>“ wartet auf Freigabe');
    expect(t.betreff).not.toMatch(/[\r\n]/);
  });

  it('der Link steht im href geschützt (ein Anführungszeichen bricht nicht aus dem Attribut aus)', () => {
    const t = mailText({ art: 'eingereicht', wer: 'Rita', seite: 'A' }, 'https://x/"onclick="a');
    expect(t.html).not.toContain('"onclick="');
    expect(t.html).toContain('&quot;onclick=');
  });

  it('ohne Namen: „Jemand“ statt eines leeren Satzanfangs', () => {
    const t = mailText({ art: 'eingereicht', wer: '  ', seite: 'A' }, LINK);
    expect(t.html).toMatch(/^<p>Jemand hat/);
  });
});

// ── W3b-4c: Mails je Bereich ─────────────────────────────────────────────────────────────────────────────────────────

describe('W3b-4c: Leitung von U und Leitung der Website zusammen', () => {
  /** Rollen der Gruppenart der Jugend – andere Zahlen als die der Website. */
  const JUGEND_LEITER = 26;
  const jugend = [m(8, JUGEND_LEITER, 'j@example.org'), m(9, 25), m(1, JUGEND_LEITER)];
  /** Die Leitung der Website, wie sie im Wert `website-empfaenger` steht: nur IDs. */
  const website = [{ personId: 1 }, { personId: 2 }];

  it('leitungVon: nur die Leitungs-Rollen – der Handelnde wird hier NICHT herausgenommen', () => {
    expect(leitungVon(jugend, [JUGEND_LEITER]).map((p) => p.personId)).toEqual([8, 1]);
  });

  it('Vereinigung: Leitung von U und der Website, je Person einmal (die erste Fundstelle mit Adresse gilt)', () => {
    const an = ohneMich([leitungVon(jugend, [JUGEND_LEITER]), website], 9);
    expect(an).toEqual([{ personId: 8, email: 'j@example.org' }, { personId: 1 }, { personId: 2 }]);
  });

  it('der Handelnde steht nur in der Leitung der Website (der Normalfall: der Wert enthält sie selbst) – keine Mail an ihn', () => {
    const an = ohneMich([leitungVon([m(8, JUGEND_LEITER)], [JUGEND_LEITER]), website], 2);
    expect(an.map((p) => p.personId)).toEqual([8, 1]);
  });

  it('der Handelnde steht in BEIDEN Listen – keine Mail an ihn', () => {
    const an = ohneMich([leitungVon(jugend, [JUGEND_LEITER]), website], 1);
    expect(an.map((p) => p.personId)).toEqual([8, 2]);
  });

  it('nur der Handelnde selbst: niemand', () => {
    expect(ohneMich([[m(1, JUGEND_LEITER)], [{ personId: 1 }]], 1)).toEqual([]);
  });

  it('leitungEmpfaenger ist dieselbe Regel (Hülle) – gleiches Ergebnis wie leitungVon + ohneMich', () => {
    const mitglieder = [m(1, 16), m(2, 17), m(5, 15)];
    expect(leitungEmpfaenger(mitglieder, [16, 17], 1)).toEqual(
      ohneMich([leitungVon(mitglieder, [16, 17])], 1),
    );
  });
});

describe('W3b-4c: mit welcher Gruppe gesendet wird (`mailGruppe`)', () => {
  const WEBSITE = 344;
  const JUGEND = 347;
  const KINDER = 348;

  it('wer alle Seiten sieht (Leitung, Redakteur der Website): die Website-Gruppe – auch bei einer Seite eines Bereichs', () => {
    expect(mailGruppe(WEBSITE_LEITUNG, WEBSITE, JUGEND)).toBe(WEBSITE);
    expect(mailGruppe(WEBSITE_REDAKTEUR, WEBSITE, null)).toBe(WEBSITE);
  });

  it('nur über Bereiche dabei: der Bereich der Seite, wenn man ihn sieht', () => {
    expect(mailGruppe({ sieht: [KINDER, JUGEND], leitet: [] }, WEBSITE, JUGEND)).toBe(JUGEND);
  });

  it('Bereich der Seite nicht unter den eigenen (oder Seite der Website): der erste eigene Bereich', () => {
    expect(mailGruppe({ sieht: [KINDER, JUGEND], leitet: [] }, WEBSITE, 999)).toBe(KINDER);
    expect(mailGruppe({ sieht: [KINDER], leitet: [] }, WEBSITE, null)).toBe(KINDER);
  });

  it('ohne Bereiche oder ohne Zugang: die Website-Gruppe', () => {
    expect(mailGruppe({ sieht: [], leitet: [] }, WEBSITE, JUGEND)).toBe(WEBSITE);
    expect(mailGruppe(null, WEBSITE, JUGEND)).toBe(WEBSITE);
  });

  it('aus dem echten Zugang (`zugangFuer`): Jugend-Redakteur sendet mit der Jugend', () => {
    const z = zugangFuer({
      admin: false,
      schreibt: [20],
      website: { gruppe: WEBSITE, entwuerfe: 20, veroeffentlicht: 21 },
      untergruppen: [{ gruppe: JUGEND, kategorie: 30 }],
      meineGruppen: [JUGEND],
    });
    expect(mailGruppe(z, WEBSITE, JUGEND)).toBe(JUGEND);
  });
});

describe('W3b-4c: Mailtext nennt den Bereich', () => {
  it('Einreichen mit Bereich: „… im Bereich „Website – Jugend“ zur Prüfung eingereicht“; Betreff unverändert', () => {
    const t = mailText(
      { art: 'eingereicht', wer: 'Spike', seite: 'Jugendabend', bereich: 'Website – Jugend' },
      LINK,
    );
    expect(t.html).toContain(
      '<p>Spike hat die Seite „Jugendabend“ im Bereich „Website – Jugend“ zur Prüfung eingereicht. Du findest sie im Reiter „Freigaben“.</p>',
    );
    expect(t.betreff).toBe('Website: „Jugendabend“ wartet auf Freigabe');
  });

  it('Löschen anfragen mit Bereich', () => {
    const t = mailText(
      { art: 'loeschenAngefragt', wer: 'Spike', seite: 'Alte Seite', bereich: 'Website – Jugend' },
      LINK,
    );
    expect(t.html).toContain(
      'Spike bittet darum, die Seite „Alte Seite“ im Bereich „Website – Jugend“ zu löschen.',
    );
    expect(t.betreff).toBe('Website: „Alte Seite“ – Löschen angefragt');
  });

  it('der Bereichsname ist getippt – `<script>` bleibt Text', () => {
    const t = mailText(
      { art: 'eingereicht', wer: 'Spike', seite: 'A', bereich: '<script>x</script>' },
      LINK,
    );
    expect(t.html).not.toContain('<script>');
    expect(t.html).toContain('im Bereich „&lt;script&gt;x&lt;/script&gt;“');
  });

  it('ohne Bereich: Text und Betreff exakt wie bisher (Stand vor W3b-4c)', () => {
    expect(
      mailText({ art: 'eingereicht', wer: 'Rita Redakteurin', seite: 'Jugendabend' }, LINK),
    ).toEqual({
      betreff: 'Website: „Jugendabend“ wartet auf Freigabe',
      html: '<p>Rita Redakteurin hat die Seite „Jugendabend“ zur Prüfung eingereicht. Du findest sie im Reiter „Freigaben“.</p><p><a href="https://ecg.church.tools/ccm/website/">Website in ChurchTools öffnen</a></p>',
    });
    expect(
      mailText({ art: 'loeschenAngefragt', wer: 'Rita <b>', seite: 'Alte <i>Seite' }, LINK),
    ).toEqual({
      betreff: 'Website: „Alte <i>Seite“ – Löschen angefragt',
      html: '<p>Rita &lt;b&gt; bittet darum, die Seite „Alte &lt;i&gt;Seite“ zu löschen. Entscheiden kannst du im Reiter „Freigaben“.</p><p><a href="https://ecg.church.tools/ccm/website/">Website in ChurchTools öffnen</a></p>',
    });
  });
});

describe('W3b-4c: Alles freigeben – Bereich der ersten Seite je Person', () => {
  it('die Mail trägt den Bereich der ersten Seite dieser Person', () => {
    expect(
      freigabeMails(
        [
          { titel: 'A', einreicher: 5, bereich: 347 },
          { titel: 'B', einreicher: 6 },
          { titel: 'C', einreicher: 5, bereich: null },
        ],
        1,
      ),
    ).toEqual([
      { personId: 5, seiten: ['A', 'C'], bereich: 347 },
      { personId: 6, seiten: ['B'], bereich: null },
    ]);
  });
});
