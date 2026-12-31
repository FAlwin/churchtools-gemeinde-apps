import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as V from '@ui/ct/verbindung';
import { ApiError, NichtUebernommen } from '@ui/ct/fehler';
import * as E from './einrichten';
import * as R from './rundmail';
import { SYSTEMFELDER, type OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import { OHNE_EIGENEN_TEXT, type ZweiteMail, type ZweiteWann } from '@shared/anmeldung/ablaeufe';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import { alsVorlage } from '@shared/anmeldung/vorlagenAblage';
import {
  LoeschdatumVorbei,
  ablaeufeAbgleichen,
  ablaeufeEinrichten,
  ablaeufeFehlen,
  ablaeufeLesen,
  ablaeufeNachholen,
  ablaeufeWiederAn,
  absenderAus,
  vorschauPerson,
} from './ablaeufe';

/**
 * Abläufe schreiben (A9-1) gegen nachgestellte Routinen – so, wie am 24.10.2026 gemessen: `POST /routines` hängt die
 * Routine über `domainContext` an die Gruppe, `PATCH` nimmt die ganze Schrittliste, Schritte ohne Nummer werden neu
 * angelegt. Danach wird nachgelesen; `schlucken` lässt ChurchTools „200“ sagen und nichts speichern.
 */
vi.mock('@ui/ct/verbindung', () => ({
  ctAnfrage: vi.fn(),
  ctDaten: vi.fn(),
  ctAlleSeiten: vi.fn(),
  ctBasis: () => 'https://test-ecg-donrath.church.tools',
}));
vi.mock('./einrichten', async (original) => ({
  ...(await original<typeof import('./einrichten')>()),
  systemfelderNachziehen: vi.fn(),
  teilnehmerRolle: vi.fn(),
  anmeldungenIn: vi.fn(),
  leitungsKandidaten: vi.fn(),
  meineId: vi.fn(),
}));
vi.mock('./rundmail', async (original) => ({
  ...(await original<typeof import('./rundmail')>()),
  platzhalterLaden: vi.fn(),
}));
const ct = vi.mocked(V);
const ei = vi.mocked(E);
const ru = vi.mocked(R);

interface Schritt {
  id: number;
  actionKey: string;
  isEnabled: boolean;
  actionData: Record<string, unknown>;
}
interface Routine {
  id: number;
  name: string;
  isEnabled: boolean;
  steps: Schritt[];
  rolle: number;
  status: string;
  /** Gruppe der Routine – fehlt = 165. */
  gruppe?: number;
  description?: string | null;
}

const PLATZHALTER = new Map<string, string>([
  ...SYSTEMFELDER.map((f, i): [string, string] => [f.name, `{{{groupMemberField.f${i}}}}`]),
  ['Wartelistenplatz', '{{{groupMember.waitinglistPosition}}}'],
  ['Check-in-Code (QR-Code)', '{{{groupMember.checkInCodeQr}}}'],
]);

let routinen: Map<number, Routine>;
let naechste: number;
let standardMail: boolean;
/** Check-in der Gruppe und ob ChurchTools dazu eine eigene Code-Mail schickt (Vorgabe: ja). */
let checkin: boolean;
let codeMail: boolean;
/** Gemessen 26.10.2026: Check-in an, während die Code-Mail an ist → Mail an alle schon Angemeldeten. */
let codeMailsAnBestehende: number;
/** ChurchTools sagt 200 zum Check-in, übernimmt ihn aber nicht. */
let checkinSchlucken: boolean;
let schlucken: boolean;
/** ChurchTools übernimmt die Schritte, ignoriert aber die Beschreibung. */
let beschreibungSchlucken: boolean;
let aufrufe: string[];
/** Was jeder PATCH an eine Routine geschickt hat. */
let routinenPatches: Record<string, unknown>[];

/**
 * Läufe einer Routine (A9-3a), wie am 28.10.2026 gemessen: Abgeschlossene erreichen neue Schritte nicht; `restart:
 * ['finished']` läuft von vorn (ausgeschaltete Mail wird übersprungen); Warten bis heute oder früher läuft sofort durch,
 * auch für schon Wartende, sobald das Datum gespeichert ist; einen Schritt mit Wartenden nimmt ChurchTools nur mit
 * `finish` weg (sonst 422).
 */
interface Lauf {
  routine: number;
  person: string;
  /** `not-started` (A9-5, gemessen 05.11.2026): schon vor der Routine angemeldet – kein Lauf, nur „möglich“. */
  status: 'finished' | 'waiting' | 'not-started';
  schritt: number | null;
}
const HEUTE = '2026-10-28';
let laeufe: Lauf[];
let mailsAnLaeufe: string[];
/** Welche Mail an wen ging – „Person: Betreff“ (A9-3b: mehrere Mails in einer Routine). */
let mailBetreffe: string[];
let entfernt: string[];
let restartFehler: boolean;
/** ChurchTools übernimmt die Mail, verliert aber Warten und Entfernen. */
let warteSchlucken: boolean;
/** ChurchTools behält beim Warten das alte Datum. */
let datumSchlucken: boolean;
/** Anmeldeschluss der Gruppe (`signUpClosingDate`) – `null`: keiner. */
let anmeldeschluss: string | null;
/** ChurchTools sagt 200 zum Anmeldeschluss, übernimmt ihn aber nicht. */
let schlussSchlucken: boolean;
/**
 * Löschdaten, die in eine Routine geschrieben wurden, während die Anmeldung an diesem Tag noch offen war – dann bekäme eine
 * neue Anmeldung die Bestätigung und wäre sofort entfernt (gemessen 28.10.2026). Muss immer leer bleiben.
 */
let offenBeimLoeschen: string[];
/** A9-5: Wer schon vor den Routinen angemeldet war (ältere Veranstaltung) – je Person ihr Status in der Gruppe. */
let vorherAngemeldet: { person: string; status: 'active' | 'waiting' | 'requested' }[];
/** Status der Gruppe: 1 freigegeben, 2 Entwurf (dort laufen Routinen nicht – echte Prüfung #866, 05.11.2026). */
let gruppenStatus: number;
/** H3: der Schalter in ChurchTools – `false`: Die Leitung bestätigt jede Anmeldung. */
let autoAccept: boolean;
/**
 * G3: E-Mail-Vorlagen der Gemeinde, wie am 30.12.2026 gemessen – Quelltext, `403` ohne das Recht, `502` als Aussetzer; was
 * hier fehlt, gibt es nicht (404, auch beim Schreiben einer Mail). Ohne `templateId` geschrieben, ist die Vorlage weg.
 */
let vorlagen: Map<number, string | 403 | 502>;
/** ChurchTools übernimmt die Mail, aber nicht die Vorlage. */
let vorlageSchlucken: boolean;
/** Nicht gemessen, darum nachgestellt: ChurchTools lehnt jedes Schreiben mit Vorlage ab (Person ohne das Recht). */
let vorlageVerboten: boolean;
/** F7a: die Spalten der Gruppe (`/groups/{id}/memberfields`) – Nummer und Name in ChurchTools. */
let spalten: { id: number; name: string }[];

/**
 * Bis wann ein Warte-Schritt hält. F7b, gemessen M3 (18.11.2026): Warten mit Dauer (`duration`, mindestens ein Tag) hält
 * wie ein künftiges Datum; an Ort und Stelle auf „bis heute“ umgestellt, laufen Wartende sofort durch.
 */
const haeltBis = (s: Schritt) =>
  s.actionData.duration ? '9999-12-31' : String(s.actionData.untilDate);

function laufWeiter(r: Routine, l: Lauf, ab: number) {
  for (const s of r.steps.slice(ab)) {
    if (s.actionKey === 'send-member-email') {
      if (s.isEnabled) {
        mailsAnLaeufe.push(l.person);
        mailBetreffe.push(`${l.person}: ${String(s.actionData.subject)}`);
      }
    } else if (s.actionKey === 'special:wait') {
      if (haeltBis(s) > HEUTE) {
        l.status = 'waiting';
        l.schritt = s.id;
        return;
      }
    } else if (s.actionKey === 'remove-member') {
      entfernt.push(l.person);
      laeufe = laeufe.filter((x) => x !== l);
      return;
    }
  }
  l.status = 'finished';
  l.schritt = null;
}

beforeEach(() => {
  routinen = new Map();
  naechste = 12;
  standardMail = true;
  checkin = false;
  codeMail = true;
  codeMailsAnBestehende = 0;
  checkinSchlucken = false;
  schlucken = false;
  beschreibungSchlucken = false;
  aufrufe = [];
  routinenPatches = [];
  laeufe = [];
  mailsAnLaeufe = [];
  mailBetreffe = [];
  entfernt = [];
  restartFehler = false;
  warteSchlucken = false;
  datumSchlucken = false;
  anmeldeschluss = null;
  schlussSchlucken = false;
  offenBeimLoeschen = [];
  vorherAngemeldet = [];
  gruppenStatus = 1;
  autoAccept = true;
  spalten = [];
  vorlagen = new Map();
  vorlageSchlucken = false;
  vorlageVerboten = false;
  ct.ctAlleSeiten.mockImplementation(async (pfad: string) => {
    const m = /^\/routines\/(\d+)\/runs(\?with_potential_domain_objects=true)?$/.exec(pfad);
    if (!m) throw new Error(`unerwartet: ${pfad}`);
    // Gemessen 05.11.2026: Die noch nie Gestarteten zeigt ChurchTools nur mit dem Zusatz.
    return laeufe
      .filter((l) => l.routine === Number(m[1]) && (m[2] || l.status !== 'not-started'))
      .map((l) => ({ status: l.status, routineStepId: l.schritt }));
  });
  // E113: Die Formular-Adresse steht in den Einstellungen der Veranstaltung – daraus das Ziel des Links in der Mail.
  ei.systemfelderNachziehen.mockResolvedValue({
    ...neueEinstellungen('kinder'),
    formularAdresse: 'https://anmeldung.beispiel.de/',
  });
  ei.teilnehmerRolle.mockResolvedValue(32);
  ei.anmeldungenIn.mockResolvedValue(0);
  ru.platzhalterLaden.mockResolvedValue(PLATZHALTER);
  ct.ctDaten.mockImplementation(async (pfad: string) => {
    if (pfad === '/groups/165')
      return {
        name: 'Kinderfreizeit',
        information: { groupStatusId: gruppenStatus },
        settings: {
          sendDefaultSignUpMail: standardMail,
          qrCodeCheckin: checkin,
          qrCodeCheckinAutomaticEmail: codeMail,
          signUpClosingDate: anmeldeschluss,
          autoAccept,
        },
      };
    const g = /^\/groups\/(\d+)\/members\/routines$/.exec(pfad);
    if (g)
      return [...routinen.values()]
        .filter((r) => (r.gruppe ?? 165) === Number(g[1]))
        .map((r) => ({
          id: r.id,
          groupTypeRoleId: r.rolle,
          groupMemberStatus: r.status,
          routine: structuredClone(r),
        }));
    const m = /^\/routines\/(\d+)$/.exec(pfad);
    if (m) return structuredClone(routinen.get(Number(m[1])));
    if (/^\/groups\/\d+\/memberfields$/.test(pfad))
      return spalten.map((f) => ({ type: 'group', field: f }));
    throw new Error(`unerwartet: ${pfad}`);
  });
  ct.ctAnfrage.mockImplementation(async (pfad: string, init?: RequestInit) => {
    const methode = init?.method ?? 'GET';
    aufrufe.push(`${methode} ${pfad}`);
    const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
    if (methode === 'POST' && pfad === '/routines') {
      const c = body.domainContext as { groupTypeRoleId: number; groupMemberStatus: string };
      const r: Routine = {
        id: naechste++,
        name: String(body.name),
        isEnabled: !!body.isEnabled,
        steps: [],
        rolle: c.groupTypeRoleId,
        status: c.groupMemberStatus,
        gruppe: (body.domainContext as { groupId: number }).groupId,
        description: null,
      };
      routinen.set(r.id, r);
      // Gemessen 24.10.2026: Eine neue Routine erfasst schon Angemeldete nicht – sie stehen als `not-started` da.
      for (const v of vorherAngemeldet.filter((x) => x.status === r.status))
        laeufe.push({ routine: r.id, person: v.person, status: 'not-started', schritt: null });
      return { data: { id: r.id } };
    }
    const v = /^\/htmltemplates\/(\d+)\/html$/.exec(pfad);
    if (methode === 'GET' && v) {
      const html = vorlagen.get(Number(v[1])) ?? 404;
      if (typeof html === 'number') throw new ApiError(html, 'x');
      return html;
    }
    const m = /^\/routines\/(\d+)$/.exec(pfad);
    if (methode === 'PATCH' && m) {
      // Nur die Routine wird verschluckt – so prüft der Test das Nachlesen der Routine, nicht das der Standard-Mail.
      if (schlucken) return null;
      routinenPatches.push(body);
      const r = routinen.get(Number(m[1]))!;
      // Gemessen 30.12.2026 (404): Lehnt ChurchTools die Vorlage ab, ist an der ganzen Routine nichts geändert.
      for (const s of (body.steps as Partial<Schritt>[] | undefined) ?? []) {
        const nr = s.actionData?.templateId as number | undefined;
        if (nr && vorlageVerboten) throw new ApiError(403, 'Forbidden');
        if (nr && !vorlagen.has(nr)) throw new ApiError(404, `HtmlTemplate ${nr} not found`);
      }
      // Gemessen 26.10.2026: ohne `description` im PATCH bleibt sie stehen.
      if ('description' in body && !beschreibungSchlucken)
        r.description = body.description as string | null;
      if ('isEnabled' in body) r.isEnabled = !!body.isEnabled;
      // Gemessen 28.10. (`'finished'`) und 04.11.2026 (Nummer eines Warte-Schritts): Die Läufe dort starten von vorn.
      if ('restart' in body) {
        if (restartFehler) throw new ApiError(502, 'x');
        for (const was of body.restart as (string | number)[])
          for (const l of laeufe.filter(
            (x) =>
              x.routine === r.id &&
              (was === 'finished' || was === 'not-started'
                ? x.status === was
                : x.status === 'waiting' && x.schritt === was),
          ))
            laufWeiter(r, l, 0);
      }
      if (!('steps' in body)) return null;
      let neu = (body.steps as Partial<Schritt>[]).map((s) => ({
        ...(s as Schritt),
        id: s.id ?? 100 + naechste++,
      }));
      for (const s of neu) {
        const nr = s.actionData?.templateId as number | undefined;
        if (s.actionKey === 'send-member-email')
          s.actionData = { ...s.actionData, templateId: vorlageSchlucken ? null : (nr ?? null) };
      }
      // Das Löschdatum steht im Warte-Schritt direkt vor „entfernen“ – davor warten die Erinnerungen (A9-3b).
      for (const w of neu.filter(
        (s, i) => s.actionKey === 'special:wait' && neu[i + 1]?.actionKey === 'remove-member',
      )) {
        const tag = String(w.actionData.untilDate);
        // Offen ist die Anmeldung am Löschtag, wenn sie keinen Schluss hat oder er (in UTC) erst an diesem Tag liegt.
        if (anmeldeschluss === null || anmeldeschluss.slice(0, 10) >= tag)
          offenBeimLoeschen.push(tag);
      }
      if (warteSchlucken) neu = neu.filter((s) => s.actionKey === 'send-member-email');
      if (datumSchlucken)
        neu = neu.map((s) => {
          const alt = r.steps.find((x) => x.id === s.id);
          return alt && s.actionKey === 'special:wait' ? { ...s, actionData: alt.actionData } : s;
        });
      const beenden = (body.finish as number[] | undefined) ?? [];
      const wartend = laeufe.filter((l) => l.routine === r.id && l.status === 'waiting');
      for (const l of wartend)
        if (!neu.some((s) => s.id === l.schritt)) {
          if (!beenden.includes(l.schritt!)) throw new ApiError(422, 'orphaned runs');
          l.status = 'finished';
          l.schritt = null;
        }
      r.steps = neu;
      for (const l of laeufe.filter((x) => x.routine === r.id && x.status === 'waiting')) {
        const i = neu.findIndex((s) => s.id === l.schritt);
        if (haeltBis(neu[i]) <= HEUTE) laufWeiter(r, l, i + 1);
      }
      return null;
    }
    if (methode === 'PATCH' && pfad === '/groups/165') {
      if ('sendDefaultSignUpMail' in body) standardMail = body.sendDefaultSignUpMail as boolean;
      if ('signUpClosingDate' in body && !schlussSchlucken)
        anmeldeschluss = body.signUpClosingDate as string | null;
      if ('qrCodeCheckinAutomaticEmail' in body)
        codeMail = body.qrCodeCheckinAutomaticEmail as boolean;
      if ('qrCodeCheckin' in body && !checkinSchlucken) {
        const an = body.qrCodeCheckin as boolean;
        // Ein Aufruf wirkt als Ganzes: Code-Mail schon aus → beim Einschalten keine Mails.
        if (an && !checkin && codeMail) codeMailsAnBestehende++;
        checkin = an;
      }
      return null;
    }
    throw new Error(`unerwartet: ${methode} ${pfad}`);
  });
});

describe('ablaeufeEinrichten', () => {
  it('legt Platz (aktiv) und Warteliste (wartend) für die Teilnehmerrolle an, beide an; danach Standard-Mail aus', async () => {
    await ablaeufeEinrichten(165, 7);
    // F7b: erst „Warteliste“ (Text der zweiten Mail), dann „Platz“ (ihr „Wann“ und ihre Schritte).
    expect([...routinen.values()].map((r) => r.status)).toEqual(['waiting', 'active']);
    const liste = [...routinen.values()].sort((x, y) => x.status.localeCompare(y.status));
    expect(liste.map((r) => [r.name, r.rolle, r.status, r.isEnabled])).toEqual([
      ['Anmeldungen: Platz', 32, 'active', true],
      ['Anmeldungen: Warteliste', 32, 'waiting', true],
    ]);
    const mail = (r: Routine) => r.steps[0].actionData;
    expect(liste.map((r) => mail(r).subject)).toEqual([
      'Kinderfreizeit: Anmeldung bestätigt',
      'Kinderfreizeit: Warteliste',
    ]);
    expect(liste.every((r) => mail(r).senderId === 7 && mail(r).addSignOutUrl === false)).toBe(
      true,
    );
    expect(standardMail).toBe(false);
    // Erst die Routinen, dann die Standard-Mail aus – nie ein Moment ganz ohne Mail.
    expect(aufrufe.at(-1)).toBe('PATCH /groups/165');
    // Das Feld „Anmelde-Schlüssel“ wird vorher angelegt.
    expect(ei.systemfelderNachziehen).toHaveBeenCalledWith(165);
    // Sicherheit (15.12.2026): Das Ziel des Links baut die Erweiterung – Formular-Adresse, Instanz, Gruppe –, aus dem Feld
    // kommt nur der Schlüssel dahinter.
    for (const r of liste)
      expect(String(mail(r).body)).toContain(
        `<a href="https://anmeldung.beispiel.de/#test-ecg-donrath.church.tools/165/abmelden/${PLATZHALTER.get('Anmelde-Schlüssel')}">`,
      );
  });

  it('noch einmal (Text geändert): keine neue Routine, der Mail-Schritt behält seine Nummer', async () => {
    await ablaeufeEinrichten(165, 7);
    const vorher = [...routinen.values()].map((r) => [r.id, r.steps[0].id]);
    await ablaeufeEinrichten(165, 9);
    expect(routinen.size).toBe(2);
    expect([...routinen.values()].map((r) => [r.id, r.steps[0].id])).toEqual(vorher);
    expect([...routinen.values()].every((r) => r.steps[0].actionData.senderId === 9)).toBe(true);
  });

  it('eigene Routine aus ChurchTools an derselben Stelle: bleibt unangetastet, Standard-Mail bleibt an', async () => {
    routinen.set(5, {
      id: 5,
      name: 'Willkommen (von Hand)',
      isEnabled: true,
      steps: [],
      rolle: 32,
      status: 'active',
    });
    await expect(ablaeufeEinrichten(165, 7)).rejects.toMatchObject({ status: 409 });
    expect(routinen.get(5)!.name).toBe('Willkommen (von Hand)');
    expect(aufrufe.some((a) => a === 'PATCH /routines/5')).toBe(false);
    expect(standardMail).toBe(true);
  });

  it('ChurchTools sagt 200, übernimmt die Routine aber nicht: Fehler, Standard-Mail bleibt an', async () => {
    routinen.set(12, {
      id: 12,
      name: 'Anmeldungen: Platz',
      isEnabled: false,
      steps: [],
      rolle: 32,
      status: 'active',
    });
    schlucken = true;
    await expect(ablaeufeEinrichten(165, 7)).rejects.toBeInstanceOf(NichtUebernommen);
    expect(standardMail).toBe(true);
  });

  it('fehlt ein Platzhalter (Feld in ChurchTools weg): nichts geschrieben, Meldung nennt das Feld', async () => {
    const ohne = new Map(PLATZHALTER);
    ohne.delete('Anmelde-Schlüssel');
    ru.platzhalterLaden.mockResolvedValue(ohne);
    const f = await ablaeufeEinrichten(165, 7).catch((x: unknown) => x);
    expect(f).toBeInstanceOf(ApiError);
    expect((f as ApiError).message).toContain('Anmelde-Schlüssel');
    expect(aufrufe).toEqual([]);
  });
});

describe('ablaeufeLesen', () => {
  it('vor dem Einrichten: nichts an, Standard-Mail an', async () => {
    expect(await ablaeufeLesen(165)).toEqual({
      platz: false,
      warte: false,
      standardMail: true,
      absender: null,
      absenderId: null,
      eigen: { platz: OHNE_EIGENEN_TEXT, warte: OHNE_EIGENEN_TEXT, erinnerung: OHNE_EIGENEN_TEXT },
      qr: false,
      loeschDatum: null,
      anmeldeschluss: null,
      erinnerungen: [],
      zweite: null,
      vorlage: null,
    });
  });
  it('nach dem Einrichten: beide an, Standard-Mail aus, Absender aus ChurchTools', async () => {
    await ablaeufeEinrichten(165, 7);
    // ChurchTools liefert den Absender als Person mit Namen (gemessen: `sender.title`).
    for (const r of routinen.values()) r.steps[0].actionData.sender = { title: 'Anna Leitung' };
    expect(await ablaeufeLesen(165)).toEqual({
      platz: true,
      warte: true,
      standardMail: false,
      absender: 'Anna Leitung',
      absenderId: 7,
      eigen: { platz: OHNE_EIGENEN_TEXT, warte: OHNE_EIGENEN_TEXT, erinnerung: OHNE_EIGENEN_TEXT },
      qr: false,
      loeschDatum: null,
      anmeldeschluss: null,
      erinnerungen: [],
      zweite: null,
      vorlage: null,
    });
  });
  it('abgeschaltet (z. B. beim Archivieren) oder fremd: zählt nicht als eingerichtet', async () => {
    await ablaeufeEinrichten(165, 7);
    const r = (name: string) => [...routinen.values()].find((x) => x.name === name)!;
    r('Anmeldungen: Platz').isEnabled = false;
    r('Anmeldungen: Warteliste').name = 'anders';
    const s = await ablaeufeLesen(165);
    expect([s.platz, s.warte]).toEqual([false, false]);
  });
});

describe('absenderAus (A9-1)', () => {
  it('wer freigibt, wenn er zur gewählten Leitung gehört – sonst die erste gewählte', () => {
    expect(absenderAus(new Set([4, 7]), 7)).toBe(7);
    expect(absenderAus(new Set([4, 9]), 7)).toBe(4);
    expect(absenderAus(new Set([4]), null)).toBe(4);
  });
  it('ohne Leitung: Fehler mit Satz statt Absturz', () => {
    expect(() => absenderAus(new Set(), 7)).toThrow('mindestens eine Person');
  });
});

describe('Eigener Text (A9-2a)', () => {
  const eigen = {
    betreff: 'Du bist dabei!',
    absatz: 'Bitte Schlafsack mitbringen.',
    gruss: 'Anna',
  };
  const platzRoutine = () => [...routinen.values()].find((r) => r.status === 'active')!;
  const warteRoutine = () => [...routinen.values()].find((r) => r.status === 'waiting')!;

  it('gespeichert in der Beschreibung der Routine, in der Mail eingesetzt, nachgelesen', async () => {
    await ablaeufeEinrichten(165, 7, { platz: eigen });
    expect(JSON.parse(platzRoutine().description!)).toEqual({ v: 1, ...eigen });
    expect(platzRoutine().steps[0].actionData.subject).toBe('Du bist dabei!');
    expect(String(platzRoutine().steps[0].actionData.body)).toContain(
      '<p>Bitte Schlafsack mitbringen.</p>',
    );
    // Die Warteliste bekam nichts Eigenes – und keine Beschreibung.
    expect(warteRoutine().description).toBeNull();
    expect((await ablaeufeLesen(165)).eigen.platz).toEqual(eigen);
  });

  it('neu schreiben ohne neuen Text (Termin geändert …): Beschreibung bleibt, Mail behält den eigenen Text', async () => {
    await ablaeufeEinrichten(165, 7, { platz: eigen });
    routinenPatches = [];
    await ablaeufeEinrichten(165, 9);
    expect(routinenPatches.every((b) => !('description' in b))).toBe(true);
    expect(JSON.parse(platzRoutine().description!)).toEqual({ v: 1, ...eigen });
    expect(String(platzRoutine().steps[0].actionData.body)).toContain(
      'Bitte Schlafsack mitbringen.',
    );
  });

  it('Kopie („Wie eine frühere Veranstaltung“): neue Routinen bekommen den eigenen Text der Vorlage', async () => {
    routinen.set(5, {
      id: 5,
      name: 'Anmeldungen: Platz',
      isEnabled: true,
      steps: [],
      rolle: 32,
      status: 'active',
      gruppe: 90,
      description: JSON.stringify({ v: 1, ...eigen }),
    });
    ei.systemfelderNachziehen.mockResolvedValue({ ...neueEinstellungen('kinder'), kopieVon: 90 });
    await ablaeufeEinrichten(165, 7);
    const neu = [...routinen.values()].find((r) => r.gruppe === 165 && r.status === 'active')!;
    expect(JSON.parse(neu.description!)).toEqual({ v: 1, ...eigen });
    expect(neu.steps[0].actionData.subject).toBe('Du bist dabei!');
    // Die Vorlage selbst bleibt unberührt.
    expect(routinen.get(5)!.steps).toEqual([]);
  });

  it('Kopie: auch der Erinnerungstext der Vorlage kommt mit (A9-3b)', async () => {
    const er = { betreff: 'Bald!', absatz: 'Abfahrt 16 Uhr', gruss: '' };
    routinen.set(5, {
      id: 5,
      name: 'Anmeldungen: Platz',
      isEnabled: true,
      steps: [],
      rolle: 32,
      status: 'active',
      gruppe: 90,
      description: JSON.stringify({ v: 1, ...OHNE_EIGENEN_TEXT, erinnerung: er }),
    });
    ei.systemfelderNachziehen.mockResolvedValue({ ...neueEinstellungen('kinder'), kopieVon: 90 });
    await ablaeufeEinrichten(165, 7);
    expect((await ablaeufeLesen(165)).eigen.erinnerung).toEqual(er);
  });

  it('zu lang → 422, bevor etwas geschrieben wird', async () => {
    const f = await ablaeufeEinrichten(165, 7, {
      platz: { ...eigen, absatz: 'x'.repeat(1000) },
    }).catch((x: unknown) => x);
    expect(f).toMatchObject({ status: 422 });
    expect(aufrufe).toEqual([]);
  });

  it('ChurchTools speichert die Beschreibung nicht → Fehler statt „gespeichert“', async () => {
    await ablaeufeEinrichten(165, 7);
    // Schritte (Betreff, Text) kommen an, nur die Beschreibung nicht – das muss das Nachlesen der Beschreibung finden.
    beschreibungSchlucken = true;
    await expect(ablaeufeEinrichten(165, 7, { platz: eigen })).rejects.toBeInstanceOf(
      NichtUebernommen,
    );
  });
});

describe('F7a – Antworten in der Bestätigung', () => {
  /** „Telefon“ heißt in ChurchTools „Telefon (2)“ (`ctFeldName`) – der Platzhalter geht über den Namen der Spalte. */
  function mitTelefon() {
    const e = { ...neueEinstellungen('kinder'), ctFelder: { tel: 603 } };
    spalten = [{ id: 603, name: 'Telefon (2)' }];
    ru.platzhalterLaden.mockResolvedValue(
      new Map([...PLATZHALTER, ['Telefon (2)', '{{{groupMemberField.telefon2}}}']]),
    );
    ei.systemfelderNachziehen.mockResolvedValue(e);
    return e;
  }
  const bestaetigung = () =>
    String([...routinen.values()].find((r) => r.status === 'active')!.steps[0].actionData.body);

  it('Speichern: [Telefon] wird zum Platzhalter der Spalte, wie sie in ChurchTools heißt', async () => {
    mitTelefon();
    await ablaeufeEinrichten(165, 7, {
      platz: { betreff: '', absatz: 'Wir rufen dich unter [Telefon] an.', gruss: '' },
    });
    expect(bestaetigung()).toContain(
      '<p>Wir rufen dich unter {{{groupMemberField.telefon2}}} an.</p>',
    );
  });

  it('Abgleich (Kontakt geändert): schreibt mit denselben Spalten – der Platzhalter bleibt', async () => {
    const e = mitTelefon();
    await ablaeufeEinrichten(165, 7, {
      platz: { betreff: '', absatz: 'Wir rufen dich unter [Telefon] an.', gruss: '' },
    });
    ei.systemfelderNachziehen.mockResolvedValue({ ...e, kontakt: 'neu@x.de' });
    await ablaeufeAbgleichen(165);
    expect(bestaetigung()).toContain('neu@x.de');
    expect(bestaetigung()).toContain('{{{groupMemberField.telefon2}}}');
  });

  it('Spalte fehlt in ChurchTools: nichts geschrieben, die Meldung nennt die Frage', async () => {
    mitTelefon();
    spalten = [];
    await expect(
      ablaeufeEinrichten(165, 7, {
        platz: { betreff: '', absatz: 'Telefon: [Telefon]', gruss: '' },
      }),
    ).rejects.toThrow('Für die Bestätigungsmail fehlen in ChurchTools: Telefon.');
    expect(routinen.size).toBe(0);
  });
});

describe('ablaeufeAbgleichen (A9-2a)', () => {
  it('passt alles: nichts geschrieben', async () => {
    await ablaeufeEinrichten(165, 7);
    aufrufe = [];
    await ablaeufeAbgleichen(165);
    expect(aufrufe).toEqual([]);
  });

  it('Einstellungen geändert (Kontakt): neu geschrieben – mit Absender und eigenem Text von dort', async () => {
    await ablaeufeEinrichten(165, 9, {
      warte: { betreff: '', absatz: 'Wir melden uns.', gruss: '' },
    });
    const e = { ...neueEinstellungen('kinder'), kontakt: 'neu@x.de' };
    ei.systemfelderNachziehen.mockResolvedValue(e);
    // Wie gemessen: Den Absender liefert ChurchTools als Nummer im Schritt.
    const stand = await ablaeufeAbgleichen(165);
    const body = (s: string) =>
      String([...routinen.values()].find((r) => r.status === s)!.steps[0].actionData.body);
    expect(body('active')).toContain('neu@x.de');
    expect(body('waiting')).toContain('Wir melden uns.');
    expect([...routinen.values()].every((r) => r.steps[0].actionData.senderId === 9)).toBe(true);
    expect(stand.platz && stand.warte).toBe(true);
  });

  it('Update (15.12.2026): fehlt „Anmelde-Schlüssel“, wird es VOR dem Lesen der Platzhalter angelegt – die Mail kommt beim selben Öffnen', async () => {
    await ablaeufeEinrichten(165, 7);
    // Vorher: Mail ohne den Link-Absatz (wie bei einer Veranstaltung von vor dem Update) …
    for (const r of routinen.values()) r.steps[0].actionData.body = '<p>alt</p>';
    // … und ChurchTools kennt den Platzhalter erst, wenn das Feld angelegt ist.
    let angelegt = false;
    ei.systemfelderNachziehen.mockImplementation(async () => {
      await Promise.resolve();
      angelegt = true;
      return { ...neueEinstellungen('kinder'), formularAdresse: 'https://anmeldung.beispiel.de/' };
    });
    ru.platzhalterLaden.mockImplementation(async () => {
      if (angelegt) return PLATZHALTER;
      const ohne = new Map(PLATZHALTER);
      ohne.delete('Anmelde-Schlüssel');
      return ohne;
    });
    await ablaeufeAbgleichen(165);
    for (const r of routinen.values())
      expect(String(r.steps[0].actionData.body)).toContain(
        `/abmelden/${PLATZHALTER.get('Anmelde-Schlüssel')}`,
      );
  });

  it('abgeschaltet (archiviert) oder nicht eingerichtet: nichts geschrieben', async () => {
    expect((await ablaeufeAbgleichen(165)).platz).toBe(false);
    await ablaeufeEinrichten(165, 7);
    // Die Warteliste abgeschaltet (z. B. in ChurchTools von Hand) – der Absender aus „Platz“ ist noch da, der Abgleich
    // darf sie trotzdem nicht wieder einschalten.
    [...routinen.values()].find((r) => r.status === 'waiting')!.isEnabled = false;
    ei.systemfelderNachziehen.mockResolvedValue({
      ...neueEinstellungen('kinder'),
      kontakt: 'neu@x.de',
    });
    aufrufe = [];
    await ablaeufeAbgleichen(165);
    expect(aufrufe).toEqual([]);
  });
});

describe('vorschauPerson (A9-2a)', () => {
  it('erste Person mit passendem Status – sonst der Absender (dann ohne Betrag, Nr., Link)', async () => {
    ct.ctAlleSeiten.mockResolvedValue([
      { personId: 1, groupTypeRoleId: 35, groupMemberStatus: 'active' },
      { personId: 40, groupTypeRoleId: 32, groupMemberStatus: 'waiting' },
      { personId: 41, groupTypeRoleId: 32, groupMemberStatus: 'active' },
    ]);
    expect(await vorschauPerson(165, 'platz', 7)).toEqual({ personId: 41, echt: true });
    expect(await vorschauPerson(165, 'warte', 7)).toEqual({ personId: 40, echt: true });
    ct.ctAlleSeiten.mockResolvedValue([]);
    expect(await vorschauPerson(165, 'platz', 7)).toEqual({ personId: 7, echt: false });
  });

  it('Beendete zählen nicht – mit Platz wie wartend', async () => {
    const ende = { groupTypeRoleId: 32, memberEndDate: '2026-10-20' };
    ct.ctAlleSeiten.mockResolvedValue([
      { personId: 40, groupMemberStatus: 'waiting', ...ende },
      { personId: 41, groupMemberStatus: 'active', ...ende },
    ]);
    expect(await vorschauPerson(165, 'platz', 7)).toEqual({ personId: 7, echt: false });
    expect(await vorschauPerson(165, 'warte', 7)).toEqual({ personId: 7, echt: false });
  });
});

describe('Check-in-Code (A9-2b)', () => {
  const body = (s: string) =>
    String([...routinen.values()].find((r) => r.status === s)!.steps[0].actionData.body);

  it('an: Check-in an und eigene Code-Mail aus in einem Aufruf – keine Mails an schon Angemeldete', async () => {
    await ablaeufeEinrichten(165, 7, undefined, true);
    expect([checkin, codeMail, codeMailsAnBestehende]).toEqual([true, false, 0]);
    expect(body('active')).toContain('groupMember.checkInCodeQr');
    expect(body('waiting')).not.toContain('groupMember.checkInCodeQr');
    expect((await ablaeufeLesen(165)).qr).toBe(true);
  });

  it('aus: Check-in aus, der Code verschwindet aus der Bestätigung', async () => {
    await ablaeufeEinrichten(165, 7, undefined, true);
    await ablaeufeEinrichten(165, 7, undefined, false);
    expect(checkin).toBe(false);
    expect(body('active')).not.toContain('groupMember.checkInCodeQr');
    expect((await ablaeufeLesen(165)).qr).toBe(false);
  });

  it('ohne Angabe (Freigeben, Abgleich): bleibt, wie es in ChurchTools steht – aus wird nicht angefasst', async () => {
    await ablaeufeEinrichten(165, 7);
    expect(checkin).toBe(false);
    expect(codeMail).toBe(true);
    expect(body('active')).not.toContain('groupMember.checkInCodeQr');
  });

  it('ChurchTools übernimmt den Check-in nicht → Fehler statt „gespeichert“', async () => {
    checkinSchlucken = true;
    await expect(ablaeufeEinrichten(165, 7, undefined, true)).rejects.toBeInstanceOf(
      NichtUebernommen,
    );
  });

  it('Abgleich: in ChurchTools eingeschaltet (Code-Mail an) → Code in die Bestätigung, Code-Mail aus', async () => {
    await ablaeufeEinrichten(165, 7);
    checkin = true; // jemand schaltet den Check-in in ChurchTools ein – dort ist die Code-Mail vorgegeben
    const stand = await ablaeufeAbgleichen(165);
    expect(stand.qr).toBe(true);
    expect(codeMail).toBe(false);
    expect(body('active')).toContain('groupMember.checkInCodeQr');
    aufrufe = [];
    await ablaeufeAbgleichen(165);
    expect(aufrufe).toEqual([]);
  });

  it('Abgleich: Code steht schon in der Mail, aber in ChurchTools ist die Code-Mail wieder an → wieder aus', async () => {
    await ablaeufeEinrichten(165, 7, undefined, true);
    codeMail = true;
    await ablaeufeAbgleichen(165);
    expect(codeMail).toBe(false);
  });

  it('Abgleich: in ChurchTools ausgeschaltet → Code verschwindet aus der Bestätigung', async () => {
    await ablaeufeEinrichten(165, 7, undefined, true);
    checkin = false;
    await ablaeufeAbgleichen(165);
    expect(body('active')).not.toContain('groupMember.checkInCodeQr');
  });
});

describe('Löschen (A9-3a)', () => {
  /** Einstellungen mit Termin – Ende `ende`, Frist `monate`. */
  const mitTermin = (ende: string, monate = 3) => {
    const e = {
      ...neueEinstellungen('kinder'),
      termin: { beginn: `${ende}T10:00`, ende: `${ende}T18:00`, ort: '', terminId: 1 },
      loeschfristMonate: monate,
    };
    ei.systemfelderNachziehen.mockResolvedValue(e);
    return e;
  };
  const routine = (status: string) => [...routinen.values()].find((x) => x.status === status)!;
  const schritte = (status: string) => routine(status).steps.map((s) => s.actionKey);
  const ZONE = 'Europe/Berlin';
  const optionen = { heute: HEUTE, zeitzone: ZONE };
  // Wächter für alle Fälle hier: Nie steht ein Löschdatum in einer Routine, während die Anmeldung an dem Tag noch offen ist.
  afterEach(() => expect(offenBeimLoeschen).toEqual([]));

  it('mit Termin: beide Routinen warten bis Ende + Frist und entfernen dann; Lesen zeigt das Datum', async () => {
    mitTermin('2026-11-15');
    await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
    for (const s of ['active', 'waiting']) {
      expect(schritte(s)).toEqual(['send-member-email', 'special:wait', 'remove-member']);
      expect(routine(s).steps[1].actionData.untilDate).toBe('2027-02-15');
    }
    expect((await ablaeufeLesen(165)).loeschDatum).toBe('2027-02-15');
  });

  it('schon Angemeldete (abgeschlossene Läufe) kommen ohne Mail ins Warten; die Mail ist danach wieder an', async () => {
    await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
    laeufe = [
      { routine: routine('active').id, person: 'Lena', status: 'finished', schritt: null },
      { routine: routine('waiting').id, person: 'Paul', status: 'finished', schritt: null },
    ];
    mitTermin('2026-11-15');
    await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
    expect(laeufe.map((l) => [l.person, l.status])).toEqual([
      ['Lena', 'waiting'],
      ['Paul', 'waiting'],
    ]);
    expect(mailsAnLaeufe).toEqual([]);
    expect([routine('active'), routine('waiting')].every((r) => r.steps[0].isEnabled)).toBe(true);
  });

  it('ohne abgeschlossene Läufe wird nichts neu gestartet (die Mail bleibt durchgehend an)', async () => {
    mitTermin('2026-11-15');
    await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
    expect(routinenPatches.some((b) => 'restart' in b)).toBe(false);
    expect(
      routinenPatches.every(
        (b) => !('steps' in b) || (b.steps as { isEnabled: boolean }[])[0].isEnabled,
      ),
    ).toBe(true);
  });

  it('scheitert der Neustart, wird die Mail trotzdem wieder eingeschaltet', async () => {
    await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
    laeufe = [{ routine: routine('active').id, person: 'Lena', status: 'finished', schritt: null }];
    mitTermin('2026-11-15');
    restartFehler = true;
    await expect(ablaeufeEinrichten(165, 7, undefined, undefined, optionen)).rejects.toMatchObject({
      status: 502,
    });
    expect(routine('active').steps[0].isEnabled).toBe(true);
  });

  it('neues Datum heute oder früher: erst Rückfrage (nichts geschrieben), mit Bestätigung wird sofort entfernt', async () => {
    mitTermin('2026-11-15');
    await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
    laeufe = [
      {
        routine: routine('active').id,
        person: 'Lena',
        status: 'waiting',
        schritt: routine('active').steps[1].id,
      },
    ];
    ei.anmeldungenIn.mockResolvedValue(1);
    mitTermin('2026-07-28'); // + 3 Monate = heute
    routinenPatches = [];
    const f = await ablaeufeEinrichten(165, 7, undefined, undefined, optionen).catch(
      (x: unknown) => x,
    );
    expect(f).toBeInstanceOf(LoeschdatumVorbei);
    expect((f as LoeschdatumVorbei).datum).toBe('2026-10-28');
    expect((f as LoeschdatumVorbei).anzahl).toBe(1);
    expect(routinenPatches).toEqual([]);
    expect(entfernt).toEqual([]);
    expect(anmeldeschluss).toBe('2027-02-14T22:59:00Z');
    await ablaeufeEinrichten(165, 7, undefined, undefined, {
      ...optionen,
      loeschenBestaetigt: true,
    });
    expect(entfernt).toEqual(['Lena']);
    // Die Anmeldung ist mit zu – wer jetzt käme, bekäme sonst „Du bist dabei!“ und wäre sofort wieder weg.
    expect(anmeldeschluss).toBe('2026-10-27T22:59:00Z');
  });

  it('neues Datum heute oder früher, aber niemand angemeldet: ohne Rückfrage geschrieben – es geht nichts verloren', async () => {
    // Echte Prüfung 04.11.2026: Eine frisch freigegebene, leere Veranstaltung fragte „Sofort löschen?“.
    mitTermin('2026-07-28');
    await expect(ablaeufeEinrichten(165, 7, undefined, undefined, optionen)).resolves.toBeNull();
    expect(ei.anmeldungenIn).toHaveBeenCalledWith(165);
    for (const r of ['active', 'waiting'])
      expect(routine(r).steps[1].actionData.untilDate).toBe('2026-10-28');
  });

  it('steht das erreichte Datum schon so in ChurchTools, fragt es nicht noch einmal', async () => {
    mitTermin('2026-07-28');
    await ablaeufeEinrichten(165, 7, undefined, undefined, {
      ...optionen,
      loeschenBestaetigt: true,
    });
    await expect(ablaeufeEinrichten(165, 9, undefined, undefined, optionen)).resolves.toBeNull();
  });

  it('Termin entfernt: Warten und Entfernen fallen weg, Wartende werden beendet statt entfernt', async () => {
    mitTermin('2026-11-15');
    await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
    laeufe = [
      {
        routine: routine('active').id,
        person: 'Lena',
        status: 'waiting',
        schritt: routine('active').steps[1].id,
      },
    ];
    ei.systemfelderNachziehen.mockResolvedValue(neueEinstellungen('kinder'));
    await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
    expect(schritte('active')).toEqual(['send-member-email']);
    expect(laeufe.map((l) => l.status)).toEqual(['finished']);
    expect(entfernt).toEqual([]);
  });

  it('ChurchTools übernimmt Warten und Entfernen nicht → Fehler statt „gespeichert“', async () => {
    mitTermin('2026-11-15');
    warteSchlucken = true;
    await expect(ablaeufeEinrichten(165, 7, undefined, undefined, optionen)).rejects.toBeInstanceOf(
      NichtUebernommen,
    );
  });

  it('ChurchTools behält das alte Datum → Fehler statt „gespeichert“', async () => {
    mitTermin('2026-11-15');
    await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
    mitTermin('2026-11-15', 6);
    datumSchlucken = true;
    await expect(ablaeufeEinrichten(165, 7, undefined, undefined, optionen)).rejects.toBeInstanceOf(
      NichtUebernommen,
    );
  });

  it('Abgleich: nur die Frist geändert (die Mail bleibt gleich) → das Datum zieht trotzdem mit', async () => {
    mitTermin('2026-11-15');
    await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
    mitTermin('2026-11-15', 6);
    const stand = await ablaeufeAbgleichen(165, HEUTE, ZONE);
    expect(stand.loeschDatum).toBe('2027-05-15');
  });

  it('Abgleich: Termin verschoben → das Datum zieht mit', async () => {
    mitTermin('2026-11-15');
    await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
    mitTermin('2026-12-05');
    const stand = await ablaeufeAbgleichen(165, HEUTE, ZONE);
    expect(stand.loeschDatum).toBe('2027-03-05');
    expect(routine('waiting').steps[1].actionData.untilDate).toBe('2027-03-05');
  });

  it('Abgleich: neues Datum heute oder früher → nichts geschrieben, nur der Hinweis (E3)', async () => {
    mitTermin('2026-11-15');
    await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
    laeufe = [
      {
        routine: routine('active').id,
        person: 'Lena',
        status: 'waiting',
        schritt: routine('active').steps[1].id,
      },
    ];
    ei.anmeldungenIn.mockResolvedValue(1);
    mitTermin('2026-06-01');
    routinenPatches = [];
    const stand = await ablaeufeAbgleichen(165, HEUTE, ZONE);
    expect(stand.loeschenOffen).toBe('2026-09-01');
    expect(stand.loeschDatum).toBe('2027-02-15');
    expect(routinenPatches).toEqual([]);
    expect(entfernt).toEqual([]);
  });

  it('Abgleich: neues Datum heute oder früher, niemand angemeldet → still geschrieben, kein Hinweis', async () => {
    mitTermin('2026-11-15');
    await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
    mitTermin('2026-06-01');
    const stand = await ablaeufeAbgleichen(165, HEUTE, ZONE);
    expect(stand.loeschenOffen).toBeUndefined();
    expect(stand.loeschDatum).toBe('2026-09-01');
  });

  describe('Anmeldeschluss vor dem Löschdatum (Fund der echten Prüfung)', () => {
    it('ohne Anmeldeschluss: schließt am Tag vor dem Löschdatum um 23:59 Ortszeit; Lesen zeigt ihn', async () => {
      mitTermin('2026-11-15');
      await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
      expect(anmeldeschluss).toBe('2027-02-14T22:59:00Z');
      expect((await ablaeufeLesen(165)).anmeldeschluss).toBe('2027-02-14T22:59:00Z');
    });

    it('ein späterer Anmeldeschluss wird vorgezogen (Sommerzeit: 21:59 UTC), ein früherer bleibt unberührt', async () => {
      mitTermin('2026-05-20'); // + 3 Monate = 20.08., Vortag in der Sommerzeit
      anmeldeschluss = '2026-09-01T21:59:00Z';
      await ablaeufeEinrichten(165, 7, undefined, undefined, {
        ...optionen,
        heute: '2026-05-01',
      });
      expect(anmeldeschluss).toBe('2026-08-19T21:59:00Z');
      mitTermin('2026-11-15');
      anmeldeschluss = '2026-11-10T22:59:00Z';
      aufrufe = [];
      await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
      expect(anmeldeschluss).toBe('2026-11-10T22:59:00Z');
      // Genau ein PATCH an die Gruppe: Standard-Mail aus – der Anmeldeschluss wird nicht angefasst.
      expect(aufrufe.filter((a) => a === 'PATCH /groups/165')).toHaveLength(1);
    });

    it('ohne Termin (kein Löschdatum) bleibt eine offene Anmeldung offen', async () => {
      await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
      expect(anmeldeschluss).toBeNull();
    });

    it('ChurchTools übernimmt den Anmeldeschluss nicht → Fehler, bevor ein Löschdatum geschrieben ist', async () => {
      mitTermin('2026-11-15');
      schlussSchlucken = true;
      await expect(
        ablaeufeEinrichten(165, 7, undefined, undefined, optionen),
      ).rejects.toBeInstanceOf(NichtUebernommen);
      expect(routinenPatches).toEqual([]);
    });

    it('Abgleich: Anmeldung wieder geöffnet (Schluss leer oder zu spät) → der Abgleich zieht ihn wieder vor', async () => {
      mitTermin('2026-11-15');
      await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
      anmeldeschluss = null;
      const stand = await ablaeufeAbgleichen(165, HEUTE, ZONE);
      expect(anmeldeschluss).toBe('2027-02-14T22:59:00Z');
      expect(stand.anmeldeschluss).toBe('2027-02-14T22:59:00Z');
      anmeldeschluss = '2027-02-15T22:59:00Z';
      await ablaeufeAbgleichen(165, HEUTE, ZONE);
      expect(anmeldeschluss).toBe('2027-02-14T22:59:00Z');
    });
  });
});

describe('Erinnerungen (A9-3b)', () => {
  const ZONE = 'Europe/Berlin';
  const optionen = { heute: HEUTE, zeitzone: ZONE };
  /** Termin am So, 15.11.2026 (Löschen 15.02.2027); `tage` vor dem Beginn. */
  const mitTagen = (tage?: number[], ende = '2026-11-15') => {
    const e = {
      ...neueEinstellungen('kinder'),
      termin: { beginn: `${ende}T10:00`, ende: `${ende}T18:00`, ort: '', terminId: 1 },
      loeschfristMonate: 3,
      ...(tage ? { erinnerungTage: tage } : {}),
    };
    ei.systemfelderNachziehen.mockResolvedValue(e);
    return e;
  };
  const routine = (status: string) => [...routinen.values()].find((x) => x.status === status)!;
  const schritte = (status: string) =>
    routine(status).steps.map((s) =>
      s.actionKey === 'special:wait' ? `warten ${String(s.actionData.untilDate)}` : s.actionKey,
    );
  /** Nummer des n-ten Warte-Schritts in „Platz“. */
  const warten = (n: number) =>
    routine('active').steps.filter((s) => s.actionKey === 'special:wait')[n].id;
  const lauf = (person: string, schritt: number | null, status: Lauf['status'] = 'waiting') => ({
    routine: routine('active').id,
    person,
    status,
    schritt,
  });
  afterEach(() => expect(offenBeimLoeschen).toEqual([]));

  it('eingeschaltet: „Platz“ wartet je Erinnerung und schickt sie, vor dem Löschen; die Warteliste nicht; Lesen zeigt sie', async () => {
    mitTagen([3, 14]);
    await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
    expect(schritte('active')).toEqual([
      'send-member-email',
      'warten 2026-11-01',
      'send-member-email',
      'warten 2026-11-12',
      'send-member-email',
      'warten 2027-02-15',
      'remove-member',
    ]);
    expect(schritte('waiting')).toEqual([
      'send-member-email',
      'warten 2027-02-15',
      'remove-member',
    ]);
    const mails = routine('active').steps.filter((s) => s.actionKey === 'send-member-email');
    expect(mails.map((s) => s.actionData.subject)).toEqual([
      'Kinderfreizeit: Anmeldung bestätigt',
      'Bald ist es so weit: Kinderfreizeit',
      'Bald ist es so weit: Kinderfreizeit',
    ]);
    expect((await ablaeufeLesen(165)).erinnerungen).toEqual([
      { datum: '2026-11-01', an: true },
      { datum: '2026-11-12', an: true },
    ]);
  });

  it('E7: wer schon am Löschen wartet, kommt ohne Mail an die erste Erinnerung; die Bestätigung ist danach an', async () => {
    mitTagen();
    await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
    laeufe = [lauf('Lena', warten(0))];
    mitTagen([14, 3]);
    await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
    expect(laeufe.map((l) => [l.person, l.status, l.schritt])).toEqual([
      ['Lena', 'waiting', warten(0)],
    ]);
    expect(mailBetreffe).toEqual([]);
    expect(routine('active').steps[0].isEnabled).toBe(true);
    expect(
      routinenPatches.some((b) => JSON.stringify(b.restart) === JSON.stringify([warten(2)])),
    ).toBe(true);
  });

  it('abgeschlossene Läufe (vor dem Löschen angemeldet) kommen ebenso ohne Mail an die erste Erinnerung', async () => {
    await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
    laeufe = [lauf('Paul', null, 'finished')];
    mitTagen([3]);
    await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
    expect(laeufe.map((l) => [l.status, l.schritt])).toEqual([['waiting', warten(0)]]);
    expect(mailBetreffe).toEqual([]);
  });

  it('wer schon an der richtigen Erinnerung wartet, wird nicht neu gestartet', async () => {
    mitTagen([3]);
    await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
    laeufe = [lauf('Lena', warten(0))];
    routinenPatches = [];
    mitTagen([5]);
    await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
    expect(routinenPatches.some((b) => 'restart' in b)).toBe(false);
    // Das Datum zieht mit, Lena bleibt an ihrem Schritt.
    expect(laeufe.map((l) => l.schritt)).toEqual([warten(0)]);
    expect(schritte('active')[1]).toBe('warten 2026-11-10');
  });

  it('Erinnerung entfernt, während jemand an ihr wartet: läuft ohne Mail weiter, kein 422, fällt nicht aus dem Löschen', async () => {
    mitTagen([14, 3]);
    await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
    laeufe = [lauf('Lena', warten(1))];
    mitTagen([14]);
    await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
    expect(schritte('active')).toEqual([
      'send-member-email',
      'warten 2026-11-01',
      'send-member-email',
      'warten 2027-02-15',
      'remove-member',
    ]);
    expect(mailBetreffe).toEqual([]);
    expect(entfernt).toEqual([]);
    // Neu gestartet steht sie an der verbliebenen Erinnerung – der Tag kommt noch.
    expect(laeufe.map((l) => [l.status, l.schritt])).toEqual([['waiting', warten(0)]]);
  });

  it('alle Erinnerungen aus: Wartende laufen ohne Mail bis zum Löschen', async () => {
    mitTagen([3]);
    await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
    laeufe = [lauf('Lena', warten(0))];
    mitTagen([]);
    await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
    expect(schritte('active')).toEqual(['send-member-email', 'warten 2027-02-15', 'remove-member']);
    expect(laeufe.map((l) => [l.status, l.schritt])).toEqual([['waiting', warten(0)]]);
    expect(mailBetreffe).toEqual([]);
  });

  it('R7: Tag erreicht – beim Neustart schickt keine fällige Erinnerung; danach bleibt nur die zuletzt fällige an', async () => {
    // Termin am 30.10. → 14 Tage = 16.10. und 3 Tage = 27.10. sind vorbei (HEUTE 28.10.), 1 Tag = 29.10. kommt.
    mitTagen();
    await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
    laeufe = [lauf('Lena', null, 'finished')];
    mitTagen([14, 3, 1], '2026-10-30');
    await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
    expect(mailBetreffe).toEqual([]);
    expect(laeufe.map((l) => l.schritt)).toEqual([warten(2)]);
    expect((await ablaeufeLesen(165)).erinnerungen.map((x) => x.an)).toEqual([false, true, true]);
  });

  it('Termin entfernt: auch die Erinnerungen fallen weg, Wartende werden beendet statt entfernt', async () => {
    mitTagen([14, 3]);
    await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
    laeufe = [lauf('Lena', warten(1)), lauf('Paul', warten(2))];
    ei.systemfelderNachziehen.mockResolvedValue(neueEinstellungen('kinder'));
    await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
    expect(schritte('active')).toEqual(['send-member-email']);
    expect(laeufe.map((l) => l.status)).toEqual(['finished', 'finished']);
    expect(entfernt).toEqual([]);
  });

  it('eigener Text: steht mit in der Beschreibung von „Platz“, der Bestätigungstext bleibt; zusammen zu lang → 422 vorher', async () => {
    mitTagen([3]);
    const best = { betreff: 'Dabei!', absatz: 'Schlafsack', gruss: '' };
    await ablaeufeEinrichten(165, 7, { platz: best }, undefined, optionen);
    const er = { betreff: 'Bald!', absatz: 'Abfahrt 16 Uhr', gruss: '' };
    await ablaeufeEinrichten(165, 7, { erinnerung: er }, undefined, optionen);
    const stand = await ablaeufeLesen(165);
    expect(stand.eigen.platz).toEqual(best);
    expect(stand.eigen.erinnerung).toEqual(er);
    const mails = routine('active').steps.filter((s) => s.actionKey === 'send-member-email');
    expect(mails.map((s) => s.actionData.subject)).toEqual(['Dabei!', 'Bald!']);
    expect(String(mails[1].actionData.body)).toContain('Abfahrt 16 Uhr');

    const halb = { betreff: '', absatz: 'x'.repeat(480), gruss: '' };
    aufrufe = [];
    const f = await ablaeufeEinrichten(
      165,
      7,
      { platz: halb, erinnerung: halb },
      undefined,
      optionen,
    ).catch((x: unknown) => x);
    expect(f).toMatchObject({ status: 422 });
    expect(aufrufe.filter((a) => a.startsWith('PATCH'))).toEqual([]);
  });

  it('ChurchTools verliert eine Erinnerung → Fehler statt „gespeichert“', async () => {
    mitTagen([3]);
    datumSchlucken = true;
    await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
    datumSchlucken = false;
    mitTagen([5]);
    datumSchlucken = true;
    await expect(ablaeufeEinrichten(165, 7, undefined, undefined, optionen)).rejects.toBeInstanceOf(
      NichtUebernommen,
    );
  });

  describe('Abgleich', () => {
    it('passt alles (mit Erinnerungen): nichts geschrieben', async () => {
      mitTagen([14, 3]);
      await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
      routinenPatches = [];
      await ablaeufeAbgleichen(165, HEUTE, ZONE);
      expect(routinenPatches).toEqual([]);
    });

    it('Tage in den Einstellungen geändert → die Erinnerungen ziehen mit', async () => {
      mitTagen([14]);
      await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
      mitTagen([14, 3]);
      const stand = await ablaeufeAbgleichen(165, HEUTE, ZONE);
      expect(stand.erinnerungen.map((x) => x.datum)).toEqual(['2026-11-01', '2026-11-12']);
    });

    it('Termin verschoben → die Tage ziehen mit', async () => {
      mitTagen([3]);
      await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
      mitTagen([3], '2026-12-05');
      const stand = await ablaeufeAbgleichen(165, HEUTE, ZONE);
      expect(stand.erinnerungen).toEqual([{ datum: '2026-12-02', an: true }]);
    });

    it('R7: ein späterer Tag – die ältere vorbeie wird ausgeschaltet, die zuletzt fällige bleibt an', async () => {
      mitTagen([14, 3]);
      await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
      const stand = await ablaeufeAbgleichen(165, '2026-11-13', ZONE);
      expect(stand.erinnerungen).toEqual([
        { datum: '2026-11-01', an: false },
        { datum: '2026-11-12', an: true },
      ]);
    });
  });
});

describe('Archiv (A9-4)', () => {
  const ZONE = 'Europe/Berlin';
  /** Termin am 01.07.2026 → Löschdatum 01.10.2026 – vor HEUTE (28.10.2026). */
  const vorbei = () =>
    ei.systemfelderNachziehen.mockResolvedValue({
      ...neueEinstellungen('kinder'),
      termin: { beginn: '2026-07-01T10:00', ende: '2026-07-01T18:00', ort: '', terminId: 1 },
      loeschfristMonate: 3,
    });
  const unsere = () => [...routinen.values()].filter((r) => (r.gruppe ?? 165) === 165);
  /** Wie ChurchTools beim Archivieren (gemessen 24.10.2026): unsere Routinen gehen aus. */
  const archivieren = () => unsere().forEach((r) => (r.isEnabled = false));

  it('ablaeufeWiederAn: schaltet unsere abgeschalteten Routinen wieder ein, nachgelesen; fremde bleiben unberührt', async () => {
    await ablaeufeEinrichten(165, 7);
    archivieren();
    routinen.set(5, {
      id: 5,
      name: 'Von Hand',
      isEnabled: false,
      steps: [],
      rolle: 32,
      status: 'x',
    });
    await ablaeufeWiederAn(165);
    expect(
      unsere()
        .filter((r) => r.id !== 5)
        .every((r) => r.isEnabled),
    ).toBe(true);
    expect(routinen.get(5)!.isEnabled).toBe(false);
  });

  it('ablaeufeWiederAn: ChurchTools übernimmt es nicht → Fehler statt „zurückgeholt“', async () => {
    await ablaeufeEinrichten(165, 7);
    archivieren();
    schlucken = true;
    await expect(ablaeufeWiederAn(165)).rejects.toBeInstanceOf(NichtUebernommen);
  });

  it('D5: aus dem Archiv zurück, Löschdatum erreicht, noch Anmeldungen → erst Rückfrage mit Anzahl, nichts geschrieben', async () => {
    vorbei();
    await ablaeufeEinrichten(165, 7, undefined, undefined, {
      heute: HEUTE,
      zeitzone: ZONE,
      loeschenBestaetigt: true,
    });
    archivieren();
    ei.anmeldungenIn.mockResolvedValue(12);
    routinenPatches = [];
    const f = await ablaeufeEinrichten(165, 7, undefined, undefined, {
      heute: HEUTE,
      zeitzone: ZONE,
    }).catch((x: unknown) => x);
    expect(f).toBeInstanceOf(LoeschdatumVorbei);
    expect((f as LoeschdatumVorbei).anzahl).toBe(12);
    expect((f as Error).message).toMatch(/alle 12 Anmeldungen/);
    expect(routinenPatches).toEqual([]);
    expect(unsere().every((r) => !r.isEnabled)).toBe(true);
    // Mit Bestätigung gehen sie wieder an.
    await ablaeufeEinrichten(165, 7, undefined, undefined, {
      heute: HEUTE,
      zeitzone: ZONE,
      loeschenBestaetigt: true,
    });
    expect(unsere().every((r) => r.isEnabled)).toBe(true);
  });

  it('D5: ohne Anmeldungen keine Rückfrage – es gibt nichts zu entfernen', async () => {
    vorbei();
    await ablaeufeEinrichten(165, 7, undefined, undefined, {
      heute: HEUTE,
      zeitzone: ZONE,
      loeschenBestaetigt: true,
    });
    archivieren();
    await ablaeufeEinrichten(165, 7, undefined, undefined, { heute: HEUTE, zeitzone: ZONE });
    expect(unsere().every((r) => r.isEnabled)).toBe(true);
  });
});

describe('Ältere Veranstaltungen (A9-5)', () => {
  const ZONE = 'Europe/Berlin';
  const optionen = { heute: HEUTE, zeitzone: ZONE };
  /** Termin am So, 15.11.2026 → Löschen 15.02.2027; `tage` vor dem Beginn. */
  const mitTermin = (tage?: number[]) =>
    ei.systemfelderNachziehen.mockResolvedValue({
      ...neueEinstellungen('kinder'),
      termin: { beginn: '2026-11-15T10:00', ende: '2026-11-15T18:00', ort: '', terminId: 1 },
      loeschfristMonate: 3,
      ...(tage ? { erinnerungTage: tage } : {}),
    });
  const routine = (status: string) => [...routinen.values()].find((x) => x.status === status)!;
  const wo = (person: string) => {
    const l = laeufe.find((x) => x.person === person)!;
    const r = routinen.get(l.routine)!;
    const s = r.steps.find((x) => x.id === l.schritt);
    return `${l.status} ${s ? String(s.actionData.untilDate) : '–'}`;
  };
  afterEach(() => expect(offenBeimLoeschen).toEqual([]));

  it('vorher Angemeldete (Platz und Warteliste) kommen ohne Mail ins Warten aufs Löschen; die Mails sind danach an', async () => {
    vorherAngemeldet = [
      { person: 'Ada', status: 'active' },
      { person: 'Ben', status: 'waiting' },
    ];
    mitTermin();
    await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
    expect(wo('Ada')).toBe('waiting 2027-02-15');
    expect(wo('Ben')).toBe('waiting 2027-02-15');
    expect(mailsAnLaeufe).toEqual([]);
    expect(routine('active').steps[0].isEnabled).toBe(true);
    expect(routine('waiting').steps[0].isEnabled).toBe(true);
  });

  it('mit Erinnerungen: die fällige wird ohne Mail übersprungen, sie warten an der nächsten (gemessen 05.11.2026)', async () => {
    vorherAngemeldet = [{ person: 'Ada', status: 'active' }];
    mitTermin([14, 30]); // 30 Tage → 16.10. (vorbei), 14 Tage → 01.11.
    await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
    expect(wo('Ada')).toBe('waiting 2026-11-01');
    expect(mailsAnLaeufe).toEqual([]);
  });

  it('im Entwurf kein Neustart – erst freigegeben (sonst liefen die Läufe beim Freigeben mit der Bestätigung los)', async () => {
    vorherAngemeldet = [
      { person: 'Ada', status: 'active' },
      { person: 'Ben', status: 'waiting' },
    ];
    mitTermin();
    gruppenStatus = 2;
    await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
    expect(routinenPatches.some((b) => 'restart' in b)).toBe(false);
    expect(wo('Ada')).toBe('not-started –');
    // Nach dem Freigeben richtet das Fenster noch einmal ein – jetzt ohne Mail ins Warten.
    gruppenStatus = 1;
    await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
    expect(wo('Ada')).toBe('waiting 2027-02-15');
    expect(wo('Ben')).toBe('waiting 2027-02-15');
    expect(mailsAnLaeufe).toEqual([]);
  });

  it('ohne Termin bleibt es beim Lesen – ohne Löschen und Erinnerung gibt es nichts nachzuholen', async () => {
    vorherAngemeldet = [{ person: 'Ada', status: 'active' }];
    await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
    expect(wo('Ada')).toBe('not-started –');
    expect(mailsAnLaeufe).toEqual([]);
  });

  it('ablaeufeFehlen: ohne Routinen ja, eingerichtet nein, abgeschaltet (Archiv) wieder ja – wie die Karte „Mails“', async () => {
    expect(await ablaeufeFehlen(165, false)).toBe(true);
    await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
    expect(await ablaeufeFehlen(165, false)).toBe(false);
    const lesen = await ablaeufeLesen(165);
    expect(lesen.platz && lesen.warte).toBe(true);
    routine('waiting').isEnabled = false;
    expect(await ablaeufeFehlen(165, false)).toBe(true);
    expect((await ablaeufeLesen(165)).warte).toBe(false);
  });

  it('ablaeufeNachholen: Absender ist, wer einrichtet und zur Leitung gehört – sonst die erste Leitung', async () => {
    ei.leitungsKandidaten.mockResolvedValue([
      { personId: 3, name: 'Anna', leitung: false },
      { personId: 7, name: 'Bea', leitung: true },
      { personId: 9, name: 'Carl', leitung: true },
    ]);
    ei.meineId.mockResolvedValue(9);
    await ablaeufeNachholen(165);
    expect(routine('active').steps[0].actionData.senderId).toBe(9);
    ei.meineId.mockResolvedValue(3);
    routinen.clear();
    await ablaeufeNachholen(165);
    expect(routine('active').steps[0].actionData.senderId).toBe(7);
  });

  it('ablaeufeNachholen: ohne Leitung ein verständlicher Fehler, nichts geschrieben', async () => {
    ei.leitungsKandidaten.mockResolvedValue([{ personId: 3, name: 'Anna', leitung: false }]);
    ei.meineId.mockResolvedValue(3);
    await expect(ablaeufeNachholen(165)).rejects.toMatchObject({
      status: 422,
      message: expect.stringMatching(/keine Leitung/) as unknown,
    });
    expect(routinen.size).toBe(0);
  });

  it('ablaeufeNachholen: Löschdatum vorbei und noch Anmeldungen → erst die Rückfrage; mit Bestätigung eingerichtet', async () => {
    ei.leitungsKandidaten.mockResolvedValue([{ personId: 7, name: 'Bea', leitung: true }]);
    ei.meineId.mockResolvedValue(7);
    ei.systemfelderNachziehen.mockResolvedValue({
      ...neueEinstellungen('kinder'),
      termin: { beginn: '2026-07-01T10:00', ende: '2026-07-01T18:00', ort: '', terminId: 1 },
      loeschfristMonate: 3,
    });
    ei.anmeldungenIn.mockResolvedValue(2);
    const f = await ablaeufeNachholen(165).catch((x: unknown) => x);
    expect(f).toBeInstanceOf(LoeschdatumVorbei);
    expect((f as LoeschdatumVorbei).anzahl).toBe(2);
    expect(routinen.size).toBe(0);
  });
});

describe('Zweite Mail (F7b)', () => {
  const ZONE = 'Europe/Berlin';
  const optionen = { heute: HEUTE, zeitzone: ZONE };
  /** Termin am So, 15.11.2026 (Löschen 15.02.2027); `tage`: Erinnerungen davor. */
  const mitTermin = (tage?: number[], x: Partial<OeffentlicheEinstellungen> = {}) => {
    const e = {
      ...neueEinstellungen('kinder'),
      termin: { beginn: '2026-11-15T10:00', ende: '2026-11-15T18:00', ort: '', terminId: 1 },
      loeschfristMonate: 3,
      ...(tage ? { erinnerungTage: tage } : {}),
      ...x,
    };
    ei.systemfelderNachziehen.mockResolvedValue(e);
    return e;
  };
  const zweite = (wann: ZweiteWann, text = 'Hallo [Vorname], bis bald!'): ZweiteMail => ({
    wann,
    betreff: 'Infos zum Wochenende',
    text,
  });
  const einrichten = (z?: ZweiteMail | null) =>
    ablaeufeEinrichten(165, 7, z === undefined ? undefined : { zweite: z }, undefined, optionen);
  const routine = (status: string) => [...routinen.values()].find((x) => x.status === status)!;
  const schritte = (status = 'active') =>
    routine(status).steps.map((s) =>
      s.actionKey !== 'special:wait'
        ? s.actionKey === 'send-member-email'
          ? `mail ${String(s.actionData.subject)}`
          : s.actionKey
        : s.actionData.duration
          ? `warten ${(s.actionData.duration as { numDays: number }).numDays} Tage`
          : `warten ${String(s.actionData.untilDate)}`,
    );
  /** Nummer des n-ten Warte-Schritts in „Platz“. */
  const warten = (n: number) =>
    routine('active').steps.filter((s) => s.actionKey === 'special:wait')[n].id;
  /** Eine neue Anmeldung: ChurchTools startet ihren Lauf in „Platz“ (gemessen A9). */
  const anmelden = (person: string) => {
    const r = routine('active');
    const l: Lauf = { routine: r.id, person, status: 'waiting', schritt: null };
    laeufe.push(l);
    laufWeiter(r, l, 0);
  };
  const BEST = 'mail Kinderfreizeit: Anmeldung bestätigt';
  const ZWEITE = 'mail Infos zum Wochenende';
  afterEach(() => expect(offenBeimLoeschen).toEqual([]));

  it('sofort: direkt nach der Bestätigung; eine neue Anmeldung bekommt beide; Lesen liefert sie', async () => {
    mitTermin();
    const z = zweite({ art: 'sofort' });
    await einrichten(z);
    expect(schritte()).toEqual([BEST, ZWEITE, 'warten 2027-02-15', 'remove-member']);
    // Die Warteliste bekommt sie nicht – dort steht nur ihr Text.
    expect(schritte('waiting')).toEqual([
      'mail Kinderfreizeit: Warteliste',
      'warten 2027-02-15',
      'remove-member',
    ]);
    expect(JSON.parse(routine('active').description!)).toMatchObject({
      zweiteWann: { art: 'sofort' },
    });
    expect(JSON.parse(routine('waiting').description!)).toMatchObject({
      zweite: { betreff: 'Infos zum Wochenende', text: 'Hallo [Vorname], bis bald!' },
    });
    expect(String(routine('active').steps[1].actionData.body)).toContain(
      'Hallo {{person.firstName}}, bis bald!',
    );
    anmelden('Mia');
    expect(mailBetreffe).toEqual([
      'Mia: Kinderfreizeit: Anmeldung bestätigt',
      'Mia: Infos zum Wochenende',
    ]);
    expect((await ablaeufeLesen(165)).zweite).toEqual(z);
  });

  it('X Tage: Warten mit Dauer, dann die Mail – die neue Anmeldung wartet dort', async () => {
    mitTermin();
    await einrichten(zweite({ art: 'tage', tage: 3 }));
    expect(schritte()).toEqual([
      BEST,
      'warten 3 Tage',
      ZWEITE,
      'warten 2027-02-15',
      'remove-member',
    ]);
    anmelden('Mia');
    expect(mailBetreffe).toEqual(['Mia: Kinderfreizeit: Anmeldung bestätigt']);
    expect(laeufe.map((l) => l.schritt)).toEqual([warten(0)]);
  });

  it('Datum: nach Datum zwischen den Erinnerungen; Lesen trennt Erinnerungen und zweite Mail', async () => {
    mitTermin([14, 3]); // Erinnerungen am 01.11. und 12.11.
    await einrichten(zweite({ art: 'datum', datum: '2026-11-05' }));
    expect(schritte()).toEqual([
      BEST,
      'warten 2026-11-01',
      'mail Bald ist es so weit: Kinderfreizeit',
      'warten 2026-11-05',
      ZWEITE,
      'warten 2026-11-12',
      'mail Bald ist es so weit: Kinderfreizeit',
      'warten 2027-02-15',
      'remove-member',
    ]);
    const stand = await ablaeufeLesen(165);
    expect(stand.erinnerungen.map((x) => x.datum)).toEqual(['2026-11-01', '2026-11-12']);
    expect(stand.zweite?.wann).toEqual({ art: 'datum', datum: '2026-11-05' });
    expect(stand.loeschDatum).toBe('2027-02-15');
  });

  it('Text ändern: Schritte behalten ihre Nummern, wer an der zweiten Mail wartet, bleibt dort', async () => {
    mitTermin();
    await einrichten(zweite({ art: 'tage', tage: 3 }));
    anmelden('Mia');
    const vorher = warten(0);
    await einrichten(zweite({ art: 'tage', tage: 5 }, 'Neuer Text'));
    expect(warten(0)).toBe(vorher);
    expect(schritte()[1]).toBe('warten 5 Tage');
    expect(laeufe.map((l) => [l.status, l.schritt])).toEqual([['waiting', vorher]]);
  });

  it('Zeitpunkt wechseln, während jemand an der zweiten Mail wartet (X Tage → sofort): läuft ohne sie weiter, kein 422', async () => {
    mitTermin();
    await einrichten(zweite({ art: 'tage', tage: 3 }));
    anmelden('Mia');
    mailBetreffe = [];
    await einrichten(zweite({ art: 'sofort' }));
    expect(schritte()).toEqual([BEST, ZWEITE, 'warten 2027-02-15', 'remove-member']);
    expect(mailBetreffe).toEqual([]);
    expect(entfernt).toEqual([]);
    expect(laeufe.map((l) => [l.status, l.schritt])).toEqual([['waiting', warten(0)]]);
  });

  it('Datum über eine Erinnerung hinweg verschoben: neue Schritte, Wartende laufen ohne zweite Mail weiter', async () => {
    mitTermin([14]); // Erinnerung am 01.11.
    await einrichten(zweite({ art: 'datum', datum: '2026-10-30' }));
    anmelden('Mia'); // wartet am 30.10. (vor der Erinnerung)
    const alt = laeufe[0].schritt;
    mailBetreffe = [];
    await einrichten(zweite({ art: 'datum', datum: '2026-11-05' }));
    expect(schritte()).toEqual([
      BEST,
      'warten 2026-11-01',
      'mail Bald ist es so weit: Kinderfreizeit',
      'warten 2026-11-05',
      ZWEITE,
      'warten 2027-02-15',
      'remove-member',
    ]);
    expect(routine('active').steps.some((s) => s.id === alt)).toBe(false);
    expect(mailBetreffe).toEqual([]);
    // Neu gestartet? Nein – durchgelassen: Sie steht an der nächsten Stelle, der Erinnerung.
    expect(laeufe.map((l) => l.schritt)).toEqual([warten(0)]);
  });

  it('aus, während jemand an ihr wartet: läuft ohne Mail bis zum Löschen; Lesen: keine', async () => {
    mitTermin();
    await einrichten(zweite({ art: 'datum', datum: '2026-11-05' }));
    anmelden('Mia');
    mailBetreffe = [];
    await einrichten(null);
    expect(schritte()).toEqual([BEST, 'warten 2027-02-15', 'remove-member']);
    expect(mailBetreffe).toEqual([]);
    expect(laeufe.map((l) => l.schritt)).toEqual([warten(0)]);
    const stand = await ablaeufeLesen(165);
    expect(stand.zweite).toBeNull();
    expect(JSON.parse(routine('waiting').description ?? '{}')).not.toHaveProperty('zweite');
  });

  it('ohne Termin: die zweite Mail gibt es trotzdem (kein Löschen, keine Erinnerung)', async () => {
    ei.systemfelderNachziehen.mockResolvedValue(neueEinstellungen('kinder'));
    await einrichten(zweite({ art: 'datum', datum: '2026-11-05' }));
    expect(schritte()).toEqual([BEST, 'warten 2026-11-05', ZWEITE]);
  });

  it('schon Angemeldete (Nachstarten, sofort): laufen ohne Bestätigung und ohne zweite Mail bis zum Löschen', async () => {
    ei.systemfelderNachziehen.mockResolvedValue(neueEinstellungen('kinder'));
    await einrichten(zweite({ art: 'sofort' }));
    laeufe = [{ routine: routine('active').id, person: 'Alt', status: 'finished', schritt: null }];
    mailBetreffe = [];
    mitTermin();
    await einrichten();
    expect(mailBetreffe).toEqual([]);
    expect(laeufe.map((l) => [l.status, l.schritt])).toEqual([['waiting', warten(0)]]);
    // Danach ist sie wieder an – für neue Anmeldungen.
    expect(routine('active').steps[1].isEnabled).toBe(true);
  });

  it('Nachstarten: wer schon an einer Erinnerung wartet, wird wegen einer zweiten Mail mit Datum davor nicht neu gestartet', async () => {
    mitTermin([3]); // Erinnerung am 12.11.
    await einrichten(zweite({ art: 'datum', datum: '2026-11-05' }));
    // Angemeldet, bevor es die zweite Mail gab: wartet an der Erinnerung.
    const erinnerung = warten(1);
    laeufe = [
      { routine: routine('active').id, person: 'Alt', status: 'waiting', schritt: erinnerung },
    ];
    mailBetreffe = [];
    await einrichten(zweite({ art: 'datum', datum: '2026-11-05' }, 'Neuer Text'));
    expect(laeufe.map((l) => [l.status, l.schritt])).toEqual([['waiting', erinnerung]]);
    expect(mailBetreffe).toEqual([]);
  });

  it('Abgleich: passt alles → nichts geschrieben; Kontakt geändert → die zweite Mail wird mitgeschrieben', async () => {
    const e = mitTermin();
    await einrichten(zweite({ art: 'tage', tage: 3 }));
    aufrufe = [];
    await ablaeufeAbgleichen(165, HEUTE, ZONE);
    expect(aufrufe).toEqual([]);
    mitTermin(undefined, { ...e, kontakt: 'neu@x.de' });
    await ablaeufeAbgleichen(165, HEUTE, ZONE);
    expect(String(routine('active').steps[2].actionData.body)).toContain('neu@x.de');
  });

  it('Abgleich: weicht nur die zweite Mail in ChurchTools ab, wird sie neu geschrieben', async () => {
    mitTermin();
    await einrichten(zweite({ art: 'sofort' }));
    routine('active').steps[1].actionData = {
      ...routine('active').steps[1].actionData,
      body: '<p>von Hand geändert</p>',
    };
    await ablaeufeAbgleichen(165, HEUTE, ZONE);
    expect(String(routine('active').steps[1].actionData.body)).toContain('bis bald!');
  });

  it('Nachlesen: übernimmt ChurchTools die neue Dauer nicht → Fehler statt „gespeichert“', async () => {
    mitTermin();
    await einrichten(zweite({ art: 'tage', tage: 3 }));
    datumSchlucken = true;
    await expect(einrichten(zweite({ art: 'tage', tage: 5 }))).rejects.toBeInstanceOf(
      NichtUebernommen,
    );
  });

  it('Datum am Löschdatum oder danach, ohne Text, zu lang → 422, bevor etwas geschrieben ist', async () => {
    mitTermin();
    await expect(einrichten(zweite({ art: 'datum', datum: '2027-02-15' }))).rejects.toMatchObject({
      status: 422,
    });
    await expect(einrichten(zweite({ art: 'sofort' }, '  '))).rejects.toMatchObject({
      status: 422,
    });
    await expect(einrichten(zweite({ art: 'sofort' }, 'x'.repeat(1000)))).rejects.toMatchObject({
      status: 422,
    });
    expect(routinen.size).toBe(0);
  });

  it('Kopie: die zweite Mail der Vorlage kommt mit – mit Datum nicht (es gehört zur alten Veranstaltung)', async () => {
    const vorlage = (z: ZweiteMail) => {
      routinen.set(5, {
        id: 5,
        name: 'Anmeldungen: Platz',
        isEnabled: true,
        steps: [],
        rolle: 32,
        status: 'active',
        gruppe: 90,
        description: JSON.stringify({
          v: 1,
          betreff: '',
          absatz: '',
          gruss: '',
          zweiteWann: z.wann,
        }),
      });
      routinen.set(6, {
        id: 6,
        name: 'Anmeldungen: Warteliste',
        isEnabled: true,
        steps: [],
        rolle: 32,
        status: 'waiting',
        gruppe: 90,
        description: JSON.stringify({
          v: 1,
          betreff: '',
          absatz: '',
          gruss: '',
          zweite: { betreff: z.betreff, text: z.text },
        }),
      });
    };
    vorlage(zweite({ art: 'tage', tage: 3 }));
    mitTermin(undefined, { kopieVon: 90 });
    await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
    const neu = (s: string) =>
      [...routinen.values()].find((r) => r.gruppe === 165 && r.status === s)!;
    expect(neu('active').steps.map((s) => s.actionKey)).toContain('special:wait');
    expect((await ablaeufeLesen(165)).zweite).toEqual(zweite({ art: 'tage', tage: 3 }));

    for (const r of [...routinen.values()].filter((x) => x.gruppe === 165)) routinen.delete(r.id);
    vorlage(zweite({ art: 'datum', datum: '2025-05-01' }));
    await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
    expect((await ablaeufeLesen(165)).zweite).toBeNull();
  });
});

describe('E-Mail-Vorlage der Gemeinde (G3)', () => {
  const optionen = { heute: HEUTE, zeitzone: 'Europe/Berlin' };
  const MIT = '<div>Logo {{body}}</div>';
  /** Mit Termin (Löschen 15.02.2027), einer Erinnerung und der Wahl aus dem Fenster. */
  const einst = (x: Partial<OeffentlicheEinstellungen> = {}) => {
    const e = {
      ...neueEinstellungen('kinder'),
      termin: { beginn: '2026-11-15T10:00', ende: '2026-11-15T18:00', ort: '', terminId: 1 },
      loeschfristMonate: 3,
      erinnerungTage: [3],
      ...x,
    };
    ei.systemfelderNachziehen.mockResolvedValue(e);
    return e;
  };
  const zweite: ZweiteMail = { wann: { art: 'tage', tage: 3 }, betreff: 'Infos', text: 'Hallo' };
  const einrichten = (z?: ZweiteMail | null) =>
    ablaeufeEinrichten(165, 7, z === undefined ? undefined : { zweite: z }, undefined, optionen);
  const abgleichen = () => ablaeufeAbgleichen(165, HEUTE, 'Europe/Berlin');
  const routine = (status: string) => [...routinen.values()].find((x) => x.status === status)!;
  const mails = () =>
    [...routinen.values()].flatMap((r) =>
      r.steps.filter((s) => s.actionKey === 'send-member-email'),
    );
  const haengt = () => mails().map((s) => s.actionData.templateId);
  /** Nur die Schreibaufrufe – das Lesen der Vorlage zählt nicht. */
  const geschrieben = () => aufrufe.filter((a) => !a.startsWith('GET'));
  /** Jeder Mail-Schritt in jedem Schreiben an eine Routine. */
  const inJedemPatch = () =>
    routinenPatches.flatMap((p) =>
      ((p.steps as Schritt[] | undefined) ?? [])
        .filter((s) => s.actionKey === 'send-member-email')
        .map((s) => s.actionData.templateId),
    );

  it('hängt an allen vier Mails; ohne Wahl wird nichts gefragt und nichts mitgeschickt', async () => {
    einst();
    await einrichten(zweite);
    expect(haengt()).toEqual([null, null, null, null]);
    expect(aufrufe.some((a) => a.includes('htmltemplates'))).toBe(false);
    expect(inJedemPatch().every((x) => x === undefined)).toBe(true);
    vorlagen.set(29, MIT);
    einst({ mailVorlage: 29 });
    expect(await einrichten()).toBeNull();
    expect(haengt()).toEqual([29, 29, 29, 29]);
    expect((await ablaeufeLesen(165)).vorlage).toBe(29);
  });

  it('auch beim Durchlassen und Nachstarten geht sie in jedem Schreiben mit', async () => {
    vorlagen.set(29, MIT);
    einst({ mailVorlage: 29 });
    await einrichten(zweite);
    const r = routine('active');
    laeufe = [{ routine: r.id, person: 'Lena', status: 'finished', schritt: null }];
    routinenPatches = [];
    // Die zweite Mail fällt weg (Durchlass), Lena wird nachgestartet (Mails aus und wieder an).
    await einrichten(null);
    expect(routinenPatches.length).toBeGreaterThan(4);
    expect(new Set(inJedemPatch())).toEqual(new Set([29]));
  });

  it('ChurchTools übernimmt sie nicht → Fehler statt „gespeichert“', async () => {
    vorlagen.set(29, MIT);
    einst({ mailVorlage: 29 });
    vorlageSchlucken = true;
    await expect(einrichten()).rejects.toBeInstanceOf(NichtUebernommen);
  });

  it('Abgleich: passt sie, wird nichts geschrieben; fehlt sie an einer Mail, kommt sie wieder dran', async () => {
    vorlagen.set(29, MIT);
    einst({ mailVorlage: 29 });
    await einrichten(zweite);
    aufrufe = [];
    expect((await abgleichen()).vorlagenHinweis).toBeUndefined();
    expect(geschrieben()).toEqual([]);
    mails()[2].actionData.templateId = null;
    await abgleichen();
    expect(haengt()).toEqual([29, 29, 29, 29]);
  });

  it('ausdrücklich „ohne“: eine von Hand angehängte kommt weg', async () => {
    vorlagen.set(29, MIT);
    einst({ mailVorlage: null });
    await einrichten();
    mails()[0].actionData.templateId = 29;
    await abgleichen();
    expect(new Set(haengt())).toEqual(new Set([null]));
  });

  it('nichts gewählt, in ChurchTools von Hand angehängt: übernommen, für alle Mails', async () => {
    vorlagen.set(29, MIT);
    einst();
    await einrichten();
    mails()[0].actionData.templateId = 29;
    await abgleichen();
    expect(new Set(haengt())).toEqual(new Set([29]));
  });

  it('gelöscht: Die Mails gehen ohne sie raus, mit Hinweis – und nicht bei jedem Öffnen neu', async () => {
    vorlagen.set(29, MIT);
    einst({ mailVorlage: 29 });
    await einrichten(zweite);
    vorlagen.delete(29);
    // Auch der Durchlass darf die gelöschte nicht mehr nennen (ChurchTools: 404).
    expect(await einrichten(null)).toBe('weg');
    expect(new Set(haengt())).toEqual(new Set([null]));
    expect(mails().every((s) => s.isEnabled)).toBe(true);
    aufrufe = [];
    expect((await abgleichen()).vorlagenHinweis).toBe('weg');
    expect(geschrieben()).toEqual([]);
  });

  it('nachträglich ohne Stelle für den Text: weg damit – sonst fehlte der ganze Text', async () => {
    vorlagen.set(29, MIT);
    einst({ mailVorlage: 29 });
    await einrichten();
    vorlagen.set(29, '<div>Nur Logo</div>');
    expect((await abgleichen()).vorlagenHinweis).toBe('ohneText');
    expect(new Set(haengt())).toEqual(new Set([null]));
  });

  it('nicht zu sehen (403): Was hängt, bleibt – auch wenn aus anderem Grund neu geschrieben wird', async () => {
    vorlagen.set(29, MIT);
    einst({ mailVorlage: 29 });
    await einrichten();
    vorlagen.set(29, 403);
    einst({ mailVorlage: 29, kontakt: 'neu@x.de' });
    expect((await abgleichen()).vorlagenHinweis).toBeUndefined();
    expect(String(mails()[0].actionData.body)).toContain('neu@x.de');
    expect(new Set(haengt())).toEqual(new Set([29]));
  });

  it('nicht zu sehen und noch nicht dran: Hinweis, kein Schreiben bei jedem Öffnen; mit dem Recht kommt sie dran', async () => {
    vorlagen.set(29, 403);
    einst({ mailVorlage: 29 });
    expect(await einrichten()).toBe('unsichtbar');
    expect(new Set(haengt())).toEqual(new Set([null]));
    aufrufe = [];
    expect((await abgleichen()).vorlagenHinweis).toBe('unsichtbar');
    expect(geschrieben()).toEqual([]);
    vorlagen.set(29, MIT);
    expect((await abgleichen()).vorlagenHinweis).toBeUndefined();
    expect(new Set(haengt())).toEqual(new Set([29]));
  });

  it('nicht zu sehen und nur an einer Mail: Hinweis, aber kein Schreiben – das könnte ChurchTools ablehnen', async () => {
    vorlagen.set(29, 403);
    einst();
    await einrichten();
    mails()[0].actionData.templateId = 29;
    aufrufe = [];
    expect((await abgleichen()).vorlagenHinweis).toBe('unsichtbar');
    expect(geschrieben()).toEqual([]);
    expect(mails()[0].actionData.templateId).toBe(29);
  });

  it('lehnt ChurchTools das Schreiben mit Vorlage ab, fällt keine Mail aus: alles bleibt an und unverändert', async () => {
    vorlagen.set(29, MIT);
    einst({ mailVorlage: 29 });
    await einrichten(zweite);
    laeufe = [{ routine: routine('active').id, person: 'Lena', status: 'finished', schritt: null }];
    const vorher = structuredClone([...routinen.values()]);
    vorlagen.set(29, 403);
    vorlageVerboten = true;
    // Nur nachstarten (nichts anderes geändert), Text geändert, zweite Mail weg (Durchlass) – jeder Weg wirft.
    await expect(einrichten()).rejects.toMatchObject({ status: 403 });
    einst({ mailVorlage: 29, kontakt: 'neu@x.de' });
    await expect(abgleichen()).rejects.toMatchObject({ status: 403 });
    await expect(einrichten(null)).rejects.toMatchObject({ status: 403 });
    expect([...routinen.values()]).toEqual(vorher);
    expect(mails().every((s) => s.isEnabled && s.actionData.templateId === 29)).toBe(true);
  });

  it('eigene Vorlage („Als Vorlage speichern“): Die Wahl kommt in der neuen Veranstaltung bei den Mails an', async () => {
    vorlagen.set(29, MIT);
    const alt = einst({ mailVorlage: 29 });
    const abzug = alsVorlage(alt);
    ei.systemfelderNachziehen.mockResolvedValue({ ...abzug, termin: alt.termin });
    await einrichten();
    expect(new Set(haengt())).toEqual(new Set([29]));
  });

  it('ein Aussetzer beim Lesen der Vorlage ändert nichts', async () => {
    vorlagen.set(29, MIT);
    einst({ mailVorlage: 29 });
    await einrichten();
    vorlagen.set(29, 502);
    einst({ mailVorlage: 29, kontakt: 'neu@x.de' });
    aufrufe = [];
    await expect(abgleichen()).rejects.toMatchObject({ status: 502 });
    expect(geschrieben()).toEqual([]);
    expect(new Set(haengt())).toEqual(new Set([29]));
  });

  it('Kopie: übernimmt eine, die an der früheren Veranstaltung von Hand hing – später nicht noch einmal', async () => {
    vorlagen.set(29, MIT);
    einst();
    await einrichten();
    for (const r of routinen.values()) {
      r.gruppe = 99;
      for (const s of r.steps)
        if (s.actionKey === 'send-member-email') s.actionData.templateId = 29;
    }
    einst({ kopieVon: 99 });
    await einrichten();
    const eigene = () =>
      [...routinen.values()]
        .filter((r) => r.gruppe === 165)
        .flatMap((r) => r.steps.filter((s) => s.actionKey === 'send-member-email'));
    expect(new Set(eigene().map((s) => s.actionData.templateId))).toEqual(new Set([29]));
    for (const s of eigene()) s.actionData.templateId = null;
    await einrichten();
    expect(new Set(eigene().map((s) => s.actionData.templateId))).toEqual(new Set([null]));
  });
});

describe('Leitung bestätigt jede Anmeldung (H3)', () => {
  const optionen = { heute: HEUTE, zeitzone: 'Europe/Berlin' };
  const mitAnfrage = { ...optionen, anfrage: true };
  const einst = (x: Partial<OeffentlicheEinstellungen> = {}) =>
    ei.systemfelderNachziehen.mockResolvedValue({
      ...neueEinstellungen('kinder'),
      termin: { beginn: '2026-11-15T10:00', ende: '2026-11-15T18:00', ort: '', terminId: 1 },
      loeschfristMonate: 3,
      ...x,
    });
  const routine = (status: string) => [...routinen.values()].find((x) => x.status === status);
  const schritte = (status: string) =>
    routine(status)?.steps.map((s) => [s.actionKey, s.actionData.untilDate].filter(Boolean));
  const WARTEN_UND_WEG = [['send-member-email'], ['special:wait', '2027-02-15'], ['remove-member']];
  afterEach(() => expect(offenBeimLoeschen).toEqual([]));

  it('legt nichts davon an, solange es niemand verlangt – auch nicht beim Öffnen', async () => {
    einst();
    await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
    einst({ kontakt: 'neu@x.de' });
    const stand = await ablaeufeAbgleichen(165, HEUTE, optionen.zeitzone);
    expect([...routinen.values()].map((r) => r.status)).toEqual(['waiting', 'active']);
    expect('anfrage' in stand).toBe(false);
    expect('anfrage' in stand.eigen).toBe(false);
  });

  it('Anfrage: Mail, warten bis zum Löschdatum, entfernen. Absage: gleich entfernen, ohne Mail', async () => {
    einst();
    await ablaeufeEinrichten(165, 7, undefined, undefined, mitAnfrage);
    expect(routine('requested')).toMatchObject({
      name: 'Anmeldungen: Anfrage',
      isEnabled: true,
      rolle: 32,
    });
    expect(schritte('requested')).toEqual(WARTEN_UND_WEG);
    expect(routine('requested')!.steps[0].actionData).toMatchObject({
      subject: 'Kinderfreizeit: Anfrage eingegangen',
      senderId: 7,
    });
    expect(routine('to_delete')).toMatchObject({ name: 'Anmeldungen: Absage', isEnabled: true });
    expect(schritte('to_delete')).toEqual([['remove-member']]);
    expect((await ablaeufeLesen(165)).anfrage).toBe(true);
  });

  it('der Schalter in ChurchTools ist an: Freigeben und „Jetzt einrichten“ legen beide an, der Abgleich nie', async () => {
    autoAccept = false;
    einst();
    await ablaeufeEinrichten(165, 7, undefined, undefined, { ...optionen, anfrage: false });
    einst({ kontakt: 'neu@x.de' });
    await ablaeufeAbgleichen(165, HEUTE, optionen.zeitzone);
    expect(routine('requested')).toBeUndefined();
    expect([await ablaeufeFehlen(165, true), await ablaeufeFehlen(165, false)]).toEqual([
      true,
      false,
    ]);
    await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
    expect([!!routine('requested'), !!routine('to_delete')]).toEqual([true, true]);
    expect(await ablaeufeFehlen(165, true)).toBe(false);
    routine('requested')!.isEnabled = false;
    expect(await ablaeufeFehlen(165, true)).toBe(true);
  });

  it('nachgeholt vor dem Einschalten: Der bisherige Absender bleibt', async () => {
    ei.leitungsKandidaten.mockResolvedValue([{ personId: 9, name: 'Carl', leitung: true }]);
    ei.meineId.mockResolvedValue(9);
    await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
    await ablaeufeNachholen(165, { anfrage: true });
    expect(
      ['active', 'waiting', 'requested'].map((x) => routine(x)?.steps[0].actionData.senderId),
    ).toEqual([7, 7, 7]);
  });

  it('ohne Termin nur die Mail – ein Löschdatum gibt es dann nicht', async () => {
    await ablaeufeEinrichten(165, 7, undefined, undefined, mitAnfrage);
    expect(schritte('requested')).toEqual([['send-member-email']]);
  });

  it('Platz und Warteliste bleiben dabei, wie sie sind', async () => {
    einst();
    await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
    const vorher = structuredClone([routine('active'), routine('waiting')]);
    await ablaeufeEinrichten(165, 7, undefined, undefined, mitAnfrage);
    expect([routine('active'), routine('waiting')]).toEqual(vorher);
  });

  it('wer schon angefragt hat, kommt ohne Mail ins Warten – sonst bliebe die Anfrage nach dem Löschdatum stehen', async () => {
    vorherAngemeldet = [{ person: 'Ada', status: 'requested' }];
    einst();
    await ablaeufeEinrichten(165, 7, undefined, undefined, mitAnfrage);
    expect(laeufe.map((l) => [l.person, l.status])).toEqual([['Ada', 'waiting']]);
    expect(mailsAnLaeufe).toEqual([]);
    expect(routine('requested')!.steps[0].isEnabled).toBe(true);
  });

  it('Löschdatum heute oder früher: erst fragen – ChurchTools entfernte sonst alle Anfragen sofort', async () => {
    einst();
    await ablaeufeEinrichten(165, 7, undefined, undefined, optionen);
    // Platz und Warteliste stehen schon auf dem erreichten Datum, nur „Anfrage“ käme neu dazu.
    for (const r of routinen.values()) r.steps[1].actionData.untilDate = '2026-10-15';
    einst({
      termin: { beginn: '2026-07-15T10:00', ende: '2026-07-15T18:00', ort: '', terminId: 1 },
    });
    ei.anmeldungenIn.mockResolvedValue(2);
    await expect(
      ablaeufeEinrichten(165, 7, undefined, undefined, mitAnfrage),
    ).rejects.toMatchObject({ datum: '2026-10-15', anzahl: 2 });
    expect(routine('requested')).toBeUndefined();
  });

  it('eigener Text: gespeichert, in der Mail, und bleibt beim nächsten Schreiben ohne Text', async () => {
    const anfrage = { betreff: 'Eure Anfrage', absatz: 'Wir rufen euch an.', gruss: '' };
    await ablaeufeEinrichten(165, 7, { anfrage }, undefined, mitAnfrage);
    expect((await ablaeufeLesen(165)).eigen.anfrage).toEqual(anfrage);
    aufrufe = [];
    await ablaeufeEinrichten(165, 9, undefined, undefined, optionen);
    // „Absage“ steht schon richtig da – sie wird nicht noch einmal geschrieben.
    expect(aufrufe).not.toContain(`PATCH /routines/${routine('to_delete')!.id}`);
    const mail = routine('requested')!.steps[0].actionData;
    expect([mail.subject, mail.senderId]).toEqual(['Eure Anfrage', 9]);
    expect(String(mail.body)).toContain('Wir rufen euch an.');
    expect((await ablaeufeLesen(165)).eigen.anfrage).toEqual(anfrage);
    aufrufe = [];
    const lang = { betreff: '', absatz: 'x'.repeat(1001), gruss: '' };
    await expect(ablaeufeEinrichten(165, 7, { anfrage: lang })).rejects.toMatchObject({
      status: 422,
    });
    expect(aufrufe).toEqual([]);
  });

  it('Kopie: auch der Text der Anfrage-Mail kommt mit', async () => {
    const anfrage = { betreff: '', absatz: 'Wir rufen euch an.', gruss: '' };
    await ablaeufeEinrichten(165, 7, { anfrage }, undefined, mitAnfrage);
    // Die Abläufe gehören ab jetzt zur früheren Veranstaltung 99.
    for (const r of routinen.values()) r.gruppe = 99;
    einst({ kopieVon: 99 });
    await ablaeufeEinrichten(165, 7, undefined, undefined, mitAnfrage);
    expect((await ablaeufeLesen(165)).eigen.anfrage).toEqual(anfrage);
  });

  describe('Beim Öffnen', () => {
    beforeEach(async () => {
      einst();
      await ablaeufeEinrichten(165, 7, undefined, undefined, mitAnfrage);
      aufrufe = [];
    });

    it('passt alles: nichts geschrieben', async () => {
      expect((await ablaeufeAbgleichen(165, HEUTE, optionen.zeitzone)).anfrage).toBe(true);
      expect(aufrufe).toEqual([]);
    });

    it('nur der Text der Anfrage weicht ab: neu geschrieben', async () => {
      routine('requested')!.steps[0].actionData.body = '<p>alt</p>';
      await ablaeufeAbgleichen(165, HEUTE, optionen.zeitzone);
      expect(String(routine('requested')!.steps[0].actionData.body)).toContain('ist angekommen');
    });

    it('nur ihr Löschdatum weicht ab: zieht nach', async () => {
      routine('requested')!.steps[1].actionData.untilDate = '2027-01-01';
      await ablaeufeAbgleichen(165, HEUTE, optionen.zeitzone);
      expect(schritte('requested')).toEqual(WARTEN_UND_WEG);
    });

    it('der Ablauf „Absage“ fehlt oder ist aus: kommt wieder', async () => {
      routinen.delete(routine('to_delete')!.id);
      await ablaeufeAbgleichen(165, HEUTE, optionen.zeitzone);
      expect(schritte('to_delete')).toEqual([['remove-member']]);
      routine('to_delete')!.isEnabled = false;
      await ablaeufeAbgleichen(165, HEUTE, optionen.zeitzone);
      expect(routine('to_delete')!.isEnabled).toBe(true);
      expect(routinen.size).toBe(4);
    });

    it('„Anfrage“ in ChurchTools ausgeschaltet: bleibt aus, auch wenn sonst neu geschrieben wird', async () => {
      routine('requested')!.isEnabled = false;
      einst({ kontakt: 'neu@x.de' });
      expect('anfrage' in (await ablaeufeAbgleichen(165, HEUTE, optionen.zeitzone))).toBe(false);
      expect(String(routine('active')!.steps[0].actionData.body)).toContain('neu@x.de');
      expect(routine('requested')!.isEnabled).toBe(false);
    });

    it('aus dem Archiv zurück: alle vier gehen wieder an', async () => {
      for (const r of routinen.values()) r.isEnabled = false;
      await ablaeufeWiederAn(165);
      expect([...routinen.values()].map((r) => r.isEnabled)).toEqual([true, true, true, true]);
    });
  });

  it('ein eigener Ablauf der Gemeinde für „zum Löschen vorgemerkt“ bleibt stehen, mit Meldung', async () => {
    routinen.set(5, {
      id: 5,
      name: 'Von Hand',
      isEnabled: true,
      steps: [],
      rolle: 32,
      status: 'to_delete',
    });
    await expect(
      ablaeufeEinrichten(165, 7, undefined, undefined, mitAnfrage),
    ).rejects.toMatchObject({ status: 409 });
    expect(aufrufe).not.toContain('PATCH /routines/5');
  });

  it('ChurchTools übernimmt den Ablauf „Absage“ nicht → Fehler statt „gespeichert“', async () => {
    await ablaeufeEinrichten(165, 7, undefined, undefined, mitAnfrage);
    routine('to_delete')!.steps = [];
    const echt = ct.ctAnfrage.getMockImplementation()!;
    ct.ctAnfrage.mockImplementation(async (pfad, init) =>
      pfad === `/routines/${routine('to_delete')!.id}` ? null : echt(pfad, init),
    );
    await expect(
      ablaeufeEinrichten(165, 7, undefined, undefined, mitAnfrage),
    ).rejects.toBeInstanceOf(NichtUebernommen);
  });

  it('die E-Mail-Vorlage hängt auch an dieser Mail', async () => {
    vorlagen.set(9029, '<p>{{body}}</p>');
    einst({ mailVorlage: 9029 });
    await ablaeufeEinrichten(165, 7, undefined, undefined, mitAnfrage);
    expect(routine('requested')!.steps[0].actionData.templateId).toBe(9029);
    routine('requested')!.steps[0].actionData.templateId = null;
    await ablaeufeAbgleichen(165, HEUTE, optionen.zeitzone);
    expect(routine('requested')!.steps[0].actionData.templateId).toBe(9029);
  });

  it('Vorschau mit einer Person, die angefragt hat', async () => {
    ct.ctAlleSeiten.mockResolvedValue([
      { personId: 41, groupTypeRoleId: 32, groupMemberStatus: 'active' },
      { personId: 42, groupTypeRoleId: 32, groupMemberStatus: 'requested' },
    ]);
    expect(await vorschauPerson(165, 'anfrage', 7)).toEqual({ personId: 42, echt: true });
  });
});
