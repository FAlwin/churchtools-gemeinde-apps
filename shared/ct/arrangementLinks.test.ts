import { describe, expect, it } from 'vitest';
import { arrangementLinksAus } from './arrangementLinks';

const dienst = (fileUrl: string) => arrangementLinksAus([{ fileUrl }])[0]?.dienst;

describe('arrangementLinksAus – Dienst am Hostnamen', () => {
  it.each([
    ['https://open.spotify.com/track/1', 'spotify'],
    ['https://spotify.link/abc', 'spotify'],
    ['https://music.apple.com/de/album/x/1', 'appleMusic'],
    ['https://www.youtube.com/watch?v=1', 'youtube'],
    ['https://m.youtube.com/watch?v=1', 'youtube'],
    ['https://music.youtube.com/watch?v=1', 'youtube'],
    ['https://youtu.be/1', 'youtube'],
    ['HTTPS://Open.Spotify.COM/track/1', 'spotify'],
    ['https://spotify.com.beispiel.de/x', 'link'],
    ['https://notspotify.com/x', 'link'],
    ['https://open.spotify.com@fremd.de/x', 'link'],
    ['https://beispiel.de/?u=https://youtu.be/1', 'link'],
    ['https://www.apple.com/de', 'link'],
  ])('%s → %s', (url, erwartet) => {
    expect(dienst(url)).toBe(erwartet);
  });
});

describe('arrangementLinksAus – Name und Adresse', () => {
  it('nimmt filename, sonst name, sonst den Dienst', () => {
    const fileUrl = 'https://youtu.be/1';
    expect(
      arrangementLinksAus([
        { filename: ' Live ', name: 'anders', fileUrl },
        { filename: '', name: 'Studio', fileUrl },
        { filename: '  ', fileUrl },
        { fileUrl: 'https://beispiel.de/x' },
      ]).map((l) => l.name),
    ).toEqual(['Live', 'Studio', 'YouTube', 'Link']);
  });

  it('Ungültiges fällt weg, der Rest bleibt', () => {
    const roh = [
      null,
      {},
      { filename: 'Skript', fileUrl: ['javascript', 'alert(1)'].join(':') },
      { filename: 'relativ', fileUrl: '/?q=public/filedownload&id=1' },
      { filename: 'Mail', fileUrl: 'mailto:a@b.de' },
      { filename: 'gut', fileUrl: 'https://youtu.be/1' },
    ];
    expect(arrangementLinksAus(roh)).toEqual([
      { dienst: 'youtube', name: 'gut', url: 'https://youtu.be/1' },
    ]);
  });

  it('fehlendes Feld oder etwas anderes als eine Liste → leer', () => {
    expect(arrangementLinksAus(undefined)).toEqual([]);
    expect(arrangementLinksAus(null)).toEqual([]);
    expect(arrangementLinksAus({} as never)).toEqual([]);
  });
});
