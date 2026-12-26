/** **Live weiterklicken im Liedblatt** (LK1) – Recht und Punkte, Stand, Schalten. Die Regeln stehen in `@shared/live/mitschalten`. */
import type { Request, Response } from 'express';
import { z } from 'zod';
import type { Wechsel } from '@shared/ct/liveVerlauf';
import { MAX_OFFEN, type MitschaltAuftrag } from '@shared/live/mitschalten';
import { HttpError } from '../middleware/errorHandler.js';
import { getUserId } from '../services/ctAuth.js';
import { getLiveStand, getLiveTermin, liveSchalten } from '../services/ctLive.js';
import { ctCookie } from '../utils/ctCookie.js';
import type { GleicheSchluessel } from '../utils/schemaSpiegel.js';
import { idSchema } from './idSchemas.js';

const ganz = z.number().int();
const text = z.string().max(4000);

const wechselSchema = z.object({
  stelle: ganz.min(0),
  punktId: ganz.nullable(),
  titel: text,
  zeit: ganz,
  zusatzDavor: ganz.optional(),
  ausgleich: ganz.optional(),
  neu: z.literal(true).optional(),
  lied: z.literal(true).optional(),
  liedId: ganz.optional(),
  liedName: text.optional(),
  reset: z.literal(true).optional(),
});

const erwartetSchema = z.object({ stelle: ganz.min(0).nullable(), seit: ganz.nullable() });

export const auftragSchema = z.object({
  ziel: ganz.positive().nullable(),
  erwartet: erwartetSchema,
  offen: z.array(wechselSchema).max(MAX_OFFEN),
});

// Zod entfernt still, was im Schema fehlt – der Übersetzer bricht ab, wenn ein Feld dazukommt.
const _wechsel: GleicheSchluessel<Wechsel, z.infer<typeof wechselSchema>> = true;
const _auftrag: GleicheSchluessel<MitschaltAuftrag, z.infer<typeof auftragSchema>> = true;
const _erwartet: GleicheSchluessel<
  MitschaltAuftrag['erwartet'],
  z.infer<typeof erwartetSchema>
> = true;
void _wechsel;
void _auftrag;
void _erwartet;

const ichId = async (req: Request): Promise<number> =>
  req.ctUserId ?? (await getUserId(ctCookie(req)));

/** Nur „abgemeldet“ wird zum 401 (die App erneuert dann die Sitzung); alles andere ist eine Antwort, kein Serverfehler. */
function abgemeldetMelden(grund: string): void {
  if (grund === 'abgemeldet') throw new HttpError(401, 'Session abgelaufen. Bitte neu anmelden.');
}

/** GET /api/services/:eventId/live */
export async function getLiveTerminCtrl(req: Request, res: Response): Promise<void> {
  const eventId = idSchema.parse(req.params.eventId);
  res.json(await getLiveTermin(ctCookie(req), await ichId(req), eventId));
}

/** GET /api/services/:eventId/live/stand?agenda=… */
export async function getLiveStandCtrl(req: Request, res: Response): Promise<void> {
  const eventId = idSchema.parse(req.params.eventId);
  const agendaId = idSchema.parse(req.query.agenda);
  const r = await getLiveStand(ctCookie(req), await ichId(req), eventId, agendaId);
  if (!r.ok) abgemeldetMelden(r.grund);
  res.json(r);
}

/** POST /api/services/:eventId/live */
export async function postLiveCtrl(req: Request, res: Response): Promise<void> {
  const eventId = idSchema.parse(req.params.eventId);
  const auftrag = auftragSchema.parse(req.body);
  const r = await liveSchalten(ctCookie(req), await ichId(req), eventId, auftrag);
  if (r.art === 'fehler') abgemeldetMelden(r.grund);
  res.json(r);
}
