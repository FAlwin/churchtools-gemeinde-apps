import { describe, expect, it } from 'vitest';
import type { ArrangementLink } from '@shared/types/index';
import { arrangementLinksAus } from '@shared/ct/arrangementLinks';
import { aufnahmenAus } from './anhoeren';

describe('aufnahmenAus', () => {
  it('nennt den Dienst, sonst den Hostnamen – gegen den echten Erzeuger, in seiner Reihenfolge', () => {
    const links = arrangementLinksAus([
      { fileUrl: 'https://open.spotify.com/track/1' },
      { fileUrl: 'https://youtu.be/1', name: 'Mitschnitt' },
      { fileUrl: 'https://www.example.org/klavier.html', name: 'Klavier' },
    ]);
    expect(aufnahmenAus({ links }).map((a) => [a.name, a.ort])).toEqual([
      ['Spotify', 'Spotify'],
      ['Mitschnitt', 'YouTube'],
      ['Klavier', 'example.org'],
    ]);
  });

  it('ohne Links (ältere Daten, Offline-Vorrat): nichts', () => {
    expect(aufnahmenAus({})).toEqual([]);
    expect(aufnahmenAus({ links: [] })).toEqual([]);
  });

  it('eine unsichere Adresse fällt weg, auch wenn sie im Lied steht', () => {
    // eslint-disable-next-line no-script-url
    const boese = { dienst: 'link', name: 'x', url: 'javascript:alert(1)' } as ArrangementLink;
    expect(aufnahmenAus({ links: [boese] })).toEqual([]);
  });
});
