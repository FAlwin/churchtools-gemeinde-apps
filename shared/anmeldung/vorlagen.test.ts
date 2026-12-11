// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  einstellungenAlsText,
  einstellungenLesen,
  geburtsdatumAn,
  pruefeFormular,
} from './formular';
import { LEER, neueEinstellungen, VORLAGEN, type Vorlage } from './vorlagen';
import { STANDARD_BEZAHLUNG } from './bezahlung';
import { kastenVon, mitKasten, type Kasten } from './teilnehmende';
import { EMPFOHLEN } from './baukasten';

describe('Vorlagen (A3, #486)', () => {
  it('jede Vorlage ergibt gültige Einstellungen, die die Beschreibung hin und zurück überstehen', () => {
    for (const v of VORLAGEN) {
      const e = neueEinstellungen(v.id);
      expect(einstellungenLesen(einstellungenAlsText(e))).toEqual(e);
    }
  });
  it('Kinder: Kinder melden sich an, Geburtsdatum Pflicht; einfach: Familien, ohne Geburtsdatum', () => {
    expect(neueEinstellungen('kinder').wer).toBe('kinder');
    expect(geburtsdatumAn(neueEinstellungen('kinder').formular)).toBe(true);
    expect(geburtsdatumAn(neueEinstellungen('freizeit').formular)).toBe(true);
    expect(neueEinstellungen('einfach').wer).toBe('familie');
    expect(geburtsdatumAn(neueEinstellungen('einfach').formular)).toBe(false);
  });
  it('Kinder (A6-2b): Erziehungsberechtigte und Unterschrift als Pflicht, je Anmeldung, eingeordnet wie im Baukasten', () => {
    const ids = neueEinstellungen('kinder').formular.anmeldung.map((f) => f.id);
    // Dieselbe Regel wie beim Antippen einer Kachel: vor die Bemerkungen, die den Bereich abschließen.
    expect(ids.slice(-5)).toEqual(['eltern', 'sign', 'note', 'price', 'priv']);
    for (const f of neueEinstellungen('kinder').formular.anmeldung.filter((x) =>
      ['eltern', 'sign'].includes(x.id),
    ))
      expect(f.zustand).toBe('pflicht');
    for (const v of ['einfach', 'freizeit'] as const)
      expect(neueEinstellungen(v).formular.anmeldung.some((f) => f.id === 'eltern')).toBe(false);
  });
  it('Start: ohne Termin, kostenlos, Löschfrist 3 Monate', () => {
    const e = neueEinstellungen('einfach');
    expect(e.termin).toBeNull();
    expect(e.preis.grundpreis.betragCent).toBe(0);
    expect(e.loeschfristMonate).toBe(3);
    expect(e.bezahlung).toEqual(STANDARD_BEZAHLUNG);
  });
  it('jede neue Veranstaltung hat ihre eigene Bezahlung (kein geteiltes Objekt)', () => {
    const a = neueEinstellungen('einfach');
    a.bezahlung.iban = 'DE89370400440532013000';
    expect(neueEinstellungen('einfach').bezahlung.iban).toBe('');
    expect(STANDARD_BEZAHLUNG.iban).toBe('');
  });
});

describe('Leer beginnen und die Bausteine der Teilnehmenden (A5)', () => {
  const nichtAus = (e: ReturnType<typeof neueEinstellungen>, bereich: 'anmeldung' | 'person') =>
    e.formular[bereich].filter((f) => f.zustand !== 'aus').map((f) => f.id);

  it('Leer: eine Person, nur Name, E-Mail und Datenschutz (der Preisbereich ist unsichtbar, bis es Preise gibt)', () => {
    const e = neueEinstellungen('leer');
    expect(e.wer).toBe('einzeln');
    expect(kastenVon(e.wer)).toBeNull();
    // Der Preis ist kein Baustein der Leiste und erscheint im Formular erst mit Auswahl oder Extras.
    expect(nichtAus(e, 'anmeldung').filter((id) => id !== 'price')).toEqual([
      'name',
      'mail',
      'priv',
    ]);
    expect(nichtAus(e, 'person')).toEqual(['pname']);
    expect(e.preis.grundpreis.art).toBe('fest');
    expect(e.preis.extras).toEqual([]);
    expect(e.gestaltung.vorlage).toBe('klassisch');
  });

  it('Leer ist ein gültiges Formular und übersteht die Beschreibung hin und zurück', () => {
    const e = neueEinstellungen('leer');
    expect(pruefeFormular(e.formular)).toEqual([]);
    expect(einstellungenLesen(einstellungenAlsText(e))).toEqual(e);
  });

  it('Leer: alles, was die Leiste anbietet, ist „aus“, nicht gelöscht – die Bausteine lassen sich hinzufügen', () => {
    const e = neueEinstellungen('leer');
    const alle = [...e.formular.anmeldung, ...e.formular.person];
    for (const b of EMPFOHLEN.filter((x) =>
      ['tel', 'note', 'allergy', 'foto', 'birth'].includes(x.id),
    ))
      expect(alle.find((f) => f.id === b.feld.id)?.zustand, b.id).toBe('aus');
    expect(geburtsdatumAn(e.formular)).toBe(false);
  });

  it('`wer` jeder Vorlage ist genau der Kasten, den die Vorlage meint – über `mitKasten`', () => {
    const erwartet: Record<Vorlage, Kasten> = {
      leer: null,
      einfach: 'weitere',
      kinder: 'kinder',
      freizeit: 'weitere',
    };
    for (const [v, kasten] of Object.entries(erwartet) as [Vorlage, Kasten][]) {
      const e = neueEinstellungen(v);
      expect(kastenVon(e.wer), v).toBe(kasten);
      // Auch der Baustein setzt nichts mehr um: Dieselben Einstellungen kommen heraus.
      expect(mitKasten(e, kasten), v).toEqual(e);
    }
  });

  it('Wächter: `wer` wird in vorlagen.ts nicht von Hand gesetzt (nur der Platzhalter), sondern über `mitKasten`', () => {
    const quelle = readFileSync(new URL('./vorlagen.ts', import.meta.url), 'utf8');
    expect(quelle.match(/\bwer:/g) ?? []).toHaveLength(1);
    expect(quelle).toContain('mitKasten(start, KASTEN[vorlage])');
  });

  it('„Leer“ steht mit Name und Beschreibung wie im Entwurf bereit', () => {
    expect(LEER.id).toBe('leer');
    expect(LEER.name).toBe('Leer beginnen');
    expect(VORLAGEN.map((v) => v.id)).not.toContain('leer');
  });
});
