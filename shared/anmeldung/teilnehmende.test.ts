import { describe, expect, it } from 'vitest';
import { inflateSync, strFromU8 } from 'fflate';
import { z } from 'zod';
import {
  einstellungenAlsText,
  einstellungenEntpacken,
  einstellungenLesen,
  einstellungenPacken,
  geburtsdatumAn,
  standardFormular,
  type Feld,
  type Formular,
  type OeffentlicheEinstellungen,
} from './formular';
import { EMPFOHLEN, bausteinFeld } from './baukasten';
import { neueEinstellungen } from './vorlagen';
import {
  ersteFuelltAus,
  gefragt,
  kastenStelle,
  kastenVon,
  mehrerePersonen,
  mitKasten,
  mitKastenMarken,
  reihe,
  werVon,
  type Kasten,
} from './teilnehmende';

/**
 * Datenform für „Weitere Personen“/„Kinder anmelden“ (A2-1, E87). Alle Testdaten sind synthetisch und kommen aus den
 * Erzeugern (`neueEinstellungen`, `standardFormular`, `EMPFOHLEN`, `bausteinFeld`) – keine echten Einstellungs-Codes
 * (das Repo ist öffentlich).
 */

const WER = ['einzeln', 'familie', 'kinder'] as const;

/**
 * Eine große Freizeit: alle empfohlenen Bausteine und eine eigene Frage – also viele Felder in beiden Listen. So, wie
 * sie vor A2-1 gespeichert war (aus dem Code unten gelesen): Seit A2-3a trägt, was `einordnen` baut, die Marken des
 * Kastens – das Gebaute wäre keine ältere Einstellung mehr.
 */
function voll(): OeffentlicheEinstellungen {
  return einstellungenEntpacken(VOR_A2.voll)!;
}

/** Alle Einstellungen, die es vor A2-1 gab – so, wie ältere Veranstaltungen sie tragen (aus den Codes unten). */
function alteEinstellungen(): Record<string, OeffentlicheEinstellungen> {
  return Object.fromEntries(
    Object.entries(VOR_A2).map(([name, code]) => [name, einstellungenEntpacken(code)!]),
  );
}

/** Ohne die Marken des Kastens – für den Vergleich der Vorlagen mit dem Stand vor A2-1. */
function ohneMarken(e: OeffentlicheEinstellungen): OeffentlicheEinstellungen {
  const weg = (l: Feld[]) => l.map(({ unterKasten: _u, ...f }) => f);
  return { ...e, formular: { anmeldung: weg(e.formular.anmeldung), person: e.formular.person } };
}

/**
 * Der gepackte Code dieser Einstellungen, ermittelt VOR A2-1 (main `49285b6a`) mit `einstellungenPacken`. Er muss
 * zeichengleich bleiben: Wer neue Angaben nicht setzt, soll nichts davon merken – weder im Code noch in der Länge
 * (die Beschreibung fasst höchstens 5.000 Zeichen).
 */
const VOR_A2: Record<string, string> = {
  einfach:
    'vVW9UtwwEH4Vj9JeMjBJKK7JhARoApnJQMVQrO21rViWPJLMwd3wNnmGVHT3YvlWPnNXcJlAkcqSVrvftz_6vFKRfaetmtvBmJnqPeug5itV-8GWTzvyUc1VxSGqmco5eqq_sMXZwUzV2oixZx-chZmGsKDGXFDHOMaB66N2loFxffMAuwGkrLG0PYUw2Ho0zhTfITQQ08XK-W4whLsgYDs2JW7CtlK6RGQrAIixSy3e91tLBZZCITGZqUabasNoOYRIVoL0ldFFI65k48L5ONHcgHSkzfMgvDFNKCdvz8eDV-FE3sIkH_LlE9RonIAu2XCVKj0hVetHn_1YPxZtuiOmLXKFHi60MbreC25d3FbyGfS7SJ5ph8Ixd-zbsW97Ev4H2N7rYos7ztoEOtkmxM_jUGUYyuxkHJJXVhqRb5_vqFiouN9B_UrwDkUzxOVL4TDMmxfxNLD9f5nYXPvY7O9miZR2kM44H3wMOB26fYh40HvRyBj2tdTsL9Oz28d0X7PNXMk-u7K37KNf_6olqZa1xN_SWL7Ljt9l36iNLvAsu1g_hiDsXzRmlYtuP7-fZBnyt9NzPKYK_E7hFjLQW_-usI-p6tmCfcn200tKJVJWo9nQvaRfK1WRz8X1zcHB0eFRagfELUTIx1y1FMYitNZxnyAMbzpuXO2wL6b1lYfHKNyy_Z5SdHlyz1EZtFpet-9IBOTWeTPm2BrIrsZgSxmkQUgDLIt4Ch4izivskKpUjzpttHDsDXFcwn2llqyTZIMj9X3iiu-VTcL-Eb7GMaJXXod47qyM3Py9_DiWeMObIrTORqdtQ3nCQRCdk8QU7roYFynCZSJ9-AGFXnDRwnJ9QUUjb-ZGaEskjMjokWSEz5jYIhMcSnke_gA',
  kinder:
    'vVXNbtQwEH6VyFyXiqqAxF4QhbYH2CKh9lT14CTjxMSxI9vptrvq2_AMnHrbF-MbZ9NdpG7F9sApsccz3zf_SxHJt9qKqe2NmYjOkw5iuhSV7235eJI-iqlQFKKYiJyil9Vnsrh7MxGVNizsyAdnIZZ9mMvanMuWcI0L10XtLAHj6voecgNI_sev7WQIva0G4UTQLUwDMT1Uzre9kXgLArYlU-IlZEuhS1i2DAAb29TiXbeRKLBkConJRNTaqDWjRR-itGykU0YXNatKG-fOx5HmGqSV2jwNQmvRiHLyejZcvAgn0gYm6UhfPkINwhHoggypFOkRSa0efPZj9VA06Q2L_h2ZOB0pb0-Dk19oqhH5kJMnWNJV3I7uyQ75SO6UyUljKJPIM2eRQCH7qm1J_mAvqkFXzxDtLRwJRe21YhMjv8u_r0daMx2zktrsVIOVzxzI4OyzGcp3P1bWJX935u42Sk9yi9ExouCboep3lItC4821MbraCdt5XWxwh04dQUfZiPhpaMkMLZ2dDC32wjqF5Zun-4ElsrjbQv0ioY3I93GxLxxGwXqePLZ791_6Pdc-1ruzWcKlLaQzynsfA2779qWI3Bq-4rg9U0HbuUzvNVoo1eylvSEf_epXxTANaba_obI4yI4Psm-yiS7QJDtfPYTAHuxVaspFt5vfT2kJC2Qr7-h4BX6nUAsZ6K1-K5xjikM2J1-S_bh3RWAhVEg6tkfaAkuhpM9Z_dWbo_cf5CETwHAJEUN4iqeqJ4PFNBGNddQlIF5puDCucjgVLOT_Sw-NYf3x8Xty0-Upjjmig5Rzl_tW8hi-cd4MfuaYOBwFzg-8AMEinvJ8442FEzzFfZMGHd51RlJcQHEpFqTTygM32XWJI75pUonpO6gaR2gc5XWIM2e56KZHvHgX6OK1-42z0WlbS4zdIYg6l2yTWeti-EkWLhLdw7cI85yKBpKrc1nU3DXXzJotoUAGjTRI6IwkMW1ccmDu_wA',
  freizeit:
    'vVXLbtNAFP0Va9gGBBRYZIMotN3QIqF2VXVxbV_bg8cz1sy4aRP1b_gGVt3lxzh3HDeRaBDtglU893XOfWalIvtOWzW3gzEz1XvWQc1XqvaDLR9e5KOaq4pDVDOVc_RUf2YL2euZqrURZc8-OAs1DWFBjTmjjiGGwPVRO8vAuLy6g94AUr7xaXsKYbD1qJwpvkFoICbDyvluMARbELAdmxKW0K2ULhHZCgBi7FKLt_1WU4GlUEhMZqrRptowWg4hkpUgfWV00Ygr2bhwPk40NyAdafM4CG9UE8rRy9NR8CycyFuY5EO-fIAalRPQORuuUqUnpGp977Pv6_uiTTai2iJX6OFCG6PrveDWxW0lH0G_ieSZdigccse-Hfu2J-F_gO29Lra446xNoJNuQvw0DlWGocyOxiF5ZqUR-frxjoqGitsd1C8E71A0Q1w-FQ7DvNmIh4Ht_8vE5trHZn83S6S0g3TC-eBjgHTonotIxrCvpW5_maDdXiZ7zTZzJfvswl6zj379sxaYlrXE31JZvsoOX2VfqY0u8Cw7W9-HIBk8adQqF91-fj_IMk7gTt-xUBX4HcMtZKC3_lXhHVMdsgX7ku3HfeXC_ftzGnDOajQcty_dsJWqyOfi-uJt9SE_SMuFAxciTshcGW215Nhax31CkGsMgXG1w6uQcsr3hYf5eLnl-S3l5_JUwBxlQa9lvX1HckGunTdjgpt6pMaAPtgV8Rj4cphXeCFFsaJOm0SkN8RxCc-VWrJO5xrkqO8TSfxe2HTU38PXOMbKVF6HeOqsjNv8QP40ltjfTfKts9Fp21CecBBE5yQxhbYuxo8U4TzxffMOBV5w0UJzeUZFI_tyJbQlEkZj9EgnhE-Y2CITCKUyd78B',
  einzeln:
    'vVW9UtwwEH4Vj9JeMjBJKK7JhARoApnJQMVQrH1rW7EseSSZA9_wNnmGVHT3YvlWPnNXcJlAkcqSVrvftz_6vFKRfautmtvemJnqPOug5itV-d4unnbko5qrkkNUM5Vz9FR9YYuzg5mqtBFjxz44CzP1YUm1uaCWcYwD10XtLAPj-uYBdgNIWWNpOwqht9VonCm-Q2ggpoul821vCHdBwLZsFrgJ20rpBSJbAUCMXWrxvttaSrAUConJTNXalBtGQx8iWQnSlUYXtbiSjUvn40RzA9KSNs-D8MY0oZy8PR8PXoUTeQuTfMgvnqBG4wR0yYbLVOkJqVw_-uzH-rFo0h0xbZFL9HCpjdHVXnDr4raSz6DfRfJMOxSOuWXfjH3bk_A_wHZeF1vccdYm0Mk2IX4ehyrDUGYn45C8stKIfPt8R8VCxf0O6leCdyjqPg4vhcMwb17E08B2_2Vic-1jvb-bC6S0g3TGee9jwGnf7kPEg96LRsawr6Rmf5me3T6m-5pt5hbssyt7yz769a9KkmpYS_wtjeFddvwu-0ZNdIFn2cX6MQRh_6IxK110-_n9JMuQv52e4zGV4HcKt5CB3vp3iX1MVc-W7BdsP72kVCJlFZoN3Uv6tVIl-Vxc3xwcHB0epXZA3EKEfMxVQ2EsQmMddwnC8KbjxlUO-2JaX3l4jMIt2-8pRZcn9xyVQavldfuWREBunTdjjo2B7GoMtpRBGoQ0wLKIp-Ah4rzCDqmKzGk7sJGAnSGOA9xXamCdJBscqesSV3yvbBL2j_A1jhG99DrEc2dl5Obv5ccx4A1vitA4G522NeUJB0F0ThJTuOtiXKQIl4n04QcUeslFA8v1BRW1vJkboS2RMCKjR5IRPmNii0xwKOV5-AM',
  voll: 'vVbLjts2FP0Vgd26gyZpu_CmmLQzU6D1FCgy3QRZ0NKVxIoiBZIaJx7kb_INXc3OP9ZzST1cxDbGXnRhWOQlec59HfJJBHKtMmJpeq0XonOkvFg-icr1pphG0gWxFCX5IBZiTcHJ6mcymPtuISql2diR89bALHu_kbW-ly1hGhO2C8oaAsb7D59h14Dkb3yaTnrfmyoZF4I-4mggxoWldW2vJdaCgGlJF1gJ25NQBU42DIAz9qmFT91sKcGSKUQmC1ErXQ6Mtr0P0vAhXalVXvNWacLGujDSHEBaqfRhEBpMI8rNt6s0cRFOoBkm7pGumKCScQR6R5rKGOkRqdw9u-zP3XPexDVsmpFL5HCjtFbVUXBZOPJ-DuZXBOYFI4nraeaguy8ANTaUUp_0-iPHa8piWt9YE2QTss3uS-3IFFlBLvuLnDQ4QAeukJkTZz5DHWdDzEzftqi9lzFdiKZ326-QxeQBcSHHij_sALmtohqM_JocIfuqCvsxvDliH9nfcloBTJlEh3D9E6hlvykDn6_OKi-vqhNEewNHfF47Ve5H_OG_0yOtlQoIepvdKrBymeUE8G-Fxj-PFUrgRNFx_qUjucfoLaLgmqQXl1de51Q-4yaNG0FH21TnScxiEd0kcbqww3Hy42ElYYvMP-2h_iKxG5Hvw_ZcOJTtoMSTUHb_i1KulQv18WwWcGkP6Y7WvQses317KaI0jopTqjXap2SOE5dWDjejqzhTL9Os67heoWljlzyYR3LB7b5U7FhDis-f2WyvsrdX2e_QGOtpkd3vnpPCnkWxJqjgiTwc6Ko7whVc1KDDtCj7VZkNemI_UInaigrVoESgC4vs2oe65WPO0tIZa9bR0gZ7nPDf0hDeJ3vNAVksEdJbbPMZIrr7p8Q4kse9QK4g89OxJEOjjoaufDWxIJUkJlFwslDMcGoT6ikblOHsakIVxkHGaOP3a4HOxZOnQnMOtxgePaV0az74m9flj-s3MWW4BHzAM2MptDKKU9QYS13E5xcbJrStLEY5FyJ_PzgsT687Hv4RHbTr6N8aLNGXLMWulezMo3U6eTmkJZY0nAO7PNzyJcQPMowQaV4lW6UjkU5LClvsfBLbFL8lyMmuiyTxH-8TsfwBe7UlyFvplA8ra1galm_4YblFRAfn-bq1ytQSl2MKrlpLPpNpqzx9xBPeRb6vvkf4N5Q3sLy_l3nN2vaBaY8Xd9wR5Z7uSOLtgGZMkfn8Lw',
};

describe('A2-1: ältere Einstellungen packen sich zeichengleich', () => {
  const heutige: Record<string, OeffentlicheEinstellungen> = {
    einfach: neueEinstellungen('einfach'),
    kinder: neueEinstellungen('kinder'),
    freizeit: neueEinstellungen('freizeit'),
    einzeln: { ...neueEinstellungen('einfach'), wer: 'einzeln' },
  };
  for (const [name, e] of Object.entries(heutige))
    it(`${name}: die Vorlage packt sich wie vor A2-1`, () => {
      expect(einstellungenPacken(ohneMarken(e))).toBe(VOR_A2[name]);
      // Auch „Kinder“ (über `einordnen` gebaut) trägt keine: Preis und Datenschutz unter dem Kasten ist die Lage
      // älterer Einstellungen, die Marken dafür werden nicht gespeichert (`kastenMarkenKnapp`).
      expect(einstellungenPacken(e)).toBe(VOR_A2[name]);
    });

  it('gelesen und neu gepackt bleibt der Code derselbe', () => {
    for (const [name, code] of Object.entries(VOR_A2)) {
      const e = einstellungenEntpacken(code);
      expect(e, name).not.toBeNull();
      expect(einstellungenPacken(e!), name).toBe(code);
    }
  });
});

describe('A2-1: neue Angaben nurErste und unterKasten', () => {
  function mitAngaben(): OeffentlicheEinstellungen {
    const e = voll();
    return {
      ...e,
      wer: 'familie',
      formular: {
        anmeldung: e.formular.anmeldung.map((f) =>
          f.id === 'note' ? { ...f, unterKasten: true as const } : f,
        ),
        person: e.formular.person.map((f) =>
          f.id === 'allergy' || f.id === 'foto' ? { ...f, nurErste: true as const } : f,
        ),
      },
    };
  }

  it('überstehen Packen und Lesen im Rundlauf – als Code und als Text der Beschreibung', () => {
    const e = mitAngaben();
    expect(einstellungenEntpacken(einstellungenPacken(e))).toEqual(e);
    expect(einstellungenLesen(einstellungenAlsText(e))).toEqual(e);
    const alleMit = (l: Feld[], k: 'nurErste' | 'unterKasten') =>
      l.filter((f) => f[k]).map((f) => f.id);
    const neu = einstellungenEntpacken(einstellungenPacken(e))!;
    expect(alleMit(neu.formular.person, 'nurErste')).toEqual(['allergy', 'foto']);
    expect(alleMit(neu.formular.anmeldung, 'unterKasten')).toEqual(['note']);
  });

  it('es wird nur `true` gespeichert – `false` ist kein gültiger Wert', () => {
    const e = mitAngaben();
    e.formular.person[0] = { ...e.formular.person[0], nurErste: false as unknown as true };
    expect(() => einstellungenPacken(e)).toThrow();
  });

  it('kosten wenig Platz (kein zod-Standard, der in jeden Code schriebe)', () => {
    const alt = einstellungenPacken(voll()).length;
    const neu = einstellungenPacken(mitAngaben()).length;
    expect(neu - alt).toBeLessThan(60);
  });

  it('ein älteres Formular-Paket (Schema ohne die Angaben) liest den Code und lässt sie wortlos fallen', () => {
    const json = JSON.parse(
      strFromU8(inflateSync(Buffer.from(einstellungenPacken(mitAngaben()), 'base64url'))),
    ) as {
      formular: Record<'anmeldung' | 'person', unknown[]>;
    };
    expect(JSON.stringify(json)).toContain('"nurErste":true');
    expect(JSON.stringify(json)).toContain('"unterKasten":true');
    // So sah `feldSchema` vor A2-1 aus (hier verkürzt): zod lässt Unbekanntes beim Lesen weg, statt zu scheitern.
    const altesFeld = z.object({
      id: z.string(),
      art: z.enum(['fest', 'standard', 'eigen', 'preis']),
      typ: z.string(),
      frage: z.string(),
      hilfe: z.string(),
      zustand: z.enum(['aus', 'freiwillig', 'pflicht']),
      antworten: z.array(z.string()),
    });
    const alt = z.object({ anmeldung: z.array(altesFeld), person: z.array(altesFeld) });
    const r = alt.safeParse(json.formular);
    expect(r.success).toBe(true);
    const gelesen = r.success ? [...r.data.anmeldung, ...r.data.person] : [];
    expect(gelesen.length).toBeGreaterThan(5);
    for (const f of gelesen) {
      expect(f).not.toHaveProperty('nurErste');
      expect(f).not.toHaveProperty('unterKasten');
    }
  });
});

describe('A2-1: reihe, mitKastenMarken, kastenStelle', () => {
  /** So steht es im öffentlichen Formular heute: Kontaktfragen, Personenfragen, dann Preis und Datenschutz. */
  const heute = (fo: Formular) => [
    ...fo.anmeldung.filter((f) => f.typ !== 'price' && f.typ !== 'privacy'),
    ...fo.person,
    ...fo.anmeldung.filter((f) => f.typ === 'price'),
    ...fo.anmeldung.filter((f) => f.typ === 'privacy'),
  ];
  const flach = (fo: Formular) => {
    const r = reihe(fo);
    return [...r.oben, ...r.person, ...r.unten];
  };

  it('bei heutigen Einstellungen genau die heutige Reihenfolge', () => {
    for (const [name, e] of Object.entries(alteEinstellungen())) {
      expect(
        flach(e.formular).map((f) => f.id),
        name,
      ).toEqual(heute(e.formular).map((f) => f.id));
      expect(
        reihe(e.formular).unten.map((f) => f.typ),
        name,
      ).toEqual(['price', 'privacy']);
    }
  });

  it('Preis und Datenschutz stehen auch dann unten, wenn die Liste sie anders anordnet (alte Regel amEnde)', () => {
    const fo = standardFormular();
    const priv = fo.anmeldung.find((f) => f.typ === 'privacy')!;
    const oben: Formular = { ...fo, anmeldung: [priv, ...fo.anmeldung.filter((f) => f !== priv)] };
    const r = reihe(oben);
    expect(r.unten.map((f) => f.typ).sort()).toEqual(['price', 'privacy']);
    expect(r.oben.some((f) => f.typ === 'privacy')).toBe(false);
  });

  it('mitKastenMarken markiert ohne Markierung Preis und Datenschutz – und lässt das Formular unberührt', () => {
    const fo = neueEinstellungen('einfach').formular;
    const vorher = JSON.stringify(fo);
    const m = mitKastenMarken(fo);
    expect(JSON.stringify(fo)).toBe(vorher);
    expect(m.anmeldung.filter((f) => f.unterKasten).map((f) => f.typ)).toEqual([
      'price',
      'privacy',
    ]);
    // Mit Markierung: dieselbe Angabe zurück, nichts wird ergänzt.
    expect(mitKastenMarken(m)).toBe(m);
  });

  it('trägt irgendein Feld die Markierung, gilt sie allein – Preis und Datenschutz rücken nicht von selbst nach unten', () => {
    const fo = neueEinstellungen('einfach').formular;
    const markiert: Formular = {
      ...fo,
      anmeldung: fo.anmeldung.map((f) =>
        f.id === 'note' ? { ...f, unterKasten: true as const } : f,
      ),
    };
    expect(mitKastenMarken(markiert)).toBe(markiert);
    const r = reihe(markiert);
    expect(r.unten.map((f) => f.id)).toEqual(['note']);
    expect(r.oben.some((f) => f.typ === 'privacy')).toBe(true);
    expect(kastenStelle(markiert)).toBe('note');
  });

  it('kastenStelle: bei heutigen Einstellungen vor dem Preis; ohne etwas darunter null', () => {
    const fo = neueEinstellungen('einfach').formular;
    expect(kastenStelle(fo)).toBe(fo.anmeldung.find((f) => f.typ === 'price')!.id);
    const ohne: Formular = {
      ...fo,
      anmeldung: fo.anmeldung.filter((f) => f.typ !== 'price' && f.typ !== 'privacy'),
    };
    expect(kastenStelle(ohne)).toBeNull();
    expect(flach(ohne)).toHaveLength(ohne.anmeldung.length + ohne.person.length);
  });

  it('gibt die Felder des Formulars zurück, keine Kopien', () => {
    const fo = neueEinstellungen('einfach').formular;
    const r = reihe(fo);
    for (const f of [...r.oben, ...r.person, ...r.unten])
      expect([...fo.anmeldung, ...fo.person].includes(f)).toBe(true);
  });
});

describe('A2-1: gefragt, Baustein und wer', () => {
  const fragen: Feld[] = [
    ...standardFormular().person,
    ...EMPFOHLEN.filter((b) => b.bereich === 'person').map((b) => b.feld),
    bausteinFeld('text', 'f1'),
  ];

  it('bei Person 1 immer, bei weiteren Personen ohne nurErste immer – für jedes wer', () => {
    for (const wer of WER)
      for (const f of fragen) {
        expect(gefragt({ wer }, f, 0)).toBe(true);
        for (const i of [1, 2, 7])
          expect([wer, f.id, i, gefragt({ wer }, f, i)]).toEqual([wer, f.id, i, true]);
      }
  });

  it('nurErste schließt die weiteren Personen nur bei „Weitere Personen“ aus', () => {
    for (const f of fragen) {
      const n: Feld = { ...f, nurErste: true };
      expect(gefragt({ wer: 'familie' }, n, 0)).toBe(true);
      expect(gefragt({ wer: 'familie' }, n, 1)).toBe(false);
      expect(gefragt({ wer: 'familie' }, n, 3)).toBe(false);
      // Kinder und Einzelperson: ein stehengebliebener Haken ist ohne Wirkung.
      expect(gefragt({ wer: 'kinder' }, n, 1)).toBe(true);
      expect(gefragt({ wer: 'einzeln' }, n, 1)).toBe(true);
    }
  });

  it('kastenVon und werVon sind Gegenstücke', () => {
    for (const wer of WER) expect(werVon(kastenVon(wer))).toBe(wer);
    for (const k of ['weitere', 'kinder', null] as Kasten[]) expect(kastenVon(werVon(k))).toBe(k);
    expect(kastenVon('einzeln')).toBeNull();
    expect(werVon('weitere')).toBe('familie');
  });

  it('mehrerePersonen und ersteFuelltAus', () => {
    expect(WER.map(mehrerePersonen)).toEqual([false, true, true]);
    expect(WER.map(ersteFuelltAus)).toEqual([true, true, false]);
  });

  it('mitKasten: setzt den Baustein und – wenn angegeben – das Geburtsdatum, sonst nichts', () => {
    const e = neueEinstellungen('einfach');
    const neu = mitKasten(e, 'kinder', true);
    expect(neu.wer).toBe('kinder');
    expect(geburtsdatumAn(neu.formular)).toBe(true);
    expect({ ...neu, wer: e.wer, formular: e.formular }).toEqual(e);
    // Ohne Angabe bleibt das Formular dasselbe Objekt.
    const nur = mitKasten(e, null);
    expect(nur.wer).toBe('einzeln');
    expect(nur.formular).toBe(e.formular);
  });
});
