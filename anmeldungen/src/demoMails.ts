import { SYSTEMFELDER } from '@shared/anmeldung/formular';

/**
 * Demo: E-Mail-Vorlagen der Gemeinde und die Vorschau (G3), wie am 30.12.2026 gemessen. `null` = gehört nicht hierher. Mit
 * `?demo=vertrauen` fehlt das Recht: leere Liste, Quelltext und Vorschau mit Vorlage 403.
 */
const RAHMEN =
  '<div style="font-family:sans-serif;background:#eef3f7;padding:20px"><div style="background:#1f5673;color:#fff;padding:14px 18px;font-weight:bold">Gemeinde Musterstadt</div><div style="background:#fff;padding:18px">{{body}}</div><p style="color:#667;font-size:12px">Musterweg 1, 12345 Musterstadt</p></div>';
const VORLAGEN = [
  { id: 9029, name: 'Gemeindebrief', isGlobal: true, html: RAHMEN },
  { id: 9032, name: 'Nur Logo', isGlobal: true, html: '<h1>Gemeinde Musterstadt</h1>' },
  { id: 9033, name: 'Meine eigene', isGlobal: false, html: RAHMEN },
];

export function demoMails(
  pfad: string,
  url: URL,
  body: Record<string, unknown>,
  mitRecht: boolean,
): { daten: unknown; status?: number } | null {
  if (pfad === '/htmltemplates' && url.searchParams.get('domain_type') === 'email')
    return {
      daten: { data: mitRecht ? VORLAGEN.map(({ html: _html, ...v }) => v) : [] },
    };
  const r = /^\/htmltemplates\/(9\d{3})\/html$/.exec(pfad);
  const v = VORLAGEN.find((x) => x.id === Number(r?.[1] ?? body.emailTemplateId));
  if (r) {
    if (!mitRecht) return { daten: {}, status: 403 };
    return v ? { daten: { data: v.html } } : { daten: {}, status: 404 };
  }
  // Für `?demo=mails`: die Platzhalter der Systemfelder; Läufe gibt es in der Demo keine.
  if (/^\/placeholders\/group\/\d+$/.test(pfad))
    return {
      daten: {
        data: [
          ...SYSTEMFELDER.map((f, i) => ({ label: f.name, value: `{{{groupMemberField.f${i}}}}` })),
          { label: 'Wartelistenplatz', value: '{{{groupMember.waitinglistPosition}}}' },
          { label: 'Check-in-Code (QR-Code)', value: '{{{groupMember.checkInCodeQr}}}' },
        ],
      },
    };
  if (/^\/routines\/\d+\/runs$/.test(pfad)) return { daten: { data: [] } };
  if (pfad !== '/emails/preview') return null;
  if (v && !mitRecht) return { daten: {}, status: 403 };
  const text = (body.content as string[]).join('');
  return { daten: { subject: body.subject, html: v ? v.html.replace('{{body}}', text) : text } };
}
