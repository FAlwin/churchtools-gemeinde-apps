import { describe, expect, it } from 'vitest';
import { einteilungDemo } from './demoEinteilung';

const tag = () => '2027-06-01T10:00';
const utc = (s: string) => s;
const demo = (fall: string) => einteilungDemo(fall, tag, utc)!;
const url = new URL('http://demo/api/x');
const felder = (d: ReturnType<typeof demo>) =>
  (
    d.antworten('/groups/7700/memberfields', 'GET', {}, url)!.daten as {
      data: { field: { name: string; options?: { id: string }[] } }[];
    }
  ).data.map((x) => x.field);

describe('Demo der Einteilung', () => {
  it('nur die eigenen Fälle; 22 Personen, sieben eingeteilt; Fremdes bleibt für demo.ts', () => {
    expect(einteilungDemo('leer', tag, utc)).toBeNull();
    const d = demo('einteilung');
    expect(d.mitglieder).toHaveLength(22);
    expect(d.mitglieder.filter((m) => m.fields[0].value !== null)).toHaveLength(7);
    expect(d.antworten('/whoami', 'GET', {}, url)).toBeNull();
    expect(d.antworten('/groups/46/members', 'GET', {}, url)).toBeNull();
  });

  it('viele: 60 Teilnehmer mit lauter verschiedenen Namen, 24 eingeteilt', () => {
    const d = demo('einteilung-viele');
    const namen = d.mitglieder.map((m) => Object.values(m.person.domainAttributes).join(' '));
    expect(namen).toHaveLength(62);
    expect(new Set(namen).size).toBe(62);
    expect(d.mitglieder.filter((m) => m.fields[0].value !== null)).toHaveLength(24);
  });

  it('neu: nur das Textfeld „Stamm“', () => {
    expect(felder(demo('einteilung-neu')).map((f) => f.name)).toEqual(['Stamm']);
  });

  it('Stoß: beim ersten Schreiben steht eine andere Gruppe da, danach nicht mehr', () => {
    const d = demo('einteilung-stoss');
    const a = felder(d)[0].options![0].id;
    const schreiben = () =>
      d.antworten(`/groups/7700/members/7010`, 'PATCH', { fields: { 9100: a } }, url);
    schreiben();
    expect(d.mitglieder[9].fields[0].value).not.toBe(a);
    schreiben();
    expect(d.mitglieder[9].fields[0].value).toBe(a);
  });
});
