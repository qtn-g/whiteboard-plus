# Keep the work: back up and restore

Roadmap item R1. Branch `feature/backup-and-restore`.

Since then, the backup has moved from a band under the tiles to the menu of the cog, at the top right of the apps, with
the language: a teacher backs up now and then, and the band took room from the apps each day, hidden by the dock once
split. What it says and does is unchanged; "the band" below is that menu's "Sauvegarde", its counts read each time the
menu opens. Its unit tests are in `tests/unit/settings-menu.test.ts`.

## Problem

"Everything I prepared lives in Chrome on the school's Mac. The day IT wipes the browser, or gives me a new Mac, or
I want to prepare a lesson at home on my own laptop, my boards and my worksheets with what I wrote on them are gone,
or stuck on one computer. I want one file I keep on my USB key or on the school's drive, and that gives everything
back on any computer. And if I open the same file twice by mistake, I don't want every board twice."

## Solution

Backing up and restoring cover the boards and the worksheets together, so they live on the apps (the launcher), the
place every pane can reach and where the language, the other choice that is not an app's, already is.

### On the apps

Under the tiles, a band "Sauvegarde" says what this computer keeps and offers two buttons:

> **Sauvegarde** — Sur ce Mac : 4 tableaux et 3 fiches. Gardez-en une copie sur une clé USB ou le disque de
> l’école.
> [Sauvegarder] [Restaurer]

With no board and no worksheet kept, the line says "Aucun tableau ni fiche sur ce Mac pour l’instant." and
"Sauvegarder" is greyed; "Restaurer" stays, as it is what a new Mac needs. When the browser keeps nothing (a private
window, the database does not answer), the line says the storage's failure text already used elsewhere and
"Sauvegarder" is greyed. The counts are read each time the apps show, and again after a restore.

### Backing up

1. The teacher taps "Sauvegarder". A dialog "Sauvegarder les tableaux et les fiches" opens and says "Préparation de
   la sauvegarde…" while the app reads every board and worksheet.
2. Once ready, it says "La sauvegarde contient 4 tableaux et 3 fiches (23 Mo). Enregistrez-la sur une clé USB ou le
   disque de l’école pour la retrouver sur un autre ordinateur.", with "Enregistrer le fichier" and "Fermer".
3. The teacher taps "Enregistrer le fichier".
   - **Chrome** (the browser has a save window, `showSaveFilePicker`): the Mac's save window opens on the file
     `Whiteboard+ sauvegarde 2026-12-17 14.30.wbplus`, so the teacher picks the USB key or the school's drive right
     there. Once written, the dialog closes and a notice "Sauvegarde enregistrée" says "« Whiteboard+ sauvegarde
     2026-12-17 14.30.wbplus » est enregistrée.". Cancelled in the save window: the dialog stays as it was, nothing
     is said.
   - **Safari** (no save window): the file downloads at once, within that tap (Safari downloads only from within the
     tap that asked: that is why the file is prepared first, in step 1). The dialog closes and the notice says "«
     … » est dans les téléchargements. Copiez-la sur une clé USB ou le disque de l’école.".

Decisions:

- **What the file holds**: every board kept (its id, its strokes, its background, when it was made and last
  changed) and every worksheet kept (its id, its name, its page count, each page's ink, its picture, the page shown
  last, its dates) with its PDF file, byte for byte. It holds nothing else: not the panes, the language, the ink
  chosen, the timers, nor which pane showed which board. Those belong to the room's computer, not to the work. A new
  board not kept yet (empty, never drawn on) is not in it, as it is not in the list of boards.
- **One file, its own kind**: the extension `.wbplus`, the name `Whiteboard+ sauvegarde <stamp>` with the stamp of the
  PNGs (`fileStamp`), in German `Whiteboard+ Sicherung <stamp>`. The file starts with a mark saying it is a
  Whiteboard+ backup and the number of its format, so a later Whiteboard+ still reads it, and this one refuses, with
  a message, one made by a newer version.
- **Its size**: about that of its PDFs plus the ink. The PDFs go in as they are, not inflated by a text encoding, and
  the file is never built as one string in memory: 20 worksheets of 30 MB must back up. The encoding is the
  developer's choice within these rules.
- **The size shown**: in whole megabytes, rounded up, at least 1.

### Restoring

1. The teacher taps "Restaurer". The Mac's open window offers the `.wbplus` files.
2. The teacher picks one. The app reads and checks it whole, then asks "Restaurer cette sauvegarde ?": "Sauvegarde du
   17 déc. 2026, 14:30 : 4 tableaux et 3 fiches. Ce qui manque sur ce Mac est ajouté ; ce qui y est déjà garde sa
   version la plus récente. Rien n’est supprimé.", with "Restaurer" and "Annuler".
3. "Restaurer": everything is written in one go, and a notice "Sauvegarde restaurée" says "Ajoutés : 2. Mis à jour :
   1. Déjà à jour : 4." The band's counts change at once. "Annuler": nothing changes.

Decisions:

- **Opening a file twice doubles nothing.** A board or worksheet is the same one by its id, whatever its name.
  - Not on this computer (never was, or removed since): it is added.
  - On this computer, and the file's was changed later (`updatedAt`): the file's replaces it.
  - On this computer, changed at the same time or later than the file's: it is left as it is.
    This is what a teacher going between school and home with a USB key needs: the newer work wins both ways, and an
    older backup never undoes what was done since. Two copies of a worksheet opened separately on two computers have two
    ids: both are kept, as worksheets are never merged.
- **What another pane shows is left alone.** A board or worksheet shown in the other pane right now is neither replaced
  nor touched: that pane would write its own ink back over it. The notice then adds "Ouverts à côté, non modifiés :
  1." The teacher can close that pane and restore again.
- **All or nothing.** A file that is not a backup, is cut short, or holds one board or worksheet that does not read
  (a stroke without points, a page count that does not match its pages, a PDF without its `%PDF` mark or over the 30 MB
  of `WORKSHEET_MAX_BYTES`) is refused whole, before the question: nothing is added. A write that fails adds nothing
  either: boards, worksheets and their files are written in one transaction.
- **After a restore**, the whiteboard and the worksheets show what came back the next time their list shows, with no
  reload. On a browser that kept nothing, the whiteboard opens on the board changed last, as it always does.

### Refusals

Each one is a notice "Sauvegarde non restaurée" (tone `warn`) and adds nothing:

- not a backup (a photo, a PDF, any other file): "Ce fichier n’est pas une sauvegarde de Whiteboard+. Choisissez un
  fichier .wbplus.";
- damaged: "Cette sauvegarde est endommagée : elle ne peut pas être lue. Rien n’a été ajouté.";
- from a newer version: "Cette sauvegarde vient d’une version plus récente de Whiteboard+. Mettez Whiteboard+ à jour,
  puis réessayez.";
- the browser keeps nothing (`unavailable`): "Ce navigateur ne garde pas les tableaux sur ce Mac. Ouvrez Whiteboard+
  hors navigation privée.";
- the write failed (`failed`, a full disk): "Rien n’a été restauré : ce Mac n’a pas pu l’enregistrer. Libérez de la
  place, puis réessayez.".

A backup that cannot be prepared (the database fails while reading) shows "Sauvegarde impossible" with "Les tableaux
de ce Mac n’ont pas pu être lus. Rechargez la page (Cmd-R), puis réessayez.", in the dialog, in place of its button.

### The product's rules

- **Private.** The file goes only where the teacher saves it, through the system's own windows; nothing is sent
  anywhere, no request is made while backing up or restoring. The file is not encrypted: it holds what the boards
  show, and the teacher keeps it as they keep their paper copies (said in the README).
- **Offline.** Reading the database, building the file, the save and open windows: all of it works with no network.
- **One tap.** Every step is one tap: "Sauvegarder", "Enregistrer le fichier", "Restaurer", the question's buttons;
  the system's save and open windows are tapped like any other. Dropping a file onto the apps is not needed.
- **Read from the back of the room.** The band uses the launcher's sizes; the dialog and the question are the app's
  own (`JlDialog`, `notifier.confirm`). This is the teacher's action, at the board's distance like the others.
- **Two languages.** Every text below, in French and in German, with `{device}` from `platformWords()`. The file's name
  follows the language shown when it is saved; a file saved in German restores in French all the same.
- **The teacher's Mac.** Chrome uses the save window; Safari downloads within the tap. Both open the file through a
  file input.

### Also changes

- The README: "nothing is shared between computers" becomes "a backup file (Sauvegarder, on the apps) carries them to
  another computer; it is not encrypted".

## User stories

1. As a teacher, I want to save all my boards and worksheets, with their ink and backgrounds, to one file on my USB
   key, so that clearing the browser or changing Mac does not lose my work.
2. As a teacher, I want to open that file on another computer and find my boards and worksheets as I left them, so
   that I can prepare a lesson at home and give it at school.
3. As a teacher, I want opening the same backup twice to change nothing, so that I never end up with every board
   twice.
4. As a teacher going back and forth between two computers, I want the newer version of a board to win, so that an
   older backup never undoes what I wrote since.
5. As a teacher, I want to see how many boards and worksheets this computer keeps, and what a backup holds before I
   restore it, so that I know I picked the right file.
6. As a teacher, I want a clear message when a file cannot be restored, and nothing half-restored, so that I can
   trust what the lists show.

## Acceptance criteria

- **AC1** On the apps, under the tiles, a band "Sauvegarde" says "Sur {device} : 2 tableaux et 1 fiche. Gardez-en une
  copie sur une clé USB ou le disque de l’école." with the buttons "Sauvegarder" and "Restaurer", the counts being
  those of the database. — unit, `tests/unit/launcher-app.test.ts`.
- **AC2** With no board and no worksheet kept, the band says "Aucun tableau ni fiche sur {device} pour l’instant.",
  "Sauvegarder" is disabled and "Restaurer" is enabled; with the database unavailable, the band shows the storage
  failure text and "Sauvegarder" is disabled. — unit, `launcher-app.test.ts`.
- **AC3** A tap on "Sauvegarder" opens the dialog "Sauvegarder les tableaux et les fiches", saying "Préparation de la
  sauvegarde…" until the file is ready, then "La sauvegarde contient 2 tableaux et 1 fiche ({size} Mo)…" with
  "Enregistrer le fichier" and "Fermer". — unit, `launcher-app.test.ts`.
- **AC4** Where `showSaveFilePicker` exists, "Enregistrer le fichier" calls it with the suggested name
  `Whiteboard+ sauvegarde <stamp>.wbplus` and the `.wbplus` type, writes the file, closes the dialog and notifies
  "Sauvegarde enregistrée" naming the file; when the picker is cancelled (`AbortError`), the dialog stays open and
  nothing is notified. — unit, `launcher-app.test.ts` with a fake picker; manual, Chrome.
- **AC5** Where `showSaveFilePicker` does not exist, "Enregistrer le fichier" downloads `Whiteboard+ sauvegarde
  <stamp>.wbplus` from within the tap, closes the dialog and notifies that it is in the downloads. — e2e,
  `tests/e2e/backup.spec.ts`, in Chromium (picker removed by an init script) and WebKit; manual, Safari.
- **AC6** A backup read back gives every board kept (id, strokes, background, dates) and every worksheet kept (id,
  name, page count, pages' ink, picture, page shown, dates) equal to what was written, and each PDF byte for byte; it
  holds no setting. — unit, `tests/unit/backup.test.ts`.
- **AC7** A file of another kind (a PNG, a PDF, a text file) is refused as "not a backup"; a backup cut short, or
  holding a malformed board or worksheet (a stroke without points, pages not matching the page count, a PDF without
  `%PDF` or over `WORKSHEET_MAX_BYTES`), is refused as "damaged"; one whose format number is above the app's is
  refused as "newer". In each case nothing is written and the matching notice "Sauvegarde non restaurée" shows. —
  unit, `backup.test.ts` and `launcher-app.test.ts`; e2e, a PDF picked in "Restaurer".
- **AC8** "Restaurer" opens a file input accepting `.wbplus`; a valid file asks "Restaurer cette sauvegarde ?" with
  its date and counts; "Annuler" leaves the database as it was. — unit, `launcher-app.test.ts`; e2e,
  `backup.spec.ts` (file chooser).
- **AC9** Restoring onto a browser that keeps nothing brings every board and worksheet back: the whiteboard opens on
  the board changed last with its ink and background, the worksheets' list shows each with its picture, and a
  worksheet opens on its page shown last with the ink of every page; the lists show them with no reload. — e2e,
  `backup.spec.ts` (back up in one browser context, restore in a fresh one).
- **AC10** Restoring the same file a second time leaves the number of boards and worksheets unchanged, and notifies
  "Ajoutés : 0. Mis à jour : 0. Déjà à jour : {n}." — unit, `tests/unit/backup-storage.test.ts` with
  `fake-indexeddb`; e2e, `keptBoardCount` before and after.
- **AC11** For a board or worksheet of the same id: absent here, it is added; the file's changed later, it replaces
  the one here; the one here changed at the same time or later, it is left as it is. — unit,
  `tests/unit/backup.rules.test.ts` (`planRestore`).
- **AC12** A board or worksheet shown in another pane is left as it is whatever its date, and the notice adds "Ouverts
  à côté, non modifiés : {n}." — unit, `backup.rules.test.ts` and `launcher-app.test.ts`.
- **AC13** After a confirmed restore, the notice "Sauvegarde restaurée" gives the added, updated and unchanged counts,
  and the band's counts show the new totals at once. — unit, `launcher-app.test.ts`.
- **AC14** A write that fails during a restore leaves the database exactly as before (no board, worksheet or file
  added), and notifies the `unavailable` or `failed` text. — unit, `backup-storage.test.ts` with a failing database.
- **AC15** Backing up and restoring make no network request, and both work with the network off once the app is
  installed. — e2e, `backup.spec.ts` (`page.on('request')` records none during either; `context.setOffline(true)`
  after the service worker controls the page); manual, Wi-Fi off.
- **AC16** With "Deutsch" chosen, every text of the band, the dialog, the question and the notices is German, and the
  file is named `Whiteboard+ Sicherung <stamp>.wbplus`; a file saved in German restores in French. — unit,
  `launcher-app.test.ts` and `backup.test.ts`.

## Texts

Keys under `apps.launcher.backup` in `src/i18n/fr.ts` and `src/i18n/de.ts` (Swiss Standard German: "ss", never "ß").
`{device}` comes from `platformWords()`; `{boards}` and `{worksheets}` are the two counts below, already worded.

| Key                   | French                                                                                                                                                            | German                                                                                                                                                                             |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `heading`             | Sauvegarde                                                                                                                                                        | Sicherung                                                                                                                                                                          |
| `kept`                | Sur {device} : {boards} et {worksheets}. Gardez-en une copie sur une clé USB ou le disque de l’école.                                                             | Auf {device}: {boards} und {worksheets}. Bewahren Sie eine Kopie auf einem USB-Stick oder dem Laufwerk der Schule auf.                                                             |
| `none`                | Aucun tableau ni fiche sur {device} pour l’instant.                                                                                                               | Noch keine Tafel und kein Arbeitsblatt auf {device}.                                                                                                                               |
| `boards.one`          | {count} tableau                                                                                                                                                   | {count} Tafel                                                                                                                                                                      |
| `boards.other`        | {count} tableaux                                                                                                                                                  | {count} Tafeln                                                                                                                                                                     |
| `worksheets.one`      | {count} fiche                                                                                                                                                     | {count} Arbeitsblatt                                                                                                                                                               |
| `worksheets.other`    | {count} fiches                                                                                                                                                    | {count} Arbeitsblätter                                                                                                                                                             |
| `save`                | Sauvegarder                                                                                                                                                       | Sichern                                                                                                                                                                            |
| `saveHint`            | Enregistrer tous les tableaux et les fiches dans un fichier                                                                                                       | Alle Tafeln und Arbeitsblätter in einer Datei speichern                                                                                                                            |
| `restore`             | Restaurer                                                                                                                                                         | Wiederherstellen                                                                                                                                                                   |
| `restoreHint`         | Rouvrir les tableaux et les fiches d’une sauvegarde                                                                                                               | Tafeln und Arbeitsblätter aus einer Sicherung zurückholen                                                                                                                          |
| `dialogHeading`       | Sauvegarder les tableaux et les fiches                                                                                                                            | Tafeln und Arbeitsblätter sichern                                                                                                                                                  |
| `preparing`           | Préparation de la sauvegarde…                                                                                                                                     | Sicherung wird vorbereitet …                                                                                                                                                       |
| `ready`               | La sauvegarde contient {boards} et {worksheets} ({size} Mo). Enregistrez-la sur une clé USB ou le disque de l’école pour la retrouver sur un autre ordinateur.    | Die Sicherung enthält {boards} und {worksheets} ({size} MB). Speichern Sie sie auf einem USB-Stick oder dem Laufwerk der Schule, um sie auf einem anderen Computer wiederzufinden. |
| `saveFile`            | Enregistrer le fichier                                                                                                                                            | Datei speichern                                                                                                                                                                    |
| `close`               | Fermer                                                                                                                                                            | Schliessen                                                                                                                                                                         |
| `fileName`            | Whiteboard+ sauvegarde {stamp}                                                                                                                                    | Whiteboard+ Sicherung {stamp}                                                                                                                                                      |
| `fileType`            | Sauvegarde Whiteboard+                                                                                                                                            | Whiteboard+-Sicherung                                                                                                                                                              |
| `savedHeading`        | Sauvegarde enregistrée                                                                                                                                            | Sicherung gespeichert                                                                                                                                                              |
| `savedText`           | « {name} » est enregistrée.                                                                                                                                       | «{name}» ist gespeichert.                                                                                                                                                          |
| `downloadedText`      | « {name} » est dans les téléchargements. Copiez-la sur une clé USB ou le disque de l’école.                                                                       | «{name}» ist in den Downloads. Kopieren Sie sie auf einen USB-Stick oder das Laufwerk der Schule.                                                                                  |
| `readFailedHeading`   | Sauvegarde impossible                                                                                                                                             | Sichern nicht möglich                                                                                                                                                              |
| `readFailedText`      | Les tableaux de {device} n’ont pas pu être lus. Rechargez la page ({reload}), puis réessayez.                                                                     | Die Tafeln auf {device} konnten nicht gelesen werden. Laden Sie die Seite neu ({reload}) und versuchen Sie es erneut.                                                              |
| `question.heading`    | Restaurer cette sauvegarde ?                                                                                                                                      | Diese Sicherung wiederherstellen?                                                                                                                                                  |
| `question.text`       | Sauvegarde du {date} : {boards} et {worksheets}. Ce qui manque sur {device} est ajouté ; ce qui y est déjà garde sa version la plus récente. Rien n’est supprimé. | Sicherung vom {date}: {boards} und {worksheets}. Was auf {device} fehlt, wird hinzugefügt; was schon da ist, behält seine neueste Fassung. Nichts wird gelöscht.                   |
| `question.confirm`    | Restaurer                                                                                                                                                         | Wiederherstellen                                                                                                                                                                   |
| `question.cancel`     | Annuler                                                                                                                                                           | Abbrechen                                                                                                                                                                          |
| `restoredHeading`     | Sauvegarde restaurée                                                                                                                                              | Sicherung wiederhergestellt                                                                                                                                                        |
| `restoredText`        | Ajoutés : {added}. Mis à jour : {updated}. Déjà à jour : {unchanged}.                                                                                             | Hinzugefügt: {added}. Aktualisiert: {updated}. Bereits aktuell: {unchanged}.                                                                                                       |
| `restoredOpen`        | Ouverts à côté, non modifiés : {count}.                                                                                                                           | Daneben geöffnet, nicht geändert: {count}.                                                                                                                                         |
| `refused.heading`     | Sauvegarde non restaurée                                                                                                                                          | Sicherung nicht wiederhergestellt                                                                                                                                                  |
| `refused.notBackup`   | Ce fichier n’est pas une sauvegarde de Whiteboard+. Choisissez un fichier .wbplus.                                                                                | Diese Datei ist keine Whiteboard+-Sicherung. Wählen Sie eine .wbplus-Datei.                                                                                                        |
| `refused.damaged`     | Cette sauvegarde est endommagée : elle ne peut pas être lue. Rien n’a été ajouté.                                                                                 | Diese Sicherung ist beschädigt: Sie kann nicht gelesen werden. Es wurde nichts hinzugefügt.                                                                                        |
| `refused.newer`       | Cette sauvegarde vient d’une version plus récente de Whiteboard+. Mettez Whiteboard+ à jour, puis réessayez.                                                      | Diese Sicherung stammt aus einer neueren Version von Whiteboard+. Aktualisieren Sie Whiteboard+ und versuchen Sie es erneut.                                                       |
| `refused.unavailable` | Ce navigateur ne garde pas les tableaux sur {device}. Ouvrez Whiteboard+ hors navigation privée.                                                                  | Dieser Browser behält die Tafeln nicht auf {device}. Öffnen Sie Whiteboard+ nicht im privaten Fenster.                                                                             |
| `refused.failed`      | Rien n’a été restauré : {device} n’a pas pu l’enregistrer. Libérez de la place, puis réessayez.                                                                   | Nichts wurde wiederhergestellt: Auf {device} konnte sie nicht gespeichert werden. Schaffen Sie Platz und versuchen Sie es erneut.                                                  |

`{date}` is formatted as the boards' dates are (`formatBoardDate`). `{stamp}` is `fileStamp`. `{size}` is a whole
number. `{device}` is "ce Mac" in French and the dative "diesem Mac" in German, so each German text puts it after
"auf" or "von", as the app's other texts do. `{reload}` comes from `platformWords()` too.

## Tests

Seams, from the inside out:

- **`src/services/backup/backup.rules.ts`**, pure: `planRestore({ kept, backup, shown })` gives, per board and
  worksheet, `add`, `replace`, `keep` or `open`, and the counts of the notice. Unit: `tests/unit/backup.rules.test.ts`
  (AC11, AC12).
- **`src/services/backup/backup-file.ts`**: writes a backup as a `Blob` from the boards, worksheets and PDF files, and
  reads a `Blob` back into them, or into `notBackup`, `damaged` or `newer`. Every board and worksheet is checked as
  the settings are (`settings.guards.ts` style). Unit: `tests/unit/backup.test.ts` (AC6, AC7, AC16's file name).
- **A repository operation** beside the others in `src/services/storage/`: reading everything for a backup, and
  writing a restore plan in one transaction over `boards`, `worksheets` and `worksheetFiles`, as a `Stored` result.
  Unit with `fake-indexeddb`: `tests/unit/backup-storage.test.ts` (AC10, AC14), following
  `tests/unit/worksheet-storage.test.ts`.
- **The launcher's band and dialog**: `tests/unit/launcher-app.test.ts` (AC1–AC4, AC7, AC8, AC12, AC13, AC16), with
  the stores and the notifier faked as the other app tests do, and a fake `showSaveFilePicker`.
- **End to end**: `tests/e2e/backup.spec.ts`, in Chromium and WebKit: draw on a board, open `fixtures/worksheet.pdf`
  and write on page 2, back up (download event), restore in a fresh browser context through the file chooser, check
  the board's strokes (`strokeCounts`) and the worksheet's ink on page 2; restore again and check `keptBoardCount`;
  pick `fixtures/worksheet.pdf` in "Restaurer" and see the refusal; record requests during both, and run once with
  `context.setOffline(true)` (AC5, AC7, AC8, AC9, AC10, AC15).

Lines to add to `MANUAL-TESTS.md`, as a new section "9. Back up and restore" after "8. PDF worksheets" (the later
sections renumbered):

- [ ] On the apps, under the tiles: "Sauvegarde", "Sur ce Mac : N tableaux et M fiches.", "Sauvegarder" and
      "Restaurer", readable from the back of the room; split, in a narrow pane, the band wraps and nothing is cut.
- [ ] Chrome: "Sauvegarder", then "Enregistrer le fichier": the Mac's save window proposes `Whiteboard+ sauvegarde
      <date> <time>.wbplus`. Save it on a USB key: "Sauvegarde enregistrée". Again, then "Annuler" in the save window:
      the dialog stays, with no message.
- [ ] Safari: "Sauvegarder", then "Enregistrer le fichier": the file lands in Downloads with that name, and the
      message says so.
- [ ] Another Mac, or another browser profile with nothing kept: plug in the USB key, "Restaurer", pick the file:
      the question shows its date and counts. "Restaurer": the boards with their backgrounds and ink, the worksheets
      with their pages' ink and the page shown last, all back. "Restaurer" the same file again: "Ajoutés : 0".
- [ ] Draw on a restored board, back up on this Mac, restore that file on the first one: the board shows the new ink;
      restore the older file afterwards: the new ink stays.
- [ ] Split, a whiteboard beside the apps: restore a backup holding that board, newer: the board beside keeps its ink,
      and the message says "Ouverts à côté, non modifiés : 1".
- [ ] A backup with the scanned 10 MB worksheet and several others: it saves and restores within a few seconds each,
      the scan as sharp as before.
- [ ] Refused with a message, nothing added: a PDF, a photo, a backup cut short (a copy with its end removed).
- [ ] Wi-Fi off: back up and restore as above.
- [ ] Every step with one tap of a finger at the board, the system's save and open windows included.
- [ ] "Deutsch": "Sicherung", "Sichern", "Wiederherstellen", the file `Whiteboard+ Sicherung <date> <time>.wbplus`,
      the question and the messages in German.

## Out of scope

- Backing up or restoring a single board or worksheet, or choosing which ones to restore.
- Removing what is on this computer and is not in the backup (a "replace everything" restore).
- Keeping both versions when a board was changed on two computers: the one changed later wins.
- Encrypting the file or protecting it with a password.
- A reminder to back up, or the date of the last backup on the apps.
- Backing up the settings (panes, language, ink chosen, timers).
- Dropping a backup file onto the apps to restore it.
- A list of boards or worksheets already showing in the other pane refreshing itself after a restore: it shows the
  restored items the next time it shows.
- Backing up on a schedule, or to a folder chosen once (the File System Access API's kept handles).
