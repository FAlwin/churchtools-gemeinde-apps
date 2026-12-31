/**
 * **„Leitung bestätigt jede Anmeldung“ in ChurchTools schreiben** (H3) – der Schalter und ob eine Anfrage ihren Platz frei
 * hält. Beides steht nur in der Gruppe, nicht noch einmal in unseren Einstellungen (`@shared/anmeldung/anfragen`).
 */
import type { AnfrageRegel } from '@shared/anmeldung/anfragen';
import { NichtUebernommen } from '@ui/ct/fehler';
import { ctAnfrage } from '@ui/ct/verbindung';
import { anfrageRegelVon } from './einrichten';

export const gleicheRegel = (a: AnfrageRegel, b: AnfrageRegel): boolean =>
  a.an === b.an && a.haelt === b.haelt;

/**
 * **Schreiben und nachlesen** (gemessen 30.12.2026: flach geschickt, 200). Steht es schon so da, wird nichts geschrieben –
 * eine Veranstaltung ohne Anfragen bekommt also nie eine dieser Einstellungen gesetzt. Offene Anfragen bleiben offen, nur
 * gezählt wird sofort anders.
 */
export async function setzeAnfrageRegel(id: number, regel: AnfrageRegel): Promise<void> {
  if (gleicheRegel(await anfrageRegelVon(id), regel)) return;
  await ctAnfrage(`/groups/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({
      autoAccept: !regel.an,
      statusesCountedTowardsSeats: regel.haelt ? ['active', 'requested'] : ['active'],
    }),
  });
  if (!gleicheRegel(await anfrageRegelVon(id), regel))
    throw new NichtUebernommen('„Leitung bestätigt jede Anmeldung“');
}

/**
 * **„Wie eine frühere Veranstaltung“:** Die Kopie fragt an wie ihre Vorlage. Ob ChurchTools das beim Kopieren mitnimmt, ist
 * nicht gemessen – darum wird es verglichen. Die Mails dazu entstehen beim Freigeben.
 */
export async function anfrageRegelKopieren(quelleId: number, id: number): Promise<void> {
  await setzeAnfrageRegel(id, await anfrageRegelVon(quelleId));
}
