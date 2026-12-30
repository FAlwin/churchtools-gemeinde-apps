import { describe, expect, it } from 'vitest';
import {
  GAESTE_OHNE_ZAHL,
  begrenzungText,
  anhebungErlaubt,
  anhebungFrage,
  nachrueckText,
  noetigeAnhebung,
  eigeneGrenze,
  freiText,
  grenzLage,
  sollGrenze,
  sperrzahl,
  vollText,
  zuVielText,
  type Begrenzung,
} from './begrenzung';
import { einstellungenAlsText, einstellungenLesen } from './formular';
import { platzPlan, platzStandAus } from './oeffentlich';
import { neueEinstellungen } from './vorlagen';

const b = (anmeldungen: number, personen: number | null = null): Begrenzung => ({
  anmeldungen,
  personen,
});
const familie = (x?: Begrenzung) => ({ wer: 'familie' as const, begrenzung: x });
const einzeln = (x?: Begrenzung) => ({ wer: 'einzeln' as const, begrenzung: x });
const z = (anmeldungen: number, belegt: number, wartend = 0) => ({ anmeldungen, belegt, wartend });

/** Nimmt ChurchTools bei dieser Grenze noch jemanden mit Platz an? */
const nimmtAn = (max: number | null, belegt: number) => max === null || belegt < max;

describe('sollGrenze – was in ChurchTools stehen soll', () => {
  it('ohne Begrenzung nach Anmeldungen gibt es nichts zu tun', () => {
    expect(sollGrenze(familie(), z(30, 90))).toBeUndefined();
  });

  it('offen: die eigene Personen-Grenze bzw. keine', () => {
    expect(sollGrenze(familie(b(20)), z(19, 60))).toBeNull();
    expect(sollGrenze(familie(b(20, 80)), z(19, 60))).toBe(80);
  });

  it('voll: 20 Anmeldungen mit 62 Personen → 20, nicht 62', () => {
    expect(sollGrenze(familie(b(20)), z(20, 62))).toBe(20);
  });

  it('Einzelabsage: eine Person aus einer Familie weniger öffnet nichts – auch nicht vor dem nächsten Zählen', () => {
    const grenze = sollGrenze(familie(b(20)), z(20, 62))!;
    expect(nimmtAn(grenze, 61)).toBe(false);
    expect(nimmtAn(sollGrenze(familie(b(20)), z(20, 61))!, 61)).toBe(false);
  });

  it('Familienabsage: offen; die eigene Personen-Grenze kommt zurück', () => {
    expect(sollGrenze(familie(b(20)), z(19, 58))).toBeNull();
    expect(sollGrenze(familie(b(20, 70)), z(19, 58))).toBe(70);
  });

  it('Familienabsage, aber jemand wartet: bleibt zu', () => {
    const grenze = sollGrenze(familie(b(20, 70)), z(19, 58, 3))!;
    expect(nimmtAn(grenze, 58)).toBe(false);
  });

  it('jemand wartet, und alle anderen sind einzeln: auch dann zu (19 von 20)', () => {
    expect(nimmtAn(sollGrenze(familie(b(20)), z(19, 19, 1))!, 19)).toBe(false);
  });

  it('überbucht mit lauter Einzelnen: Eine Absage (21 von 20) öffnet nichts', () => {
    const grenze = sollGrenze(familie(b(20)), z(22, 22))!;
    expect(grenze).toBe(20);
    expect(nimmtAn(grenze, 21)).toBe(false);
  });

  it('Grenze erhöht: sofort offen, mit Wartenden erst nach dem Nachrücken', () => {
    expect(sollGrenze(familie(b(25)), z(20, 62))).toBeNull();
    expect(nimmtAn(sollGrenze(familie(b(25)), z(20, 62, 2))!, 62)).toBe(false);
  });

  it('jeder meldet nur sich selbst an: gilt von Anfang an, die kleinere Grenze zählt', () => {
    expect(sollGrenze(einzeln(b(20)), z(0, 0))).toBe(20);
    expect(sollGrenze(einzeln(b(20, 15)), z(3, 3))).toBe(15);
    expect(sollGrenze(einzeln(b(20, 30)), z(3, 3))).toBe(20);
  });

  it('eine kleinere eigene Personen-Grenze wird durch die Sperre nie größer', () => {
    expect(sollGrenze(familie(b(20, 10)), z(20, 20))).toBe(10);
  });

  it('nie 0: Das könnte ChurchTools als „unbegrenzt“ lesen', () => {
    expect(sperrzahl({ grenze: 20, anmeldungen: 0, belegt: 0 })).toBe(1);
  });
});

describe('eigeneGrenze – für Kopie und Vorlage', () => {
  it('nach Personen: was in ChurchTools steht; nach Anmeldungen nie die Sperrzahl', () => {
    expect(eigeneGrenze(familie(), 40)).toBe(40);
    expect(eigeneGrenze(familie(b(20)), 20)).toBeNull();
    expect(eigeneGrenze(familie(b(20, 70)), 20)).toBe(70);
    expect(eigeneGrenze(einzeln(b(20)), 1)).toBe(20);
  });
});

describe('grenzLage – eine Regel für alle Anzeigen', () => {
  it('nach Personen wie bisher', () => {
    expect(grenzLage(familie(), z(4, 9, 2), 10)).toMatchObject({
      nach: 'personen',
      voll: false,
      frei: 1,
      zuViel: 0,
      wartenTrotzPlatz: true,
    });
    expect(grenzLage(familie(), z(4, 10, 2), 10)).toMatchObject({
      voll: true,
      frei: 0,
      wartenTrotzPlatz: false,
    });
    expect(grenzLage(undefined, z(1, 3, 1), null)).toMatchObject({
      voll: false,
      frei: null,
      wartenTrotzPlatz: true,
    });
    // Nach Personen gab es nie ein „zu viel“ – das bleibt so (z. B. Grenze nachträglich gesenkt).
    expect(grenzLage(familie(), z(4, 12), 10)).toMatchObject({ voll: true, frei: 0, zuViel: 0 });
  });

  it('nach Anmeldungen: Die Sperrzahl in ChurchTools spielt keine Rolle', () => {
    expect(grenzLage(familie(b(20)), z(19, 58, 3), 19)).toMatchObject({
      nach: 'anmeldungen',
      grenze: 20,
      voll: false,
      frei: 1,
      wartenTrotzPlatz: true,
    });
    expect(grenzLage(familie(b(20)), z(20, 62, 3), 20)).toMatchObject({
      voll: true,
      frei: 0,
      zuViel: 0,
      wartenTrotzPlatz: false,
    });
  });

  it('überbucht: so viele zu viel', () => {
    const l = grenzLage(familie(b(20)), z(22, 70), null);
    expect(l).toMatchObject({ voll: true, frei: 0, zuViel: 2 });
    expect(zuVielText(l)).toBe('22 von 20 Anmeldungen, 2 zu viel');
  });

  it('die zusätzliche Personen-Grenze macht auch voll', () => {
    expect(grenzLage(familie(b(20, 60)), z(18, 60), 60)).toMatchObject({ voll: true, frei: 0 });
  });
});

describe('noetigeAnhebung – muss zuerst die Grenze steigen?', () => {
  const eine = (anmeldungen: number, personen = 1) => ({ personen, anmeldungen });
  const voll = grenzLage(familie(b(20, 70)), z(20, 62), 20);
  it('neue Anmeldung bei voller Zahl: um eine – eine Familie zählt auch nur einmal', () => {
    expect(noetigeAnhebung(voll, eine(1))).toEqual({ anmeldungen: { von: 20, auf: 21 } });
    expect(noetigeAnhebung(voll, eine(1, 4))).toEqual({ anmeldungen: { von: 20, auf: 21 } });
  });
  it('dazu zu einer bestehenden: Die Zahl der Anmeldungen bleibt', () => {
    expect(noetigeAnhebung(voll, eine(0))).toBeNull();
  });
  it('die zusätzliche Personen-Grenze gilt für beide', () => {
    const l = grenzLage(familie(b(20, 62)), z(18, 62), 62);
    expect(noetigeAnhebung(l, eine(0))).toEqual({ personen: { von: 62, auf: 63 } });
  });
  it('beide Grenzen auf einmal', () => {
    const l = grenzLage(familie(b(20, 62)), z(20, 61), 62);
    expect(noetigeAnhebung(l, eine(1, 3))).toEqual({
      anmeldungen: { von: 20, auf: 21 },
      personen: { von: 62, auf: 64 },
    });
  });
  it('nach Personen: um die fehlende Zahl; mit Platz oder ohne Grenze nichts', () => {
    expect(noetigeAnhebung(grenzLage(familie(), z(3, 10), 10), eine(0))).toEqual({
      personen: { von: 10, auf: 11 },
    });
    expect(noetigeAnhebung(grenzLage(familie(), z(3, 9), 10), eine(1, 3))).toEqual({
      personen: { von: 10, auf: 12 },
    });
    expect(noetigeAnhebung(grenzLage(familie(), z(3, 9), 10), eine(1))).toBeNull();
    expect(noetigeAnhebung(grenzLage(familie(), z(3, 9), null), eine(1))).toBeNull();
  });
  it('Altfall 22 von 20: auf 23', () => {
    expect(noetigeAnhebung(grenzLage(familie(b(20)), z(22, 60), 20), eine(1))).toEqual({
      anmeldungen: { von: 20, auf: 23 },
    });
  });

  it('ein Ja gilt nur von derselben Grenze aus und nie für mehr', () => {
    const p = (von: number, auf: number) => ({ personen: { von, auf } });
    expect(anhebungErlaubt(p(10, 11), p(10, 11))).toBe(true);
    expect(anhebungErlaubt(p(10, 11), p(10, 12))).toBe(true);
    expect(anhebungErlaubt(p(10, 12), p(10, 11))).toBe(false);
    expect(anhebungErlaubt(p(9, 11), p(10, 11))).toBe(false);
    expect(anhebungErlaubt(p(10, 11), null)).toBe(false);
    expect(anhebungErlaubt({ ...p(10, 11), anmeldungen: { von: 1, auf: 2 } }, p(10, 11))).toBe(
      false,
    );
  });

  it('Worte: warum, und die Frage', () => {
    const fragen = (
      l: Parameters<typeof vollText>[0],
      dazu: Parameters<typeof noetigeAnhebung>[1],
    ) => {
      const a = noetigeAnhebung(l, dazu)!;
      return `${vollText(l, a)} ${anhebungFrage(l, a)}`;
    };
    expect(fragen(grenzLage(familie(), z(3, 20), 20), eine(1))).toBe(
      'Kein Platz frei (20 von 20 belegt). Grenze von 20 auf 21 Plätze anheben?',
    );
    expect(fragen(grenzLage(familie(), z(3, 19), 20), eine(1, 3))).toBe(
      'Nur noch 1 Platz frei (19 von 20 belegt). Grenze von 20 auf 22 Plätze anheben?',
    );
    expect(fragen(voll, eine(1))).toBe(
      'Es ist voll (20 von 20 Anmeldungen). Grenze von 20 auf 21 Anmeldungen anheben?',
    );
    expect(fragen(grenzLage(familie(b(20, 62)), z(20, 62), 62), eine(1))).toBe(
      'Es ist voll (20 von 20 Anmeldungen). Grenze von 20 auf 21 Anmeldungen und von 62 auf 63 Personen anheben?',
    );
    expect(fragen(grenzLage(familie(b(20, 62)), z(18, 62), 62), eine(0))).toBe(
      'Kein Platz frei (62 von 62 Personen). Grenze von 62 auf 63 Personen anheben?',
    );
  });
});

describe('Rest einer Familie wartet (blauer Hinweis)', () => {
  it('voll nach Anmeldungen, aber jemand gehört zu einer mit Platz → bleibt an', () => {
    const l = grenzLage(familie(b(20)), { ...z(20, 62, 3), nachzuegler: 1 }, 20);
    expect(l).toMatchObject({ voll: true, wartenTrotzPlatz: true });
    expect(nachrueckText(l)).toBe('Rest einer Anmeldung wartet');
  });
  it('sind auch die Personen voll oder wird nach Personen begrenzt → aus', () => {
    const n = { ...z(20, 62, 3), nachzuegler: 1 };
    expect(grenzLage(familie(b(20, 62)), n, 62).wartenTrotzPlatz).toBe(false);
    expect(grenzLage(familie(), n, 62).wartenTrotzPlatz).toBe(false);
  });
});

describe('Worte', () => {
  it('frei', () => {
    expect(freiText({ nach: 'personen', frei: 1 })).toBe('1 Platz frei');
    expect(freiText({ nach: 'personen', frei: 3 })).toBe('3 Plätze frei');
    expect(freiText({ nach: 'anmeldungen', frei: 1 })).toBe('Platz für 1 Anmeldung');
    expect(freiText({ nach: 'anmeldungen', frei: 2 })).toBe('Platz für 2 Anmeldungen');
    expect(freiText({ nach: 'anmeldungen', frei: null })).toBeNull();
  });
  it('eingestellt', () => {
    expect(begrenzungText(b(20))).toBe('höchstens 20 Anmeldungen');
    expect(begrenzungText(b(1, 60))).toBe(
      'höchstens 1 Anmeldung, zusätzlich höchstens 60 Personen',
    );
  });
});

describe('Gäste – das Formular bleibt unberührt', () => {
  const gesperrt = { maxMemberCount: 20, currentMemberCount: 62 };
  it('Grenze unter der Belegung: 0 frei, nie negativ – alle auf die Warteliste bzw. keiner', () => {
    const mit = platzStandAus({ ...gesperrt, allowWaitinglist: true });
    expect(mit.freiePlaetze).toBe(0);
    expect(platzPlan(mit, 2)).toEqual(['warteliste', 'warteliste']);
    expect(platzPlan(platzStandAus({ ...gesperrt, allowWaitinglist: false }), 1)).toEqual(['kein']);
  });
  it('„wenn knapp, unter 1“: vorher keine Zahl, voll „ausgebucht“', () => {
    const zeigt = (frei: number) =>
      GAESTE_OHNE_ZAHL.zeigen === 'knapp' && frei < GAESTE_OHNE_ZAHL.knappUnter;
    expect(zeigt(1)).toBe(false);
    expect(zeigt(0)).toBe(true);
  });
});

describe('Speichern', () => {
  it('geht durch die Beschreibung und zurück; ohne Angabe bleibt sie weg', () => {
    const e = neueEinstellungen('einfach');
    expect(einstellungenLesen(einstellungenAlsText(e))).not.toHaveProperty('begrenzung');
    const mit = { ...e, begrenzung: b(20, 60) };
    expect(einstellungenLesen(einstellungenAlsText(mit))?.begrenzung).toEqual(b(20, 60));
  });
});
