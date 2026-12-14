import { describe, expect, it } from 'vitest';
import {
  EINLADUNG_BESCHREIBUNG,
  EINLADUNG_HAKEN,
  EINLADUNG_TEXT,
  einladungErlaubt,
  einladungAblaufErkannt,
  einladungAblaufStimmt,
  einladungAenderung,
  einladungAnmeldung,
  einladungSchritte,
  istEinladungGruppe,
  type EinladungGruppeRoh,
} from './einladung';
import { nachweisSchritte } from './nachweise';
import { PasstNicht, type CtFormular } from './senden';
import { istVeranstaltung } from './uebersicht';
import { veranstaltungAus } from './oeffentlich';
import { neueEinstellungen } from './vorlagen';
import { einstellungenAlsText, type Antworten } from './formular';
import { KIND_UNTER } from './zugang';
import { vorJahren } from '../ct/datum';

/** Die Regeln der Einladung zu ChurchTools (Paket L, L4) – ohne Netz. */
const V = { statusId: 2, campusId: 0, departmentId: 1 };
const JETZT = '2026-12-14T10:00:00.000Z';

/** Eine Gruppe, wie „Einrichten“ sie hinterlässt. */
const fertig = (): EinladungGruppeRoh => ({
  id: 9,
  name: 'Zugang zu ChurchTools',
  information: { note: EINLADUNG_BESCHREIBUNG, groupStatusId: 1, groupTypeId: 5 },
  settings: {
    visibility: 'public',
    autoAccept: true,
    emailVerificationMode: 'all',
    sendDefaultSignUpMail: false,
    informLeader: false,
    signUpOpeningDate: JETZT,
    signUpClosingDate: null,
    maxMembers: null,
    newMember: V,
  },
});

describe('Einstellungen der Einladungsgruppe (einladungAenderung)', () => {
  it('eine fertige Gruppe braucht nichts', () => {
    expect(einladungAenderung(fertig(), V, JETZT, true)).toEqual({ rumpf: {}, was: [] });
  });

  it('eine frisch angelegte Gruppe bekommt alles FLACH – Status und Sichtbarkeit erst mit „offen“', () => {
    const neu: EinladungGruppeRoh = { id: 9, information: { groupStatusId: 2 }, settings: {} };
    const zu = einladungAenderung(neu, V, JETZT, false).rumpf;
    expect(zu).toEqual({
      note: EINLADUNG_BESCHREIBUNG,
      autoAccept: true,
      emailVerificationMode: 'all',
      sendDefaultSignUpMail: false,
      signUpOpeningDate: JETZT,
      // Ohne Platzgrenze, ohne Ende, ohne „Leitung informieren“ (nicht gemessen, ob ChurchTools es liefert – fehlt es,
      // gilt es als aus): nichts zu schicken.
      newPersonStatusId: 2,
      newPersonCampusId: 0,
      newPersonDepartmentId: 1,
    });
    expect(Object.values(zu).some((w) => typeof w === 'object' && w !== null)).toBe(false);
    expect(einladungAenderung(neu, V, JETZT, true).rumpf).toMatchObject({
      groupStatusId: 1,
      visibility: 'public',
    });
  });

  it('E121: Bestätigung nur für Bekannte (`existing`, Altbestand) wird auf `all` gestellt – „Einrichten“ holt es nach', () => {
    const g = fertig();
    g.settings!.emailVerificationMode = 'existing';
    expect(einladungAenderung(g, V, JETZT, true)).toEqual({
      rumpf: { emailVerificationMode: 'all' },
      was: ['die Bestätigung per E-Mail für alle'],
    });
    // Ein fehlender Wert gilt nicht als `all`.
    delete g.settings!.emailVerificationMode;
    expect(einladungAenderung(g, V, JETZT, true).rumpf).toEqual({ emailVerificationMode: 'all' });
  });

  it('jede Abweichung einzeln: nicht sofort aufnehmen, Standard-Mail, Ende, Platzgrenze, andere Vorgaben, nicht öffentlich', () => {
    const g = fertig();
    Object.assign(g.settings!, {
      autoAccept: false,
      sendDefaultSignUpMail: true,
      informLeader: true,
      signUpClosingDate: JETZT,
      maxMembers: 10,
      visibility: 'intern',
    });
    g.settings!.newMember = { ...V, campusId: 3 };
    expect(einladungAenderung(g, V, JETZT, true).rumpf).toEqual({
      autoAccept: true,
      sendDefaultSignUpMail: false,
      informLeader: false,
      signUpClosingDate: null,
      maxMembers: null,
      newPersonStatusId: 2,
      newPersonCampusId: 0,
      newPersonDepartmentId: 1,
      visibility: 'public',
    });
  });

  it('ein schon gesetzter Anmeldebeginn bleibt', () => {
    const g = fertig();
    g.settings!.signUpOpeningDate = '2026-01-01T00:00:00Z';
    expect(einladungAenderung(g, V, JETZT, true).was).toEqual([]);
  });
});

describe('Ablauf der Einladungsgruppe', () => {
  it('genau ein Schritt `invite-member` – derselbe Baustein wie bei den Nachweisen', () => {
    const schritte = einladungSchritte();
    expect(schritte).toEqual([{ actionKey: 'invite-member', isEnabled: true, actionData: null }]);
    const nachweis = nachweisSchritte(
      { name: 'X', gueltigJahre: 5, ab: 'einsicht', betreff: 'B', text: 'T' },
      1,
    );
    expect(nachweis[1]).toEqual(schritte[0]);
  });

  it('ein vorhandener Schritt behält seine Nummern; ein umgebauter Ablauf wird nicht erkannt', () => {
    const alt = [{ id: 4, specId: 8, actionKey: 'invite-member' }];
    expect(einladungSchritte(alt)[0]).toMatchObject({ id: 4, specId: 8 });
    expect(einladungAblaufErkannt([])).toBe(true);
    expect(einladungAblaufErkannt(alt)).toBe(true);
    expect(einladungAblaufErkannt([{ actionKey: 'send-member-email' }])).toBe(false);
    expect(einladungSchritte([{ id: 1, actionKey: 'send-member-email' }])[0].id).toBeUndefined();
  });

  it('stimmt nur eingeschaltet und mit genau der Einladung', () => {
    const steps = [{ actionKey: 'invite-member', isEnabled: true }];
    expect(einladungAblaufStimmt({ isEnabled: true, steps })).toBe(true);
    expect(einladungAblaufStimmt({ isEnabled: false, steps })).toBe(false);
    expect(einladungAblaufStimmt({ isEnabled: true, steps: [] })).toBe(false);
    expect(
      einladungAblaufStimmt({
        isEnabled: true,
        steps: [{ actionKey: 'invite-member', isEnabled: false }],
      }),
    ).toBe(false);
  });
});

describe('Die zweite Anmeldung (einladungAnmeldung)', () => {
  const CT: CtFormular = {
    form: [
      { id: 11, type: 'person', name: 'firstName' },
      { id: 12, type: 'person', name: 'lastName' },
      { id: 13, type: 'person', name: 'email' },
      { id: 'p', type: 'privacy', name: 'Datenschutz' },
    ],
  };
  const KONTAKT = { vor: 'Erna', nach: 'Muster', mail: 'erna@beispiel.invalid' };

  it('nur Name, Mail und Datenschutz – Feldnummern aus dem Formular DIESER Gruppe', () => {
    expect(einladungAnmeldung(CT, KONTAKT)).toEqual({
      forms: [
        {
          form: [
            { id: '11', type: 'person', value: 'Erna' },
            { id: '12', type: 'person', value: 'Muster' },
            { id: '13', type: 'person', value: 'erna@beispiel.invalid' },
            { id: 'p', type: 'privacy', value: 'true' },
          ],
        },
      ],
      hasAcceptedPrivacyForSelf: true,
    });
  });

  it('ohne Datenschutz-Feld ohne Datenschutz-Wert; fehlendes Personenfeld oder Kontakt → PasstNicht', () => {
    const ohne = { form: CT.form.slice(0, 3) };
    expect(einladungAnmeldung(ohne, KONTAKT).forms[0].form).toHaveLength(3);
    expect(() => einladungAnmeldung({ form: CT.form.slice(1) }, KONTAKT)).toThrow(PasstNicht);
    expect(() => einladungAnmeldung(CT, { ...KONTAKT, mail: '' })).toThrow(PasstNicht);
    expect(() => einladungAnmeldung(CT, { ...KONTAKT, nach: '' })).toThrow(PasstNicht);
  });
});

describe('E120: die Einladungsgruppe ist keine Veranstaltung', () => {
  it('erkannt an der Beschreibung – auch mit der Gruppenart „Anmeldung“', () => {
    expect(istEinladungGruppe(EINLADUNG_BESCHREIBUNG)).toBe(true);
    expect(istEinladungGruppe('Zugang zu ChurchTools')).toBe(false);
    expect(istVeranstaltung({ beschreibung: EINLADUNG_BESCHREIBUNG, typId: 5 }, 5)).toBe(false);
    // Gegenprobe: eine Untergruppe der Art „Anmeldung“ ohne Einstellungen zählt sonst als (kaputte) Veranstaltung.
    expect(istVeranstaltung({ beschreibung: 'Treffpunkt Parkplatz', typId: 5 }, 5)).toBe(true);
  });

  it('die Seite „Anmelden“ zeigt sie nicht (keine Einstellungen); eine Veranstaltung schon', () => {
    expect(
      veranstaltungAus({ name: 'Zugang', information: { note: EINLADUNG_BESCHREIBUNG } }),
    ).toBe(null);
    const note = einstellungenAlsText({ ...neueEinstellungen('einfach'), einladungGruppe: 9 });
    expect(
      veranstaltungAus({ name: 'Essen', information: { note } })?.einstellungen.einladungGruppe,
    ).toBe(9);
  });

  it('der Text des Hakens: E102 plus „ab 16 Jahren“ (L6, F1)', () => {
    expect(EINLADUNG_HAKEN).toBe(
      'Ich möchte mich künftig auch mit einem Zugang zu ChurchTools anmelden (ab 16 Jahren). Dazu bekomme ich eine Einladung per E-Mail.',
    );
  });

  it('der Satz zum Link (E121) sagt, was die Person tun muss', () => {
    expect(EINLADUNG_TEXT.link).toBe(
      'Für den Zugang zu ChurchTools kommt eine E-Mail mit einem Link. Dort Vor- und Nachnamen eintragen und abschicken – danach folgt die Einladung.',
    );
  });
});

describe('einladungErlaubt (L6, F1) – die eine Regel für Oberfläche und Sendeweg', () => {
  const HEUTE = '2026-12-14';
  /** Ein Formular, das das Geburtsdatum fragt (Vorlage „freizeit“), mit Person 1 und dem gegebenen Geburtstag. */
  const mitGeburt = (birth: unknown, wer: 'einzeln' | 'familie' | 'kinder' = 'familie') => ({
    e: { ...neueEinstellungen('freizeit'), wer },
    a: { anmeldung: {}, personen: [{ birth }] } as Antworten,
  });

  it('unter 16 heute: kein Haken; am 16. Geburtstag: erlaubt (Grenze aus KIND_UNTER, nicht aus einem Literal)', () => {
    const knapp = mitGeburt(vorJahren(HEUTE, KIND_UNTER - 1));
    expect(einladungErlaubt(knapp.e, knapp.a, HEUTE)).toBe(false);
    const gerade = mitGeburt(vorJahren(HEUTE, KIND_UNTER));
    expect(einladungErlaubt(gerade.e, gerade.a, HEUTE)).toBe(true);
    const tagVorher = mitGeburt(vorJahren('2026-12-15', KIND_UNTER));
    expect(einladungErlaubt(tagVorher.e, tagVorher.a, HEUTE)).toBe(false);
  });

  it('ohne Eingabe, mit unlesbarem Datum oder ohne Geburtsdatum-Frage bleibt der Haken', () => {
    for (const birth of [undefined, '', 'gestern', 5]) {
      const x = mitGeburt(birth);
      expect(einladungErlaubt(x.e, x.a, HEUTE)).toBe(true);
    }
    const ohneFrage = {
      e: neueEinstellungen('einfach'),
      a: { anmeldung: {}, personen: [{ birth: vorJahren(HEUTE, 5) }] } as Antworten,
    };
    expect(einladungErlaubt(ohneFrage.e, ohneFrage.a, HEUTE)).toBe(true);
  });

  it('bei „Kinder anmelden“ ist der Kontakt ein Elternteil: keine Prüfung', () => {
    const x = mitGeburt(vorJahren(HEUTE, 5), 'kinder');
    expect(einladungErlaubt(x.e, x.a, HEUTE)).toBe(true);
  });

  it('nur Person 1 zählt (sie ist der Kontakt) – ein Kind als Person 2 ändert nichts', () => {
    const x = mitGeburt(vorJahren(HEUTE, 40));
    x.a.personen.push({ birth: vorJahren(HEUTE, 5) });
    expect(einladungErlaubt(x.e, x.a, HEUTE)).toBe(true);
  });
});
