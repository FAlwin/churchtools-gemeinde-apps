#!/bin/sh
# Hilfsskript für SSH_ASKPASS (siehe src/sftp.ts): gibt das Passwort aus der Umgebung des Kindprozesses aus.
# Enthält selbst kein Passwort. Antwortet nur auf eine Passwort-Frage – nie auf „yes/no“ (Hostschlüssel).
case "$1" in
  *[Pp]assword*|*[Pp]asswort*) printf '%s\n' "$SFTP_PASSWORT" ;;
  *) exit 1 ;;
esac
