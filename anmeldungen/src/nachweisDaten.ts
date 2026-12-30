/** **Der Anschluss für die Nachweise in der Einrichtung** (ER-6d) – liest nur. Die Regeln stehen in `@shared/anmeldung/nachweisSoll`. */
import { ctPortMit } from '@ui/ct/ctPort';
import { ctAlleSeiten } from '@ui/ct/verbindung';
import {
  GruppenartFehler,
  gruppenartRollen,
  gruppenartSuchen,
  type CtPort,
} from '@shared/ct/gruppenart';
import { leiterGruppenRolle } from '@shared/anmeldung/nachweisAngaben';
import {
  istNachweisArt,
  nachweisEinstellungenLesen,
  nachweisNameAus,
} from '@shared/anmeldung/nachweise';
import type { NachweisArtLage, NachweisLage } from '@shared/anmeldung/nachweisSoll';
import { istAnmeldungArt } from '@shared/anmeldung/uebersicht';
import { oderUnlesbar } from './anmeldenDaten';

interface GruppeRoh {
  id: number;
  name: string;
  information?: { note?: string | null };
}

/** Die Rolle der Vertrauenspersonen; `null`: nicht eindeutig. Aussetzer werfen. */
async function rolleOderNull(ct: CtPort, gruppe: number, leiter: number): Promise<number | null> {
  try {
    return await leiterGruppenRolle(ct, gruppe, leiter);
  } catch (e) {
    if (e instanceof GruppenartFehler && e.art === 'anders') return null;
    throw e;
  }
}

export const ladeNachweise = (ct: CtPort): Promise<NachweisLage> =>
  oderUnlesbar<NachweisLage, NachweisLage>(
    async () => {
      const { id: typ } = await gruppenartSuchen(ct, istNachweisArt);
      if (typ === null) return { art: 'fehlt' };
      const { leiter, teilnehmer } = await gruppenartRollen(ct, typ);
      if (leiter === null || teilnehmer === null) return { art: 'unklar' };
      const gruppen = await ctAlleSeiten<GruppeRoh>(
        `/groups?group_type_ids[]=${typ}&group_status_ids[]=1`,
      );
      const arten: NachweisArtLage[] = [];
      for (const g of gruppen) {
        // Ohne Einstellungen ist die Art nicht fertig – ihre Ablage entsteht beim Speichern.
        if (nachweisEinstellungenLesen(g.information?.note) === null) continue;
        arten.push({
          gruppe: g.id,
          name: nachweisNameAus(g.name),
          rolle: await rolleOderNull(ct, g.id, leiter),
        });
      }
      return {
        art: 'da',
        leiter,
        teilnehmer,
        arten: arten.sort((a, b) => a.name.localeCompare(b.name, 'de')),
      };
    },
    { art: 'unklar' },
  );

/** Die Nummer des Gruppentyps „Anmeldung“, frisch – ihn legt vielleicht derselbe Lauf an. */
export const anmeldungTypFrisch = async (): Promise<number | null> =>
  (await gruppenartSuchen(ctPortMit(''), istAnmeldungArt)).id;
