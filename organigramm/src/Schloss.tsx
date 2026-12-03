/**
 * **Ein Schloss als Vektorzeichnung** (O10-4, #1263) für den Platzhalter „Gruppe, die du nicht sehen kannst“ im Diagramm
 * und auf dem PDF-Blatt. Gezeichnet statt als Schriftzeichen: Die eingebettete Schrift der PDF kennt kein Emoji – zwei
 * Pfade (Körper, Bügel) kommen überall an. Farben und Linienstärke setzt die Stilvorlage der Stelle (`korper`, `buegel`),
 * damit sie in `svgSeitenPdf` mit den ausgerechneten Stilen aufs Papier wandern.
 */
export function Schloss({
  x,
  y,
  groesse: g,
  korper,
  buegel,
}: {
  /** Linke obere Ecke des Quadrats, in dem das Schloss steht. */
  x: number;
  y: number;
  groesse: number;
  korper: string;
  buegel: string;
}) {
  const r = 0.1 * g;
  const links = x + 0.15 * g;
  const rechts = x + 0.85 * g;
  const oben = y + 0.45 * g;
  const unten = y + 0.92 * g;
  const f = (n: number) => Number(n.toFixed(3));
  return (
    <>
      <path
        className={buegel}
        d={`M ${f(x + 0.3 * g)} ${f(oben)} V ${f(y + 0.3 * g)} A ${f(0.2 * g)} ${f(0.2 * g)} 0 0 1 ${f(x + 0.7 * g)} ${f(y + 0.3 * g)} V ${f(oben)}`}
      />
      <path
        className={korper}
        d={`M ${f(links + r)} ${f(oben)} H ${f(rechts - r)} A ${f(r)} ${f(r)} 0 0 1 ${f(rechts)} ${f(oben + r)} V ${f(unten - r)} A ${f(r)} ${f(r)} 0 0 1 ${f(rechts - r)} ${f(unten)} H ${f(links + r)} A ${f(r)} ${f(r)} 0 0 1 ${f(links)} ${f(unten - r)} V ${f(oben + r)} A ${f(r)} ${f(r)} 0 0 1 ${f(links + r)} ${f(oben)} Z`}
      />
    </>
  );
}
