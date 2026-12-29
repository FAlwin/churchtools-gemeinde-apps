import { describe, expect, it } from 'vitest';
import {
  BESCHREIBUNG_MAX,
  EINSTELLUNGEN_KENNUNG,
  einstellungenAlsText,
  einstellungenLesen,
  einstellungenPacken,
} from './formular';
import { alsVorlage } from './vorlagenAblage';
import { neueEinstellungen } from './vorlagen';
import {
  gleicheLinks,
  linkAdresseAus,
  linksFuer,
  linksSauber,
  linksVeraltet,
  mitEigenenLinks,
  mitGemeindeLinks,
} from './rechtsLinks';

const G = {
  impressum: 'https://gemeinde.de/impressum',
  datenschutz: 'https://gemeinde.de/datenschutz',
};
const CAMP = 'https://camp.de/impressum';

describe('linkAdresseAus', () => {
  it('http und https, ohne Protokoll wird https ergänzt; zweimal angewandt ändert sich nichts', () => {
    for (const [ein, aus] of [
      ['gemeinde.de/impressum', 'https://gemeinde.de/impressum'],
      [' https://www.gemeinde.de/a?x=1#y ', 'https://www.gemeinde.de/a?x=1#y'],
      ['http://gemeinde.de', 'http://gemeinde.de'],
    ]) {
      expect(linkAdresseAus(ein)).toBe(aus);
      expect(linkAdresseAus(aus)).toBe(aus);
    }
  });

  it('alles andere ist keine Adresse', () => {
    for (const x of [
      '',
      '   ',
      'impressum',
      'javascript:alert(1)',
      'javascript://gemeinde.de/%0aalert(1)',
      'data:text/html,x',
      'mailto:info@gemeinde.de',
      'https://nutzer:geheim@gemeinde.de/',
      'https://gemeinde.de/mit leer',
      `https://gemeinde.de/${'a'.repeat(300)}`,
      null,
      42,
    ])
      expect(linkAdresseAus(x), String(x)).toBeNull();
  });
});

describe('Vorrang und Übernahme', () => {
  it('je Link einzeln: der eigene geht vor, sonst gilt der der Gemeinde', () => {
    expect(linksFuer({})).toEqual({});
    expect(linksFuer({ gemeindeLinks: G })).toEqual(G);
    expect(linksFuer({ gemeindeLinks: G, eigeneLinks: { impressum: CAMP } })).toEqual({
      impressum: CAMP,
      datenschutz: G.datenschutz,
    });
  });

  it('Gemeinde bekannt: ihre Links ersetzen die alten, eigene bleiben unberührt', () => {
    const e = { gemeindeLinks: { impressum: 'https://alt.de/' }, eigeneLinks: { impressum: CAMP } };
    expect(mitGemeindeLinks(e, G)).toEqual({ gemeindeLinks: G, eigeneLinks: { impressum: CAMP } });
  });

  it('Gemeinde bekannt und leer: die alten verschwinden; nicht bekannt: sie bleiben', () => {
    expect('gemeindeLinks' in mitGemeindeLinks({ gemeindeLinks: G }, {})).toBe(false);
    expect(mitGemeindeLinks({ gemeindeLinks: G }, undefined)).toEqual({ gemeindeLinks: G });
  });

  it('eigene setzen und wieder leeren; leere und kaputte Eingaben zählen nicht', () => {
    const e = mitEigenenLinks({ gemeindeLinks: G }, { impressum: 'camp.de/impressum' });
    expect(e).toEqual({ gemeindeLinks: G, eigeneLinks: { impressum: CAMP } });
    expect(mitEigenenLinks(e, { impressum: ' ', datenschutz: 'kaputt' })).toEqual({
      gemeindeLinks: G,
    });
    expect(linksSauber('x')).toEqual({});
    expect(gleicheLinks(G, { ...G })).toBe(true);
  });

  it('veraltet nur, wenn es im Formular einen Unterschied macht', () => {
    const neu = { ...G, impressum: 'https://gemeinde.de/neu' };
    expect(linksVeraltet({}, G)).toBe(true);
    expect(linksVeraltet({ gemeindeLinks: G }, neu)).toBe(true);
    expect(linksVeraltet({ gemeindeLinks: G }, {})).toBe(true);
    expect(linksVeraltet({ gemeindeLinks: G }, G)).toBe(false);
    expect(linksVeraltet({ gemeindeLinks: G }, undefined)).toBe(false);
    expect(linksVeraltet({ gemeindeLinks: G, eigeneLinks: { impressum: CAMP } }, neu)).toBe(false);
  });
});

describe('in den Einstellungen der Veranstaltung', () => {
  const e = {
    ...neueEinstellungen('freizeit'),
    gemeindeLinks: G,
    eigeneLinks: { impressum: CAMP },
  };

  it('schreiben und lesen; ältere Einstellungen ohne die Felder bleiben, wie sie sind', () => {
    expect(einstellungenLesen(einstellungenAlsText(e))).toEqual(e);
    const alt = neueEinstellungen('freizeit');
    const gelesen = einstellungenLesen(einstellungenAlsText(alt))!;
    expect(gelesen).toEqual(alt);
    expect('gemeindeLinks' in gelesen || 'eigeneLinks' in gelesen).toBe(false);
  });

  it('eine kaputte Angabe kippt nur sich selbst, nicht den anderen Link und nicht die Einstellungen', () => {
    const lesen = (gemeindeLinks: unknown) =>
      einstellungenLesen(
        EINSTELLUNGEN_KENNUNG + JSON.stringify({ ...neueEinstellungen('freizeit'), gemeindeLinks }),
      );
    expect(lesen({ ...G, impressum: 'javascript:alert(1)' })?.gemeindeLinks).toEqual({
      datenschutz: G.datenschutz,
    });
    expect(lesen('kaputt')).toEqual(neueEinstellungen('freizeit'));
  });

  it('Vorlage: eigene Links kommen mit, die der Gemeinde nicht', () => {
    const v = alsVorlage(e);
    expect(v.eigeneLinks).toEqual({ impressum: CAMP });
    expect('gemeindeLinks' in v).toBe(false);
  });

  it('Platz: vier verschiedene, lange Adressen kosten unter 6 % der Beschreibung', () => {
    const lang = (host: string) => ({
      impressum: `https://www.${host}/ueber-uns/rechtliches/impressum/`,
      datenschutz: `https://www.${host}/ueber-uns/rechtliches/datenschutzerklaerung/`,
    });
    const ohne = neueEinstellungen('freizeit');
    const mit = {
      ...ohne,
      gemeindeLinks: lang('evangelische-freikirche-musterstadt.de'),
      eigeneLinks: lang('sommerlager-musterland.org'),
    };
    const mehr = einstellungenPacken(mit).length - einstellungenPacken(ohne).length;
    expect(mehr).toBeLessThan(BESCHREIBUNG_MAX * 0.06);
  });
});
