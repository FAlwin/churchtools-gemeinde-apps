/**
 * **Die Ablage „ProPresenter“ aus Sicht der Brücke** (A17-2c-1): Kategorie finden, alle Werte lesen, einen eigenen Wert
 * schreiben und **nachlesen**. Format und Regeln der Werte stehen in `shared/propresenter/ablage.ts`.
 *
 * - Die Brücke **legt die Kategorie nie an** – das tut der Dienstplaner (A17-3) bzw. jemand mit dem Recht dazu. Fehlt sie,
 *   schreibt die Brücke nichts, auch nicht nach ProPresenter (ohne Merkliste wüsste sie danach nicht mehr, was ihres ist).
 * - Ein Wert gilt erst als geschrieben, wenn er nachgelesen genau so dasteht („ein Erfolgssignal ist kein Beleg“).
 * - **Nie zweimal anlegen:** ChurchTools liefert ohne Leserecht eine leere Liste. Steht ein frisch angelegter Wert beim
 *   Nachlesen nicht da, legt die Brücke diese Art nicht noch einmal an – sonst entstünde bei jedem Takt ein neuer Wert.
 */
import {
  kategorieSuchen,
  modulSuchen,
  wertAendern,
  wertAnlegen,
  werteLesen,
  type ModulPort,
  type Wert,
} from '@shared/ct/modulDaten';
import { PP_KATEGORIE, PP_VERWEIGERT } from '@shared/propresenter/ablage';

export class AblageFehler extends Error {
  constructor(meldung: string) {
    super(meldung);
    this.name = 'AblageFehler';
  }
}

export function ablageZugang(port: ModulPort, wer: string) {
  let modul: number | null = null;
  let kategorie: number | null = null;
  /** Arten, die angelegt, aber nicht nachzulesen waren – die werden in diesem Lauf nicht noch einmal angelegt. */
  const ohneBeleg = new Set<string>();

  return {
    /** Modul und Kategorie – `null`, wenn es die Kategorie (noch) nicht gibt oder man sie nicht sehen darf. */
    async finden(): Promise<{ modul: number; kategorie: number } | null> {
      modul ??= await modulSuchen(port, wer);
      kategorie ??= await kategorieSuchen(port, modul, PP_KATEGORIE.kuerzel);
      return kategorie === null ? null : { modul, kategorie };
    },

    async lesen(o: { modul: number; kategorie: number }): Promise<Wert[]> {
      return werteLesen(port, o.modul, o.kategorie);
    },

    /**
     * Einen eigenen Wert schreiben: ändern, wenn `finden` ihn in `werte` findet, sonst anlegen – dann nachlesen. Liefert die
     * frisch gelesenen Werte. Wirft, wenn er nachgelesen nicht genau so dasteht.
     */
    async schreiben(
      o: { modul: number; kategorie: number },
      art: string,
      werte: readonly Wert[],
      finden: (werte: readonly Wert[]) => Wert | null,
      text: string,
    ): Promise<Wert[]> {
      const alt = finden(werte);
      if (alt) {
        if (alt.value === text) return [...werte];
        await wertAendern(port, o.modul, o.kategorie, alt.id, text, PP_VERWEIGERT);
      } else {
        if (ohneBeleg.has(art)) {
          throw new AblageFehler(
            `Ablage „${PP_KATEGORIE.name}“: ein Wert ist schon angelegt, aber nicht zu lesen – darf das Konto die Kategorie sehen?`,
          );
        }
        await wertAnlegen(port, o.modul, o.kategorie, text, PP_VERWEIGERT);
      }
      const nach = await werteLesen(port, o.modul, o.kategorie);
      const da = finden(nach);
      if (!da || da.value !== text) {
        if (!alt) ohneBeleg.add(art);
        throw new AblageFehler(
          `Ablage „${PP_KATEGORIE.name}“: geschrieben, aber nachgelesen nicht da.`,
        );
      }
      return nach;
    },
  };
}

export type AblageZugang = ReturnType<typeof ablageZugang>;
