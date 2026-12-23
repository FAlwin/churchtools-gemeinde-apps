import { describe, expect, it, vi } from 'vitest';
import { DATEN_RECHT_SCHLUESSEL } from '@shared/ct/rollenRechte';
import { punkteAus } from '@shared/gebetsabend/einrichtungSoll';
import { STANDARD_EINSTELLUNGEN } from '@shared/gebetsabend/einstellungen';
import {
  ctAntwortet,
  ERSATZTEXT,
  json,
  verbindungMitErsatztext,
  verboten,
} from '@ui/ct/verbot.testutil';
import { EINRICHTEN_VERWEIGERT } from './einrichten';
import { einrichten } from './einrichtungDaten';
import { ladeTermin } from './lesen';
import type { Start } from './start';

/**
 * **Welcher Text bei fehlendem Recht** (#1147): Der Ersatztext aus `main.tsx` gilt für jedes Verbot ohne eigenen Text –
 * er darf deshalb keine einzelne Regel nennen. Die Regeln stehen an den Aufrufen, für die sie gelten.
 */
verbindungMitErsatztext();

const DEFINITIONEN = {
  modules: [
    {
      key: 'gebetsabend',
      permissions: Object.values(DATEN_RECHT_SCHLUESSEL).map((key, i) => ({ key, authId: i + 1 })),
    },
  ],
};

describe('kein Recht (Gebetsabend)', () => {
  it('Termin lesen ohne Recht → der Ersatztext (kein eigener Text: wer zuhört, richtet nichts ein)', async () => {
    ctAntwortet(() => verboten());
    const e = (await ladeTermin({ ...STANDARD_EINSTELLUNGEN, kalender: 5 }).catch(
      (x: unknown) => x,
    )) as Error & { status: number };
    expect(e.status).toBe(403);
    expect(e.message).toBe(ERSATZTEXT);
  });

  it('Einrichten ohne Recht → die Regel fürs Einrichten', async () => {
    vi.stubEnv('BASE_URL', '/ccm/gebetsabend/');
    ctAntwortet((methode, pfad) => {
      if (methode !== 'GET') return verboten();
      return json(200, { data: pfad === '/permissions/definitions' ? DEFINITIONEN : [] });
    });
    const punkte = punkteAus(
      { status: [], gruppe: null, rollen: [], weggelassen: [], fertig: false },
      { status: () => null, rolle: () => null, gruppe: null },
    );
    const e = (await einrichten(
      { modul: 29 } as Start,
      { status: [], gruppe: null, rollen: [], weggelassen: [], fertig: false },
      punkte,
      [],
      () => {},
    ).catch((x: unknown) => x)) as Error;
    expect(e.message).toBe(EINRICHTEN_VERWEIGERT);
    vi.unstubAllEnvs();
  });
});
