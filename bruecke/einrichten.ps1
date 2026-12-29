# ProPresenter-Brücke des Dienstplaners – einrichten, aktualisieren oder entfernen (Windows). A17-6c.
#
# Einrichten und aktualisieren (dieselbe Zeile, in PowerShell – kein Administrator nötig):
#   & ([scriptblock]::Create((irm https://raw.githubusercontent.com/FAlwin/churchtools-gemeinde-apps/main/bruecke/einrichten.ps1)))
# Entfernen:
#   & ([scriptblock]::Create((irm https://raw.githubusercontent.com/FAlwin/churchtools-gemeinde-apps/main/bruecke/einrichten.ps1))) entfernen
#
# (`irm … | iex` reicht nicht: So lassen sich keine Angaben wie „entfernen“ mitgeben.)
#
# Weitere Angaben:
#   -Version X.Y.Z[-rcN]   andere Version als die hier eingetragene (Vorabversionen zum Testen)
#   -Quelle <https-adresse|ordner>   woher Archiv und SHA256SUMS kommen (Standard: der GitHub-Release; auch $env:BRUECKE_QUELLE)
#   -NichtOeffnen          die Seite der Brücke danach nicht im Browser öffnen
#   -Wartezeit <s>         so lange auf die neue Brücke warten (Standard 60)
#   entfernen -Ja | -Behalten   Einstellungen und Anmelde-Schlüssel ohne Rückfrage löschen bzw. behalten
#
# Was passiert (Bauplan A17-6, Punkt 3): laden → Prüfsumme → daneben entpacken → `--version` probieren → alte Brücke
# beenden (nur den Prozess aus unserem Ordner) → `programm\` tauschen → Autostart (Run-Eintrag + Startmenü, kein Wächter)
# → starten → warten, bis die Seite die neue Version meldet → Seite öffnen. Scheitert etwas vor dem Tausch, läuft die alte
# Brücke weiter; meldet sich die neue nicht, kommt die alte zurück. `einstellungen.json`, `token`, `merkliste.json` und
# `protokoll.txt` bleiben immer. In ChurchTools wird nie etwas gelöscht, der Anmelde-Schlüssel dort nie widerrufen.
#
# Gestartet wird ohne Fenster über `conhost.exe --headless` – ein Run-Eintrag direkt auf node.exe öffnete ein
# Konsolenfenster, und wer es schließt, beendet die Brücke.
#
# Keine deutschen Anführungszeichen außerhalb von Kommentaren: PowerShell liest „ “ ‚ ‘ als Anführungszeichen
# (Wächter bruecke/paket.test.mjs).
#
# Fehler werfen (`throw`), statt `exit` zu rufen: Über die Zeile oben liefe `exit` im Fenster des Nutzers und schlösse es.

param(
  [Parameter(Position = 0)][ValidateSet('einrichten', 'entfernen')][string]$Aktion = 'einrichten',
  [string]$Version = '',
  [string]$Quelle = '',
  [switch]$NichtOeffnen,
  [int]$Wartezeit = 60,
  [switch]$Ja,
  [switch]$Behalten
)

Set-StrictMode -Version 2
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

# Die Version, die diese Zeile einrichtet. Dieselbe Nummer steht in einrichten.sh (Wächter bruecke/paket.test.mjs).
$BRUECKE_VERSION = '1.0.0'
$REPO = 'FAlwin/churchtools-gemeinde-apps'
# Ordnername wie standardOrdner() in bruecke/src/einstellungen.ts (Wächter bruecke/paket.test.mjs).
$ORDNER_NAME = 'ProPresenter-Bruecke'
$ARCHIV = 'bruecke-windows-x64.zip'
$RUN_NAME = 'ProPresenter-Bruecke'

$Ordner = Join-Path $env:LOCALAPPDATA $ORDNER_NAME
$Programm = Join-Path $Ordner 'programm'
$Node = Join-Path $Programm 'node.exe'
$Buendel = Join-Path $Programm 'bruecke.cjs'
$RunSchluessel = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
$Verknuepfung = Join-Path ([Environment]::GetFolderPath('Programs')) 'ProPresenter-Brücke.lnk'
$Conhost = Join-Path $env:windir 'System32\conhost.exe'
$Daten = @('einstellungen.json', 'token', 'merkliste.json', 'protokoll.txt', 'protokoll.alt.txt')

function Sag([string]$Text) { Write-Host $Text }

# ---------------------------------------------------------------------------------------------------------------- Helfer

function Lauf-Lesen {
  $datei = Join-Path $Ordner 'laeuft.json'
  if (-not (Test-Path -LiteralPath $datei)) { return $null }
  try { return Get-Content -LiteralPath $datei -Raw -Encoding UTF8 | ConvertFrom-Json } catch { return $null }
}

function Seite-Fragen([int]$Port) {
  try { return Invoke-RestMethod -Uri "http://127.0.0.1:$Port/programm" -TimeoutSec 2 -UseBasicParsing } catch { return $null }
}

function Prozess-Pfad([int]$Id) {
  $p = Get-CimInstance Win32_Process -Filter "ProcessId=$Id" -ErrorAction SilentlyContinue
  if ($p) { return $p.ExecutablePath } else { return $null }
}

# Nur Prozesse, deren Programm UNSER node.exe ist, werden beendet.
function Unsere-Prozesse {
  @(Get-CimInstance Win32_Process -Filter "Name='node.exe'" -ErrorAction SilentlyContinue |
      Where-Object { $_.ExecutablePath -and ($_.ExecutablePath -ieq $Node) } |
      ForEach-Object { [int]$_.ProcessId })
}

# Windows kennt kein „bitte beenden“ (SIGTERM) – die Brücke wird hart beendet. Ihre laeuft.json bleibt stehen; die
# nächste Brücke erkennt den toten Eintrag und übernimmt (programm.ts). Erst weiter, wenn der Prozess wirklich weg ist,
# sonst ist node.exe noch gesperrt und der Ordner lässt sich nicht umbenennen.
function Unsere-Beenden {
  foreach ($id in (Unsere-Prozesse)) { Stop-Process -Id $id -Force -ErrorAction SilentlyContinue }
  for ($i = 0; $i -lt 100; $i++) {
    if (@(Unsere-Prozesse).Count -eq 0) { return }
    Start-Sleep -Milliseconds 100
  }
  throw 'Die bisherige Brücke ließ sich nicht beenden.'
}

# Umbenennen/Löschen mit Wiederholung: Ein Virenscanner hält frisch entpackte Dateien manchmal kurz fest (EPERM/EBUSY).
function Mit-Wiederholung([scriptblock]$Tun, [string]$Was) {
  for ($i = 1; ; $i++) {
    try { & $Tun; return } catch {
      if ($i -ge 20) { throw "$Was ging nicht: $($_.Exception.Message)" }
      Start-Sleep -Milliseconds 500
    }
  }
}

function Weg([string]$Pfad) {
  if (Test-Path -LiteralPath $Pfad) {
    Mit-Wiederholung { Remove-Item -LiteralPath $Pfad -Recurse -Force } "Löschen von $Pfad"
  }
}

function Holen([string]$Name, [string]$Ziel) {
  if ($Quelle -match '^https://') {
    try { Invoke-WebRequest -Uri "$Quelle/$Name" -OutFile $Ziel -UseBasicParsing }
    catch { throw "$Name ließ sich nicht laden ($Quelle/$Name): $($_.Exception.Message)" }
  } else {
    $von = Join-Path $Quelle $Name
    if (-not (Test-Path -LiteralPath $von)) { throw "$Name fehlt in $Quelle." }
    Copy-Item -LiteralPath $von -Destination $Ziel
  }
}

function Autostart-Schreiben {
  $befehl = "`"$Conhost`" --headless `"$Node`" `"$Buendel`""
  if (-not (Test-Path $RunSchluessel)) { New-Item -Path $RunSchluessel -Force | Out-Null }
  Set-ItemProperty -Path $RunSchluessel -Name $RUN_NAME -Value $befehl
  # Startmenü: zum Starten von Hand, falls die Brücke einmal beendet wurde (ein zweiter Start endet von selbst).
  $shell = New-Object -ComObject WScript.Shell
  $lnk = $shell.CreateShortcut($Verknuepfung)
  $lnk.TargetPath = $Conhost
  $lnk.Arguments = "--headless `"$Node`" `"$Buendel`""
  $lnk.WorkingDirectory = $Ordner
  $lnk.IconLocation = "$Node,0"
  $lnk.Description = 'ProPresenter-Brücke des Dienstplaners starten'
  $lnk.Save()
}

function Autostart-Entfernen {
  Remove-ItemProperty -Path $RunSchluessel -Name $RUN_NAME -ErrorAction SilentlyContinue
  if (Test-Path -LiteralPath $Verknuepfung) { Remove-Item -LiteralPath $Verknuepfung -Force }
}

function Starten {
  Start-Process -FilePath $Conhost -ArgumentList @('--headless', "`"$Node`"", "`"$Buendel`"") `
    -WorkingDirectory $Ordner -WindowStyle Hidden | Out-Null
}

# Warten, bis die Brücke aus programm\ die Version meldet – laeuft.json UND die Seite unter seinem Port, gleiche
# Lauf-Kennung. Gibt den Port zurück, sonst $null.
function Warten-Auf([string]$Soll) {
  $bis = (Get-Date).AddSeconds($Wartezeit)
  while ((Get-Date) -lt $bis) {
    $l = Lauf-Lesen
    if ($l -and $l.version -eq $Soll -and ((Prozess-Pfad $l.pid) -ieq $Node)) {
      $a = Seite-Fragen $l.port
      if ($a -and $a.id -eq $l.id -and $a.version -eq $Soll) { return [int]$l.port }
    }
    Start-Sleep -Milliseconds 500
  }
  return $null
}

# ------------------------------------------------------------------------------------------------------------ Einrichten

# Geladen wird nur über https oder aus einem Ordner – geprüft, bevor irgendetwas angelegt wird.
function Quelle-Pruefen {
  if ($Quelle -match '://' -and $Quelle -notmatch '^https://') {
    throw 'Als Quelle geht nur eine Adresse mit https:// oder ein Ordner – nichts geändert.'
  }
}

function Einrichten {
  Quelle-Pruefen
  if ([Environment]::OSVersion.Version.Major -lt 10) { throw 'Die Brücke braucht Windows 10 oder neuer.' }
  if (-not [Environment]::Is64BitOperatingSystem) { throw 'Die Brücke braucht ein 64-Bit-Windows.' }
  Sag "ProPresenter-Brücke $Version einrichten"
  Sag "  Ordner: $Ordner"
  New-Item -ItemType Directory -Force -Path $Ordner | Out-Null
  Get-ChildItem -LiteralPath $Ordner -Filter '.neu-*' -Force -ErrorAction SilentlyContinue | ForEach-Object { Weg $_.FullName }
  $neu = Join-Path $Ordner ".neu-$PID"
  New-Item -ItemType Directory -Path $neu | Out-Null
  try {
    # 1. Laden und prüfen – bis zum Tausch bleibt die laufende Brücke unberührt.
    Sag "  Laden: $ARCHIV"
    Holen $ARCHIV (Join-Path $neu $ARCHIV)
    Holen 'SHA256SUMS' (Join-Path $neu 'SHA256SUMS')
    $zeilen = @(Get-Content -LiteralPath (Join-Path $neu 'SHA256SUMS') | Where-Object {
        $_ -match '^([0-9a-fA-F]{64})\s+\*?(.+?)\s*$' -and $Matches[2] -eq $ARCHIV })
    if ($zeilen.Count -ne 1) { throw "$ARCHIV steht nicht genau einmal in SHA256SUMS." }
    $soll = ($zeilen[0] -split '\s+')[0].ToLowerInvariant()
    $ist = (Get-FileHash -Algorithm SHA256 -LiteralPath (Join-Path $neu $ARCHIV)).Hash.ToLowerInvariant()
    if ($ist -ne $soll) { throw "Die Prüfsumme von $ARCHIV stimmt nicht – es wurde nichts geändert." }
    Sag '  Prüfsumme stimmt.'

    Expand-Archive -LiteralPath (Join-Path $neu $ARCHIV) -DestinationPath $neu -Force
    $neuProgramm = Join-Path $neu 'programm'
    $neuNode = Join-Path $neuProgramm 'node.exe'
    $neuBuendel = Join-Path $neuProgramm 'bruecke.cjs'
    if (-not ((Test-Path -LiteralPath $neuNode) -and (Test-Path -LiteralPath $neuBuendel))) {
      throw "$ARCHIV enthält kein vollständiges programm\."
    }
    Get-ChildItem -LiteralPath $neuProgramm -Recurse -File | Unblock-File
    $gemeldet = ''
    try { $gemeldet = ((& $neuNode $neuBuendel --version 2>$null) | Out-String).Trim() } catch { $gemeldet = '' }
    if ($gemeldet -ne $Version) { throw "Die geladene Brücke meldet die Version $gemeldet statt $Version – nichts geändert." }

    # 2. Hält eine Brücke von woanders (z. B. von Hand gestartet) den Ordner, endete die neue sofort wieder.
    $l = Lauf-Lesen
    if ($l -and (Get-Process -Id $l.pid -ErrorAction SilentlyContinue) -and ((Prozess-Pfad $l.pid) -ine $Node)) {
      $a = Seite-Fragen $l.port
      if ($a -and $a.id -eq $l.id) {
        throw "In $Ordner läuft schon eine Brücke, die nicht von dieser Einrichtung stammt (Prozess $($l.pid), Seite http://127.0.0.1:$($l.port)). Bitte diese zuerst beenden – nichts geändert."
      }
    }

    # 3. Tauschen.
    if (Test-Path -LiteralPath $Programm) {
      Sag '  Bisherige Brücke beenden und tauschen …'
    } else {
      Sag '  Brücke einsetzen und starten …'
    }
    Unsere-Beenden
    $alt = Join-Path $Ordner 'programm.alt'
    $kaputt = Join-Path $Ordner 'programm.kaputt'
    Weg $alt
    Weg $kaputt
    $hatteAlt = Test-Path -LiteralPath $Programm
    if ($hatteAlt) { Mit-Wiederholung { Move-Item -LiteralPath $Programm -Destination $alt } 'Umbenennen von programm' }
    Mit-Wiederholung { Move-Item -LiteralPath $neuProgramm -Destination $Programm } 'Einsetzen des neuen programm'

    # 4. Autostart und Start – meldet sich die neue nicht, kommt die alte zurück.
    $port = $null
    $fehler = $null
    try {
      Autostart-Schreiben
      Starten
      $port = Warten-Auf $Version
      if (-not $port) { $fehler = "Die neue Brücke hat sich nach $Wartezeit Sekunden nicht mit Version $($Version) gemeldet." }
    } catch { $fehler = "Start der neuen Brücke: $($_.Exception.Message)" }
    if ($fehler) {
      Sag "  $fehler"
      Unsere-Beenden
      Mit-Wiederholung { Move-Item -LiteralPath $Programm -Destination $kaputt } 'Zurückstellen'
      if ($hatteAlt) {
        Mit-Wiederholung { Move-Item -LiteralPath $alt -Destination $Programm } 'Wiedereinsetzen der bisherigen Brücke'
        Starten
        Sag '  Die bisherige Brücke ist wieder eingesetzt.'
      } else {
        Autostart-Entfernen
      }
      Weg $kaputt
      throw "$fehler Was die Brücke dazu schreibt, steht in $Ordner\protokoll.txt."
    }
    Weg $alt

    Sag ''
    Sag "Fertig: Die ProPresenter-Brücke $($Version) läuft und startet bei jeder Anmeldung von selbst."
    Sag "Ihre Seite: http://127.0.0.1:$port"
    if (-not $NichtOeffnen) { Start-Process "http://127.0.0.1:$port/" }
  } finally {
    Weg $neu
  }
}

# ------------------------------------------------------------------------------------------------------------- Entfernen

function Entfernen {
  Sag 'ProPresenter-Brücke entfernen'
  Autostart-Entfernen
  Unsere-Beenden
  if (Test-Path -LiteralPath $Ordner) {
    foreach ($n in @('programm', 'programm.alt', 'programm.kaputt')) { Weg (Join-Path $Ordner $n) }
    Get-ChildItem -LiteralPath $Ordner -Filter '.neu-*' -Force -ErrorAction SilentlyContinue | ForEach-Object { Weg $_.FullName }
    # laeuft.json und liegen gebliebene Hilfsdateien des Schlüssels (TOKEN_REST in einstellungen.ts) nur, wenn die Brücke
    # dazu nicht mehr lebt (eine von woanders gestartete bleibt unberührt).
    $l = Lauf-Lesen
    if (-not ($l -and (Get-Process -Id $l.pid -ErrorAction SilentlyContinue))) {
      Weg (Join-Path $Ordner 'laeuft.json')
      Get-ChildItem -LiteralPath $Ordner -File -Force -ErrorAction SilentlyContinue |
        Where-Object { $_.Name -cmatch '^token\.neu-[0-9a-f]{8}$' } |
        ForEach-Object { Weg $_.FullName }
    }
  }
  Sag '  Programm und Autostart sind entfernt.'

  $da = @($Daten | Where-Object { Test-Path -LiteralPath (Join-Path $Ordner $_) })
  if ($da.Count -gt 0) {
    $loeschen = $false
    if ($Ja) { $loeschen = $true }
    elseif (-not $Behalten) {
      try {
        $antwort = Read-Host "  Einstellungen und Anmelde-Schlüssel auf diesem Rechner auch löschen? ($($da -join ', ')) [j/N]"
        $loeschen = $antwort -match '^(j|ja)$'
      } catch { $loeschen = $false }
    }
    if ($loeschen) {
      foreach ($d in $da) { Weg (Join-Path $Ordner $d) }
      if (-not (Get-ChildItem -LiteralPath $Ordner -Force)) { Weg $Ordner }
      Sag '  Einstellungen und Anmelde-Schlüssel auf diesem Rechner sind gelöscht.'
    } else {
      Sag "  Einstellungen und Anmelde-Schlüssel bleiben in $Ordner (für ein späteres Einrichten)."
    }
  } elseif ((Test-Path -LiteralPath $Ordner) -and -not (Get-ChildItem -LiteralPath $Ordner -Force)) {
    Weg $Ordner
  }
  Sag 'In ChurchTools wurde nichts gelöscht – auch der Anmelde-Schlüssel des Kontos bleibt dort, wie er ist.'
}

# ------------------------------------------------------------------------------------------------------------------ Start

[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
if (-not $Version) { $Version = $BRUECKE_VERSION }
if ($Version -notmatch '^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$') { throw "Ungültige Version: $Version" }
if (-not $Quelle) { $Quelle = $env:BRUECKE_QUELLE }
if (-not $Quelle) { $Quelle = "https://github.com/$REPO/releases/download/bruecke-v$Version" }
$Quelle = $Quelle.TrimEnd('/', '\')
if ($Aktion -eq 'entfernen') { Entfernen } else { Einrichten }
