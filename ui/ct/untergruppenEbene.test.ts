// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GruppenartFehler } from '@shared/ct/gruppenart';
import { hindernisAus } from '../einrichtung/meldung';
import { ebenenAnschluss } from './untergruppenEbene';
import { _bremseLoesen, _vergissCsrf, verbindungEinrichten } from './verbindung';

const STAMM = JSON.stringify({
  status: 'success',
  data: { churchauth: { group: { 7: { permission_deep_no: '0' } } } },
});
const echt = window.fetch;
let anfragen: { q: string; felder: Record<string, string> }[];
let antwort: () => Response;
beforeEach(() => {
  _vergissCsrf();
  _bremseLoesen();
  verbindungEinrichten({});
  vi.stubEnv('BASE_URL', '/ccm/anmeldungen/');
  vi.stubGlobal('location', new URL('https://ct.test/ccm/anmeldungen/'));
  window.settings = { base_url: 'https://ct.test/' };
  anfragen = [];
  antwort = () => new Response(STAMM);
  window.fetch = (ziel, init) => {
    const url = new URL(ziel as string);
    if (url.pathname.endsWith('/csrftoken')) return Promise.resolve(new Response('{"data":"t"}'));
    anfragen.push({
      q: url.searchParams.get('q') ?? url.pathname,
      felder: Object.fromEntries((init?.body as URLSearchParams | undefined) ?? []),
    });
    return Promise.resolve(antwort());
  };
});
afterEach(() => {
  window.fetch = echt;
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('Ebenen der Untergruppen über die alte Schnittstelle', () => {
  it('liest je Lauf nur einmal und setzt genau „eine Ebene“ an der Gruppe; danach frisch', async () => {
    const e = ebenenAnschluss();
    expect(await Promise.all([e.lesen(7), e.lesen(7)])).toEqual([0, 0]);
    antwort = () => new Response('{"status":"success","data":null}');
    await e.aufEins(7);
    antwort = () => new Response(STAMM);
    await e.lesen(7);
    expect(anfragen).toEqual([
      { q: 'churchauth/ajax', felder: { func: 'getMasterData' } },
      {
        q: 'churchauth/ajax',
        felder: {
          func: 'updateDeepNo',
          domain_type: 'groupMemberstatus',
          domain_id: '7',
          deep_no: '1',
        },
      },
      { q: 'churchauth/ajax', felder: { func: 'getMasterData' } },
    ]);
  });

  it.each([
    ['abgelehnt', () => new Response('{"status":"fail","message":"nein"}')],
    ['keine JSON-Antwort', () => new Response('<html>')],
    ['Zugriff verboten', () => new Response('{"message":"Forbidden"}', { status: 403 })],
    ['Weg gibt es nicht mehr', () => new Response('', { status: 404 })],
  ])('%s: „unlesbar“, und die Einrichtung wartet nicht darauf', async (_, a) => {
    antwort = a;
    const fehler: unknown = await ebenenAnschluss()
      .lesen(7)
      .catch((x: unknown) => x);
    expect(fehler).toBeInstanceOf(GruppenartFehler);
    expect(hindernisAus(fehler)).toBeNull();
  });

  it('die Bremse von ChurchTools geht durch – dann wartet der Lauf', async () => {
    antwort = () => new Response('', { status: 429, headers: { 'Retry-After': '30' } });
    const fehler: unknown = await ebenenAnschluss()
      .lesen(7)
      .catch((x: unknown) => x);
    expect(hindernisAus(fehler)).toMatchObject({ art: 'bremse' });
  });

  it('beim Setzen: eine Absage wirft, eine unverständliche Antwort überlässt es dem Nachlesen', async () => {
    const e = ebenenAnschluss();
    antwort = () => new Response('{"status":"success","data":"ok"}');
    await e.aufEins(7);
    antwort = () => new Response('{"status":"fail","message":"nein"}');
    await expect(e.aufEins(7)).rejects.toThrow('nein');
  });
});
