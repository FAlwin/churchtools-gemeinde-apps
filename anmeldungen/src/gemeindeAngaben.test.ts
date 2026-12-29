import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  HINWEIS_SATZ,
  einstellungenAlsText,
  platzBelegt,
  type OeffentlicheEinstellungen,
} from '@shared/anmeldung/formular';
import type { RechtsLinks } from '@shared/anmeldung/rechtsLinks';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import { NICHTS } from '@ui/anmeldeformular/gemeindeAblage';
import { mitGemeindeAngaben } from './gemeindeAngaben';

/** Adresse, Einladungsgruppe und Leitung prüft `einrichten.test.ts` über das Speichern; hier die Links. */
const gemeinde = vi.hoisted(() => ({
  links: undefined as RechtsLinks | undefined,
  wirft: false,
}));
vi.mock('@ui/anmeldeformular/gemeindeAblage', async (original) => ({
  ...(await original<typeof import('@ui/anmeldeformular/gemeindeAblage')>()),
  gemeindeEinstellungenLesen: async () => {
    if (gemeinde.wirft) throw new Error('ChurchTools antwortet nicht');
    return { ...NICHTS(), ...(gemeinde.links ? { links: gemeinde.links } : {}) };
  },
}));

const ALT = { impressum: 'https://alt.de/impressum' };
const NEU = { impressum: 'https://neu.de/impressum', datenschutz: 'https://neu.de/datenschutz' };
const EIGEN = { impressum: 'https://camp.de/impressum' };
const mit = (e: Partial<OeffentlicheEinstellungen>) => ({ ...neueEinstellungen('einfach'), ...e });
const uebernehmen = (e: OeffentlicheEinstellungen) =>
  mitGemeindeAngaben(e, () => Promise.resolve([]), HINWEIS_SATZ);

beforeEach(() => {
  gemeinde.links = undefined;
  gemeinde.wirft = false;
});

describe('Links der Gemeinde beim Speichern', () => {
  it('kommen in die Veranstaltung, eigene bleiben stehen', async () => {
    gemeinde.links = NEU;
    const e = await uebernehmen(mit({ gemeindeLinks: ALT, eigeneLinks: EIGEN }));
    expect(e.gemeindeLinks).toEqual(NEU);
    expect(e.eigeneLinks).toEqual(EIGEN);
  });

  it('von der Gemeinde entfernt: weg. Nicht bekannt oder nicht erreichbar: der alte Stand bleibt', async () => {
    gemeinde.links = {};
    expect('gemeindeLinks' in (await uebernehmen(mit({ gemeindeLinks: ALT })))).toBe(false);
    gemeinde.links = undefined;
    expect((await uebernehmen(mit({ gemeindeLinks: ALT }))).gemeindeLinks).toEqual(ALT);
    gemeinde.wirft = true;
    expect((await uebernehmen(mit({ gemeindeLinks: ALT }))).gemeindeLinks).toEqual(ALT);
  });

  it('passen neue Links nicht mehr hinein, bleibt die Veranstaltung speicherbar – mit den bisherigen', async () => {
    // Text, der sich kaum packen lässt, bis die Beschreibung fast voll ist.
    let n = 1;
    const zufall = () => {
      n = (n * 48271) % 2147483647;
      return n.toString(36);
    };
    const voll = mit({ gemeindeLinks: ALT });
    voll.gestaltung = { ...voll.gestaltung, text: '' };
    const felder = { ...voll.ctFelder };
    voll.ctFelder = felder;
    while (platzBelegt(voll) < 0.99) felder[zufall()] = 1;
    gemeinde.links = {
      impressum: `https://www.${zufall()}${zufall()}.de/${zufall()}${zufall()}${zufall()}`,
      datenschutz: `https://www.${zufall()}${zufall()}.de/${zufall()}${zufall()}${zufall()}`,
    };
    expect(platzBelegt({ ...voll, gemeindeLinks: gemeinde.links })).toBeGreaterThan(1);
    const e = await uebernehmen(voll);
    expect(e.gemeindeLinks).toEqual(ALT);
    expect(() => einstellungenAlsText(e)).not.toThrow();
  });
});
