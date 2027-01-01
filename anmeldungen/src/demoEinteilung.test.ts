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
  it('nur die eigenen Fälle; 27 Personen, sieben eingeteilt; Fremdes bleibt für demo.ts', () => {
    expect(einteilungDemo('leer', tag, utc)).toBeNull();
    const d = demo('einteilung');
    expect(d.mitglieder).toHaveLength(27);
    expect(d.mitglieder.filter((m) => m.fields[0].value !== null)).toHaveLength(7);
    expect(d.antworten('/whoami', 'GET', {}, url)).toBeNull();
    expect(d.antworten('/groups/46/members', 'GET', {}, url)).toBeNull();
  });

  it('viele: 60 Teilnehmer mit lauter verschiedenen Namen, 24 eingeteilt', () => {
    const d = demo('einteilung-viele');
    const namen = d.mitglieder.map((m) => Object.values(m.person.domainAttributes).join(' '));
    expect(namen).toHaveLength(67);
    expect(new Set(namen).size).toBe(67);
    expect(d.mitglieder.filter((m) => m.fields[0].value !== null)).toHaveLength(24);
  });

  it('mitarbeiter: fünf mit Antwort dazu, die Küche nur für sie, ein Kind steht falsch darin', () => {
    const d = demo('einteilung-mitarbeiter');
    expect(d.mitglieder).toHaveLength(27);
    const [gruppen, frage] = felder(d);
    const wert = JSON.parse(d.eintrag!.value).inhalt.einteilungen[0];
    const kueche = gruppen.options![3].id;
    expect(wert.gruppen[kueche].fuer).toBe('ma');
    const als = (m: (typeof d.mitglieder)[number]) => m.fields.find((f) => f.id === 9103)?.value;
    const darin = d.mitglieder.filter((m) => m.fields[0].value === kueche);
    expect(darin.map((m) => wert.personen.mitarbeiter.antworten.includes(als(m)))).toEqual([
      false,
      true,
    ]);
    expect(frage.options).toHaveLength(3);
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

  it.each(['einteilung', 'einteilung-viele'])('%s: die Anrede passt zum Vornamen', (fall) => {
    const d = demo(fall);
    const sexId = (vor: string) => {
      const ids = d.mitglieder
        .filter((m) => m.person.domainAttributes.firstName === vor)
        .map((m) => m.personId);
      const frage = new URL(`http://demo/api/persons?${ids.map((i) => `ids[]=${i}`).join('&')}`);
      const { data } = d.antworten('/persons', 'GET', {}, frage)!.daten as {
        data: { sexId: number }[];
      };
      return [...new Set(data.map((p) => p.sexId))];
    };
    for (const vor of ['Mia', 'Johanna-Sophie', 'Anna']) expect(sexId(vor)).toEqual([2]);
    for (const vor of ['Ben', 'Theo', 'Maximilian']) expect(sexId(vor)).toEqual([1]);
  });

  it('drei gehören zusammen (mit Maximilian), drei warten, zwei sind angefragt, eine hat abgesagt', () => {
    const d = demo('einteilung');
    const wert = JSON.parse(d.eintrag!.value) as {
      inhalt: { einteilungen: { zusammen: number[][] }[] };
    };
    expect(wert.inhalt.einteilungen[0].zusammen).toEqual([[7009, 7010, 7020]]);
    expect(d.mitglieder[8].person.domainAttributes.firstName).toBe('Maximilian');
    const status = (s: string) => d.mitglieder.filter((m) => m.groupMemberStatus === s).length;
    expect([status('waiting'), status('requested')]).toEqual([3, 2]);
    const verlauf = d.antworten('/groups/7700/members/history', 'GET', {}, url)!.daten as {
      data: { memberId: number }[];
    };
    expect(d.mitglieder.some((m) => m.personId === verlauf.data[0].memberId)).toBe(false);
  });

  it('Blockstoß: der erste Wert kommt nicht durch, ein anderer steht da', () => {
    const d = demo('einteilung-blockstoss');
    const meins = d.eintrag!.value;
    const schreiben = () =>
      d.antworten(
        '/custommodules/7/customdatacategories/55/customdatavalues/300',
        'PUT',
        { value: meins },
        url,
      );
    expect(schreiben()?.status).toBe(409);
    expect(d.eintrag!.value).not.toBe(meins);
    expect(schreiben()).toBeNull();
  });
});
