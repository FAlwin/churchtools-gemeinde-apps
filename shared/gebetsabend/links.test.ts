import { describe, expect, it } from 'vitest';
import { BITRATE, QUALITAET, SENDER_NAME, senderLink, VDO_BASIS, zuhoererLink } from './links';
import { neuerZugang } from './zugang';

/** Geprüft wird gegen einen erzeugten Zugang, nicht gegen handgeschriebene Werte. */
const zugang = neuerZugang(true, '2026-11-05T19:30:00.000Z');
const parameter = (link: string) => new URL(link).searchParams;
/** Der Teil nach `#` – den schickt der Browser nicht an den Server von vdo.ninja. */
const fragment = (link: string) => new URLSearchParams(new URL(link).hash.slice(1));
/** Was der Server (und Cloudflare davor) beim Laden sieht: Adresse ohne Fragment. */
const anDenServer = (link: string) => link.split('#')[0];

describe('senderLink', () => {
  it('Mikro und Kamera ohne Auswahl, sofort senden (S0b), Name „Technik“', () => {
    const link = senderLink(zugang);
    expect(link.startsWith(VDO_BASIS)).toBe(true);
    const p = parameter(link);
    expect(p.get('push')).toBe(zugang.streamId);
    expect(fragment(link).get('password')).toBe(zugang.passwort);
    expect(p.get('audiodevice')).toBe('1');
    expect(p.get('videodevice')).toBe('1');
    // Fest Full HD (Alwin, 05.11.2026) statt der Geräte-Automatik.
    expect(p.get('quality')).toBe(String(QUALITAET));
    expect(QUALITAET).toBe(0);
    expect(p.has('autostart')).toBe(true);
    expect(fragment(link).get('label')).toBe(SENDER_NAME);
  });

  it('„Nur Ton“ schaltet die Kamera ab', () => {
    const p = parameter(senderLink({ ...zugang, mitBild: false }));
    expect(p.get('videodevice')).toBe('0');
    expect(p.has('quality')).toBe(false);
  });
});

describe('zuhoererLink', () => {
  it('ohne VDO.Ninja-Bedienung außer dem Wiedergabe-Knopf, Bild begrenzt, Name aus ChurchTools', () => {
    const link = zuhoererLink(zugang, 'Helene Wiebe');
    const p = parameter(link);
    expect(p.get('view')).toBe(zugang.streamId);
    expect(fragment(link).get('password')).toBe(zugang.passwort);
    // `cleanish`, nicht `cleanoutput`: Der Wiedergabe-Knopf muss bleiben, sonst sieht man am iPhone nur Schwarz.
    expect(p.has('cleanish')).toBe(true);
    expect(p.has('cleanoutput')).toBe(false);
    expect(p.get('bitrate')).toBe(String(BITRATE));
    // Apple-Leiste im Bild: echtes Vollbild am iPhone, auch in der PWA (Messung 05.11.2026).
    expect(p.has('videocontrols')).toBe(true);
    expect(p.has('novideo')).toBe(false);
    expect(fragment(link).get('label')).toBe('Helene Wiebe');
  });

  it('„Nur Ton“: kein Bild anfordern', () => {
    const p = parameter(zuhoererLink({ ...zugang, mitBild: false }, 'Helene Wiebe'));
    expect(p.has('novideo')).toBe(true);
    expect(p.has('bitrate')).toBe(false);
    expect(p.has('videocontrols')).toBe(false);
  });

  it('Sonderzeichen im Namen bleiben heil, leerer Name wird „Gast“', () => {
    expect(fragment(zuhoererLink(zugang, 'Jörg & Anna')).get('label')).toBe('Jörg & Anna');
    expect(fragment(zuhoererLink(zugang, '  ')).get('label')).toBe('Gast');
  });
});

describe('Datenschutz: Passwort und Name gehen nicht an den Server von vdo.ninja (14.12.2026)', () => {
  // Cloudflare vor vdo.ninja protokolliert die volle Adresse samt Query-Teil – das Fragment bekommt der Server nie.
  it.each([
    ['Sender mit Bild', senderLink(zugang)],
    ['Sender nur Ton', senderLink({ ...zugang, mitBild: false })],
    ['Zuhörer mit Bild', zuhoererLink(zugang, 'Helene Wiebe')],
    ['Zuhörer nur Ton', zuhoererLink({ ...zugang, mitBild: false }, 'Helene Wiebe')],
  ])('%s: weder Passwort noch Name im Teil vor dem #', (_fall, link) => {
    const server = anDenServer(link);
    expect(server).not.toContain(encodeURIComponent(zugang.passwort));
    expect(server).not.toContain(zugang.passwort);
    expect(new URL(server).searchParams.has('password')).toBe(false);
    expect(new URL(server).searchParams.has('label')).toBe(false);
    expect(server).not.toContain('Helene');
    expect(fragment(link).get('password')).toBe(zugang.passwort);
  });

  it('Sonderzeichen im Namen bleiben im Fragment und brechen es nicht auf', () => {
    const link = zuhoererLink(zugang, 'Jörg & Anna #2?');
    expect(anDenServer(link)).not.toContain('J%C3%B6rg');
    expect(fragment(link).get('label')).toBe('Jörg & Anna #2?');
    expect(fragment(link).get('password')).toBe(zugang.passwort);
  });
});
