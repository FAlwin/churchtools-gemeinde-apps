# Image des Bau-Dienstes (W5-4c). Kontext = Repo-Wurzel: `docker build -f baudienst/Dockerfile -t baudienst-probe .`
# Einstufig, weil nichts gebaut wird: Der Dienst läuft als TypeScript unter `tsx` (wie der Server der Musik-App), also gehören
# nur die Laufzeit-Abhängigkeiten von `baudienst` + `shared` hinein – kein Vite, Vitest, ESLint, TypeScript. Geprüft wird das
# Image in der CI (`ci.yml`, Job „baudienst-image“), ausgeliefert über `baudienst-release.yml` (Tag `baudienst-vX.Y.Z`).
FROM node:22-alpine

# `sftp` für den Upload auf den Webspace (`baudienst/src/sftp.ts` ruft das OpenSSH-Programm auf).
RUN apk add --no-cache openssh-client

WORKDIR /app

COPY package.json package-lock.json ./
COPY baudienst/package.json ./baudienst/
COPY shared/package.json ./shared/
RUN npm ci --omit=dev --workspace=baudienst --workspace=shared && npm cache clean --force

# Quelltext (tsx liest die Pfade aus baudienst/tsconfig.json → tsconfig.base.json). `askpass.sh` liegt in baudienst/ und
# kommt mit seinem Ausführungsrecht aus Git; das `chmod` sichert es gegen einen Kontext ohne Modus ab.
COPY tsconfig.base.json ./
COPY baudienst ./baudienst
COPY shared ./shared
RUN chmod 755 /app/baudienst/askpass.sh

# Version: in der CI aus dem Git-Tag (baudienst-v1.0.0), lokal „dev“; steht in der Startzeile des Dienstes.
ARG APP_VERSION=dev
ENV APP_VERSION=$APP_VERSION

# Der Bauordner (`aktuell/` darin) liegt im Volume /daten und übersteht Updates. Die Vorgabe für known_hosts gilt nur ohne
# Compose-Datei: Auf dem NAS setzt deploy/baudienst-compose.yml SFTP_KNOWN_HOSTS, BAUDIENST_NAME und NOINDEX selbst, die
# `.env` dort braucht nur Zugangsdaten und Adressen (CT_*, WEBSITE_GRUPPE, SFTP_*, WEBSITE_ADRESSE).
ENV NODE_ENV=production
ENV HOME=/home/node
ENV ZIEL_ORDNER=/daten/bau
ENV SFTP_KNOWN_HOSTS=/daten/known_hosts
RUN mkdir -p /daten && chown node:node /daten
VOLUME ["/daten"]

USER node

# Direkt starten (kein npm dazwischen): SIGTERM von `docker stop` kommt so beim Node-Prozess an und der Dienst beendet
# sich nach einem laufenden Lauf sauber (`takt.ts`). Entspricht `npm start` (`tsx src/start.ts --takt`);
# `node --import tsx` lädt tsx im selben Prozess (kein Zwischenprozess).
WORKDIR /app/baudienst
CMD ["node", "--import", "tsx", "src/start.ts", "--takt"]
