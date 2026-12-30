import { describe, expect, it } from 'vitest';
import {
  GAESTE_OHNE_ZAHL,
  begrenzungText,
  danachText,
  eigeneGrenze,
  freiText,
  grenzLage,
  sollGrenze,
  sperrzahl,
  ueberGrenze,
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

describe('ueberGrenze – passt noch jemand?', () => {
  const voll = grenzLage(familie(b(20, 70)), z(20, 62), 20);
  it('neue Anmeldung bei voller Zahl: über den Anmeldungen', () => {
    expect(ueberGrenze(voll, true)).toBe('anmeldungen');
    expect(danachText(voll, 'anmeldungen')).toBe('21 von 20 Anmeldungen');
  });
  it('dazu zu einer bestehenden: Die Zahl der Anmeldungen bleibt', () => {
    expect(ueberGrenze(voll, false)).toBeNull();
  });
  it('die zusätzliche Personen-Grenze gilt für beide', () => {
    const l = grenzLage(familie(b(20, 62)), z(18, 62), 62);
    expect(ueberGrenze(l, false)).toBe('personen');
    expect(danachText(l, 'personen')).toBe('63 von 62 Personen');
  });
  it('nach Personen wie bisher', () => {
    expect(ueberGrenze(grenzLage(familie(), z(3, 10), 10), false)).toBe('personen');
    expect(ueberGrenze(grenzLage(familie(), z(3, 9), 10), true)).toBeNull();
    expect(ueberGrenze(grenzLage(familie(), z(3, 9), null), true)).toBeNull();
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
