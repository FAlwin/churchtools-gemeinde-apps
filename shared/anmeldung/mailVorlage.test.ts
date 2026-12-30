import { describe, expect, it } from 'vitest';
import { gewollteVorlage, hatTextstelle, vorlageEntscheiden, vorlagenAus } from './mailVorlage';

describe('E-Mail-Vorlage der Gemeinde (G3)', () => {
  it('erkennt die Stelle für den Text in beiden Schreibweisen', () => {
    expect(hatTextstelle('<p>{{body}}</p>')).toBe(true);
    expect(hatTextstelle('<p>{{{ body }}}</p>')).toBe(true);
    expect(hatTextstelle('<body>Logo {{bodyText}}</body>')).toBe(false);
  });

  it('liest nur Mail-Schritte', () => {
    expect(
      vorlagenAus([
        { actionKey: 'send-member-email', actionData: { templateId: 29 } },
        { actionKey: 'special:wait', actionData: {} },
        { actionKey: 'send-member-email', actionData: { templateId: null } },
        { actionKey: 'send-member-email' },
      ]),
    ).toEqual([29, null, null]);
  });

  it('die Wahl geht vor, auch „ohne“; ohne Wahl gilt die angehängte', () => {
    expect(gewollteVorlage(30, [29])).toBe(30);
    expect(gewollteVorlage(null, [29])).toBeNull();
    expect(gewollteVorlage(undefined, [null, 29])).toBe(29);
    expect(gewollteVorlage(undefined, [])).toBeNull();
  });

  it('nicht zu sehen: Es bleibt, was hängt – auch eine andere als die gewählte', () => {
    const lage = 'unsichtbar';
    expect(vorlageEntscheiden(29, lage, [29, 29])).toEqual({ vorlage: 29, hinweis: null });
    expect(vorlageEntscheiden(29, lage, [30, 29])).toEqual({ vorlage: 29, hinweis: lage });
    expect(vorlageEntscheiden(29, lage, [30, null])).toEqual({ vorlage: 30, hinweis: lage });
    expect(vorlageEntscheiden(29, lage, [])).toEqual({ vorlage: null, hinweis: lage });
  });

  it('gelöscht oder ohne Textstelle: lieber die Mail ohne Rahmen', () => {
    expect(vorlageEntscheiden(29, 'weg', [29])).toEqual({ vorlage: null, hinweis: 'weg' });
    expect(vorlageEntscheiden(29, 'ohneText', [29])).toEqual({
      vorlage: null,
      hinweis: 'ohneText',
    });
    expect(vorlageEntscheiden(29, 'da', [])).toEqual({ vorlage: 29, hinweis: null });
  });
});
