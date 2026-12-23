# Take the work out: whiteboard picture and worksheet PDF

Roadmap item R2. Branch `feature/whiteboard-picture-and-worksheet-pdf`, from `master`.

## Problem

"On the shared screen and on a worksheet's page, 'Enregistrer' gives me a picture. On the whiteboard, where I write
the most, there is no 'Enregistrer' at all: when the lesson is over, the board stays in Chrome, and I cannot put it in
the class's notebook, print it for a pupil who was absent, or send it to the parents. And on a worksheet I corrected
with the class, I can only save one page at a time as a picture: I want the whole worksheet back as a PDF, every page
with what we wrote on it, to print it or send it home."

## Solution

### On the whiteboard: "Enregistrer"

1. The dock, while it draws on a whiteboard, shows "Enregistrer" (its download icon and its name) at the end of its
   grey zone, after "Géométrie", as it does over the shared screen. There is no "Figer": a board has no picture to
   freeze.
2. On a board with no stroke, "Enregistrer" is greyed: a picture of an empty page is nothing to take out. It turns
   on with the first stroke, and greys again after "Tout effacer".
3. One tap on "Enregistrer": a PNG of the whole board lands in the browser's downloads at once, named as every
   picture the app saves, `Whiteboard+ 2026-12-21 14.30.png`. Nothing opens, nothing is asked; the browser's own
   download indicator shows it, as it does for the shared screen's picture today.

What the picture holds, decided here:

- **The whole board, not the view.** The picture starts at the top left corner of the board's first screen, or 40 board
  pixels before the ink where it goes farther up or left, and reaches the farthest ink to the right and down, plus a margin of 40 board pixels (one
  of the board's centimetres) so no stroke touches its edge. It is never smaller than 1280 × 800 board pixels: the
  frame the board's picture in "Tableaux" already uses, so a little writing in the corner sits on a page of the
  board's shape. The zoom and where the view was slid change nothing.
- **Sharp enough to print.** 2 picture pixels for each board pixel, whatever screen the window is on: a board shown
  over HDMI at density 1 would otherwise give a blurred print. A very large board is made smaller, in the same
  proportions, so the picture never holds more than 16 000 000 pixels, the most a canvas holds in Safari (the limit
  the worksheets' pages already keep to).
- **As the board shows it.** The board's paper colour (the warm off-white of the theme, `#f6f4ef`) as its ground, never
  transparent (a transparent PNG shows black in some viewers and printers); the background chosen (dots, lines 1P–2P,
  lines, squares, staves) drawn over its whole extent, as at 100 %; the strokes over it, the highlighter translucent as
  on the board.
- **Not in it:** the set square (it lies over the ink, never in it, and is already in no board's picture and in no
  PNG), the cover ("Rideau"), the pane's header, the dock.
- **Within the tap.** The picture is drawn and downloaded within the tap, as the shared screen's is: Safari downloads
  only from within the tap that asked.
- **Also when the Mac failed to keep the board.** The picture is made from the ink in the pane, not from the database:
  it is then the one way left to keep it.

### On a worksheet: "Enregistrer" offers the page or the whole worksheet

1. The dock, on a worksheet, shows "Enregistrer" as today.
2. One tap on it opens a dialog, "Enregistrer « Fiche maths CE1 »" (the worksheet's name as the header shows it),
   with two large choices, each a button as big as a finger with a line under its name, and "Fermer":
   - **"Cette page en image"** — "La page 2 avec ce qui est écrit dessus, en PNG."
   - **"Toute la fiche en PDF"** — "Chaque page avec ce qui est écrit dessus, à imprimer ou à envoyer aux familles."
3. As the dialog opens, the PDF starts being prepared: "Toute la fiche en PDF" is greyed, and its line says
   "Préparation du PDF…". Once ready (a few seconds for a scanned worksheet of 10 MB), it turns on and its line comes
   back.
4. **"Cette page en image"**: the PNG of the page shown, exactly as "Enregistrer" saves it today (the whole page at its
   width in the pane times the screen's density, whatever the zoom, with its ink, named `Whiteboard+ <date>
   <time>.png`), within that tap. The dialog closes.
5. **"Toute la fiche en PDF"**, once ready:
   - **Chrome** (the browser has a save window, `showSaveFilePicker`): the Mac's save window opens on the name
     `Fiche maths CE1 annotée 2026-12-21 14.30.pdf`, a PDF document, so the teacher picks the USB key, the school's
     drive or the desktop right there. Once written, the dialog closes and a notice "PDF enregistré" says "« Fiche
     maths CE1 annotée 2026-12-21 14.30.pdf » est enregistré.". Cancelled in the save window: the dialog stays as it
     was, nothing is said. Written nowhere (the USB key pulled out, the drive full): a warning "PDF non enregistré"
     says "Il n’a pas pu être écrit à cet endroit. Réessayez, ou choisissez un autre endroit.", and the dialog stays,
     ready, to try again. If the browser refuses to open its save window at all, the PDF downloads instead, as in
     Safari.
   - **Safari** (no save window): the PDF downloads at once, within that tap: that is why it is prepared as the dialog
     opens, before the tap. The dialog closes and the notice "PDF enregistré" says "« … » est dans les
     téléchargements.".
6. **"Fermer"**, or Escape, closes the dialog at any time: a PDF being prepared is dropped, nothing is saved.
7. If the PDF cannot be prepared (the PDF library did not load, the file cannot be read), the line under "Toute la
   fiche en PDF" says "Le PDF n’a pas pu être préparé. Rechargez la page (Cmd-R), puis réessayez." and the button
   stays greyed; "Cette page en image" still works.

What the PDF holds, decided here:

- **Every page of the worksheet, as in its file, under the ink.** The pages are the file's own, not pictures of them:
  their text stays as sharp as the original when printed, and can still be selected and searched; their size and
  order are unchanged. Only the ink is added, over each page's content.
- **Each page's own ink, where it was drawn**, in its colours and widths, the highlighter translucent so the printed
  words show through it, as on the board. A page with no ink is as in the file. A page turned in its file (a landscape
  scan saved with a rotation) or whose visible part does not start at its corner gets its ink on the same words as on
  the board.
- **The ink as it shows when the dialog opens**: the page shown's last stroke included, written or not, and also when
  the Mac failed to keep the worksheet (the file is then read from the worksheet open in the pane, not from the
  database). Drawing is not possible while the dialog is open.
- **A worksheet with no ink at all** may be saved too: the PDF is then its pages as they came, which gives back a file
  the teacher no longer has.
- **The ink is part of the pages.** Opened again in Whiteboard+ ("Ouvrir une fiche PDF"), the saved PDF is a new
  worksheet whose earlier ink is printed on its pages: it can be written over, not erased. That is what "take the work
  out" means; the worksheet itself, with its ink still editable, stays in the list.
- **The file's name**: the worksheet's name as its header shows it (without ".pdf"), then "annotée" ("mit Notizen" in
  German) and the date and time as every saved file has them, then ".pdf". Any character a file name cannot hold
  (`/ \ : * ? " < > |`) becomes "-".
- **Why a dialog and not one tap**: the PDF needs the worksheet's file and every page's ink written into a new file,
  which takes longer than a tap lasts, and Safari downloads only within the tap that asked. Preparing it as the dialog
  opens keeps it to two taps for either choice, each one tap of one finger, with no wait after the second.

### Unchanged

The shared screen's "Figer" and "Enregistrer" stay as they are: one tap saves the frame and its ink as a PNG.

### The product's rules

- **Private.** The picture and the PDF are made in the browser and go only where the teacher saves them: the
  downloads, or the place picked in the save window. No request leaves the computer while they are made or saved.
- **Offline.** What writes the PDF is part of the app and precached with it, as the PDF reader is: with no network,
  both saves work.
- **One tap.** Whiteboard: one tap. Worksheet: one tap to open the dialog, one tap on a choice. No hover, double tap,
  long press or second finger.
- **Read from the back of the room.** The dialog's heading, choices and lines are at the board's sizes, as the app's
  other dialogs; its two choices are as big as a finger. The dock's "Enregistrer" follows the dock's rules on a narrow
  screen (its icon alone, named by its hint).
- **Two languages.** Every new text below, in French and German. Neither the downloads ("Téléchargements" /
  "Downloads") nor the save window change with the system, so no new platform word is needed; the existing
  `{reload}` is.
- **The teacher's Mac.** Chrome gets the save window; Safari, which has none, the download. Both are checked by hand
  on the board.

## User stories

1. As a teacher, I want to save the whole whiteboard as a picture with one tap, so that I can print it, put it in the
   class's notebook or send it to the parents.
2. As a teacher, I want the picture to hold the whole board, whatever part of it is in view and however it is
   zoomed, so that nothing written off-screen is lost.
3. As a teacher, I want the picture sharp and on the board's own paper and lines, so that it prints as the class saw
   it.
4. As a teacher, I want to save a worksheet whole, as a PDF with what was written on every page, so that I can print
   it or send it home.
5. As a teacher, I want the printed text of that PDF as sharp as the original, so that the copies read well.
6. As a teacher, I want to still save the page shown as a picture, so that I can paste one corrected exercise into a
   slide.
7. As a teacher using Chrome, I want to choose where the PDF goes, so that it lands on my USB key or the school's
   drive at once.
8. As a teacher using Safari, I want the PDF in my downloads with one tap, so that Safari's limits cost me nothing.
9. As a pupil who was absent, I want the board and the worksheet of the lesson I missed, so that I can catch up.
10. As a teacher with no network in the classroom, I want both saves to work offline, so that the lesson does not
    depend on the Wi-Fi.

## Acceptance criteria

The whiteboard's picture:

- **AC1** — On a whiteboard, the dock shows "Enregistrer" after "Géométrie", and no "Figer". Checked by a unit test in
  `tests/unit/dock.test.ts` (a target state of a whiteboard) and one in `tests/unit/whiteboard-app.test.ts`.
- **AC2** — On a whiteboard with no stroke, "Enregistrer" is greyed; it turns on once a stroke is drawn, and greys again
  after "Tout effacer". Checked by unit tests in `tests/unit/dock.test.ts` and `tests/unit/whiteboard-app.test.ts`.
- **AC3** — One tap on "Enregistrer" on a whiteboard downloads one PNG named `Whiteboard+ <YYYY-MM-DD HH.MM>.png`,
  before the tap's handler returns. Checked by a unit test in `tests/unit/whiteboard-app.test.ts` (the download made
  synchronously within `run('save')`, its name with a fixed date), and an end-to-end test in `tests/e2e/smoke.spec.ts`
  (the `download` event and its name) in Chromium and WebKit.
- **AC4** — The picture spans from the first screen's top left corner, or 40 board pixels before ink farther up or left,
  to its farthest ink right and down plus 40 board pixels,
  and is never smaller than 1280 × 800 board pixels, whatever the zoom and the view's place. Checked by a unit test of
  the pure rule that frames the picture (no ink: 1280 × 800; ink reaching 1500 × 900: 1540 × 940; a thick stroke's
  half-width counted), and by a unit test in `tests/unit/whiteboard-app.test.ts` that saves the same board at 100 % and
  zoomed in and slid, and gets two pictures of the same size.
- **AC5** — The picture has 2 pixels per board pixel, lowered for a large board so it never exceeds 16 000 000 pixels,
  its proportions kept. Checked by a unit test of the same rule (1280 × 800 gives 2560 × 1600; ink reaching 3000 × 2000
  gives at most 16 000 000 pixels in the same proportions), and by the end-to-end test of AC3, which reads the
  downloaded PNG's width and height: 2560 × 1600 for a small drawing.
- **AC6** — The picture's ground is the board's paper colour, not transparent; the background chosen shows over the
  whole picture; the strokes show over it in their colours. Checked by an end-to-end test in `tests/e2e/smoke.spec.ts`:
  on "Lignes", a red stroke drawn, the PNG downloaded and read back in the page, a corner pixel is `#f6f4ef` and opaque,
  a pixel on a line has the line's grey, and a pixel on the stroke is red.
- **AC7** — The set square is not in the picture. Checked by the end-to-end test of AC6, with the set square shown over
  part of the board: the pixels where it lies are the paper's and the lines', as without it.
- **AC8** — The picture saves also when the Mac failed to keep the board. Checked by a unit test in
  `tests/unit/whiteboard-app.test.ts` with the boards' `save` failing: the download is still made, with the stroke.

The worksheet's dialog:

- **AC9** — On a worksheet, a tap on "Enregistrer" opens a dialog headed "Enregistrer « <name> »" with "Cette page en
  image", "Toute la fiche en PDF" and "Fermer", and downloads nothing by itself. Checked by a unit test in
  `tests/unit/pdf-app.test.ts`.
- **AC10** — "Cette page en image" downloads, within that tap, the same PNG "Enregistrer" saved before this change (the
  whole page at its fitted width times the density, whatever the zoom, with its ink, named `Whiteboard+ <stamp>.png`),
  and closes the dialog. Checked by the existing unit test of the page's PNG in `tests/unit/pdf-app.test.ts`, moved to go
  through the dialog.
- **AC11** — While the PDF is prepared, "Toute la fiche en PDF" is greyed and its line says "Préparation du PDF…"; once
  ready, it is enabled and its line says "Chaque page avec ce qui est écrit dessus…". Checked by a unit test in
  `tests/unit/pdf-app.test.ts` with a preparation held until the test lets it finish.
- **AC12** — With a save window (`showSaveFilePicker`), a tap on "Toute la fiche en PDF" opens it on the name
  `<name> annotée <stamp>.pdf` for a PDF; once written, the dialog closes and the notice "PDF enregistré" says "«
  <file> » est enregistré.". Checked by a unit test in `tests/unit/pdf-app.test.ts` with a fake save window that records
  the name, the type and the bytes written (they start with `%PDF-`).
- **AC13** — Cancelled in the save window, the dialog stays as it was and nothing is said. Checked by a unit test with
  the fake save window rejecting with an `AbortError`.
- **AC14** — Writing to the place picked fails: the warning "PDF non enregistré" shows, and the dialog stays open with
  "Toute la fiche en PDF" enabled. Checked by a unit test with the fake save window's writer failing.
- **AC15** — Without a save window (Safari), or when the browser refuses to open it (any error but `AbortError`), the
  tap downloads the PDF before its handler returns, the dialog closes, and the notice says "« <file> » est dans les
  téléchargements.". Checked by unit tests in `tests/unit/pdf-app.test.ts` (no `showSaveFilePicker`; one that throws a
  `SecurityError`), and the end-to-end test of AC16 in WebKit and in Chromium with `showSaveFilePicker` removed.
- **AC16** — The PDF has every page of the worksheet, in order, at the same sizes, their text unchanged and still
  readable as text. Checked by an end-to-end test in `tests/e2e/pdf.spec.ts`: the four-page fixture saved as PDF, the
  downloaded file opened with pdf.js in the test, 4 pages of the fixture's sizes, page 2's text holding "Fiche 2 / 4".
- **AC17** — Each page carries its own ink, where it was drawn, in its colour; a page with no ink carries none. Checked
  by the same end-to-end test: a red stroke on page 2 only, the saved PDF opened again in Whiteboard+, page 2's canvas
  has red pixels where the stroke was drawn and page 1's has none.
- **AC18** — Highlighter strokes are translucent in the PDF, at the opacity they have on the board. Checked by a unit
  test of the module that writes the ink into the PDF (a highlighter stroke is drawn with the highlighter's opacity, a
  pen stroke opaque), and a line of `MANUAL-TESTS.md`.
- **AC19** — On a page turned in its file, or whose visible part does not start at its corner, the ink lands where it
  was drawn on the page. Checked by a unit test of the pure rule that turns a point of the ink (PDF points, as the page
  shows) into the page's own coordinates, for rotations of 0, 90, 180 and 270 degrees and a shifted visible box, and a
  line of `MANUAL-TESTS.md` with a landscape scan.
- **AC20** — The PDF holds the ink as it shows when the dialog opens: the page shown's last stroke, also when the Mac
  failed to keep the worksheet. Checked by a unit test in `tests/unit/pdf-app.test.ts` with the worksheets' `save`
  failing, a stroke drawn, then the PDF saved: the ink given to the PDF holds it.
- **AC21** — If the PDF cannot be prepared, the line under "Toute la fiche en PDF" says "Le PDF n’a pas pu être préparé.
  Rechargez la page (<reload>), puis réessayez.", the button stays greyed, and "Cette page en image" still works.
  Checked by a unit test with the preparation failing.
- **AC22** — "Fermer" or Escape closes the dialog at any time, a preparation under way included, and nothing is saved.
  Checked by a unit test in `tests/unit/pdf-app.test.ts`.
- **AC23** — The PDF's name is the worksheet's name without ".pdf", each of `/ \ : * ? " < > |` replaced by "-", then
  "annotée" (German: "mit Notizen") and the stamp, then ".pdf". Checked by a unit test of the pure rule, in both
  languages (`Maths: 3/4.pdf` gives `Maths- 3-4 annotée 2026-12-21 14.30.pdf`).

The product's rules:

- **AC24** — With no network, once the app has been opened online, both the whiteboard's picture and the worksheet's PDF
  save. Checked by an end-to-end test in `tests/e2e/pdf.spec.ts` beside the existing offline one (the service worker in
  control, the context offline, the PDF downloaded) and the line of `MANUAL-TESTS.md` section 12.
- **AC25** — No request leaves the page while the picture or the PDF is made and saved. Checked by the end-to-end tests
  of AC3 and AC16, which record the page's requests from the tap on "Enregistrer" to the download: there are none.
- **AC26** — The dialog and its notices exist in German: "„<name>“ speichern", "Diese Seite als Bild", "Ganzes
  Arbeitsblatt als PDF", "PDF wird vorbereitet …", "PDF gespeichert". Checked by a unit test in
  `tests/unit/pdf-app.test.ts` with the language set to German, and the type check of `src/i18n/de.ts` against
  `src/i18n/fr.ts`.
- **AC27** — On the board, in Chrome and in Safari, the whiteboard's picture and the worksheet's PDF save with one tap of
  one finger each (after the dialog's), the dialog reads from the back of the room, and Safari downloads the PDF rather
  than opening it. Checked by the lines added to `MANUAL-TESTS.md` below.

## Texts

The dock's "Enregistrer" on the whiteboard reuses `ink.save` ("Enregistrer" / "Speichern"), and the picture's name
reuses `ink.fileName` ("Whiteboard+ {stamp}"). The new texts belong to the worksheets, under `apps.pdf.export`:

| Key                  | French                                                                             | German                                                                                                        |
| -------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `heading`            | Enregistrer « {name} »                                                             | „{name}“ speichern                                                                                            |
| `page`               | Cette page en image                                                                | Diese Seite als Bild                                                                                          |
| `pageHint`           | La page {page} avec ce qui est écrit dessus, en PNG.                               | Seite {page} mit allem, was darauf geschrieben ist, als PNG.                                                  |
| `document`           | Toute la fiche en PDF                                                              | Ganzes Arbeitsblatt als PDF                                                                                   |
| `documentHint`       | Chaque page avec ce qui est écrit dessus, à imprimer ou à envoyer aux familles.    | Jede Seite mit allem, was darauf geschrieben ist, zum Drucken oder für die Eltern.                            |
| `preparing`          | Préparation du PDF…                                                                | PDF wird vorbereitet …                                                                                        |
| `prepareFailed`      | Le PDF n’a pas pu être préparé. Rechargez la page ({reload}), puis réessayez.      | Das PDF konnte nicht vorbereitet werden. Laden Sie die Seite neu ({reload}) und versuchen Sie es noch einmal. |
| `close`              | Fermer                                                                             | Schliessen                                                                                                    |
| `fileName`           | {name} annotée {stamp}                                                             | {name} mit Notizen {stamp}                                                                                    |
| `fileType`           | Document PDF                                                                       | PDF-Dokument                                                                                                  |
| `savedHeading`       | PDF enregistré                                                                     | PDF gespeichert                                                                                               |
| `savedText`          | « {file} » est enregistré.                                                         | „{file}“ ist gespeichert.                                                                                     |
| `downloadedText`     | « {file} » est dans les téléchargements.                                           | „{file}“ ist im Ordner „Downloads“.                                                                           |
| `writeFailedHeading` | PDF non enregistré                                                                 | PDF nicht gespeichert                                                                                         |
| `writeFailedText`    | Il n’a pas pu être écrit à cet endroit. Réessayez, ou choisissez un autre endroit. | Es konnte dort nicht geschrieben werden. Versuchen Sie es noch einmal oder wählen Sie einen anderen Ort.      |

`{name}` is the worksheet's name as its header shows it, `{page}` the page shown, `{stamp}` the date and time of
`fileStamp`, `{file}` the full file name, `.pdf` included, and `{reload}` the platform word. German is Swiss Standard
German, "ss" never "ß", as the rest of `src/i18n/de.ts`.

## Tests

Seams, all existing but the two pure rules and the PDF writer:

- `tests/unit/dock.test.ts`: the save button for a whiteboard's state, greyed on an empty board (AC1, AC2).
- `tests/unit/whiteboard-app.test.ts`: `runInk('save')` with `downloadCanvas` mocked as `tests/unit/pdf-app.test.ts`
  does, the board zoomed and slid, the storage failing (AC1–AC4, AC8).
- A unit test of the rule that frames the board's picture (size and scale from the strokes), beside
  `tests/unit/ink-geometry.test.ts` (AC4, AC5).
- `tests/unit/pdf-app.test.ts`: the dialog, its two choices, a held and a failing preparation, a fake
  `showSaveFilePicker` (recording, cancelling, failing to write, refusing), none at all, German (AC9–AC15, AC20–AC22,
  AC26).
- A unit test of the module that writes ink into a PDF: opacity per tool, and the pure rule from a page's shown
  coordinates to its own for each rotation and a shifted box (AC18, AC19).
- A unit test of the PDF's file name rule (AC23).
- `tests/e2e/smoke.spec.ts`: the whiteboard's picture downloaded, its name, its size and its pixels, the set square
  left out, no request (AC3, AC5–AC7, AC25).
- `tests/e2e/pdf.spec.ts`: the PDF downloaded (WebKit, and Chromium with `showSaveFilePicker` removed by an init
  script), read with pdf.js in the test, then opened again in the app; offline; no request (AC15–AC17, AC24, AC25).

Lines to add to `MANUAL-TESTS.md`:

In **4. Drawing**, after the set square's lines:

- [ ] Whiteboard: the dock shows "Enregistrer" after "Géométrie", greyed on an empty board. Draw across the whole board,
      zoom in to 200 % and slide to a corner, then "Enregistrer": a PNG lands in Downloads at once, named
      `Whiteboard+ <date> <time>.png`. Open it: the whole board, all the ink, on the board's
      off-white paper and its background, sharp; no set square, even shown.
- [ ] Print that PNG on the school's printer: the writing and the lines read as on the board.
- [ ] At 1920 pixels, the dock with "Enregistrer" on the whiteboard stays on one row; on the MacBook's screen, it shows
      its icon alone. The same in German ("Speichern").

In **8. PDF worksheets**, replacing the line of "Enregistrer":

- [ ] "Enregistrer" in the dock on a worksheet: the dialog "Enregistrer « … »" opens, readable from the back of the
      room, "Toute la fiche en PDF" greyed with "Préparation du PDF…" for a moment, then on. "Cette page en image": a
      PNG of the page shown with its ink lands in Downloads, the whole page, even zoomed in; the dialog closes.
- [ ] Chrome: write on pages 1 and 3 of the scanned 10 MB worksheet, with the pen and the highlighter, then
      "Enregistrer" → "Toute la fiche en PDF": the PDF is ready within 10 seconds; the Mac's save window opens on
      "<name> annotée <date> <time>.pdf"; pick a USB key. "PDF enregistré" shows. Open the file in Preview: every
      page, the ink on pages 1 and 3 on the same words, the highlighted words showing through, page 2 as in the file.
- [ ] Print that PDF: the worksheet exported from Word or Pages prints its text as sharp as the original, the ink over
      it; in Preview, its text can still be selected.
- [ ] Cancel the save window: the dialog stays, nothing is said. Pull the USB key out while it writes: "PDF non
      enregistré", and the dialog stays to try again.
- [ ] A landscape worksheet scanned sideways (a page turned in its file): write on it, save it as PDF, open it in
      Preview: the ink is on the same words.
- [ ] Safari: "Toute la fiche en PDF" downloads the PDF at once into Downloads (Safari does not open it in a tab), and
      "« … » est dans les téléchargements." shows. The whiteboard's "Enregistrer" downloads its PNG too.
- [ ] "Deutsch": "„…“ speichern", "Diese Seite als Bild", "Ganzes Arbeitsblatt als PDF", "PDF gespeichert".

In **10. Without internet**, in the line of what works offline:

- [ ] … and saves the whiteboard as a picture and a worksheet as a PDF.

## Out of scope

- The whiteboard as a PDF, and several boards in one file: the picture is what a board needs to be printed or sent.
- Choosing the part of the board, or the picture's size: the whole board, always.
- Printing from the app (`window.print`), and sending by mail or AirDrop from the app: the file is saved, the teacher
  prints or sends it with the Mac's own tools.
- Every page of a worksheet as pictures, and the PDF of a few pages only.
- Ink in the saved PDF that can be erased once opened again in Whiteboard+ (the ink is printed on its pages), and the
  PDF's own annotations (comments, form fields filled in).
- A notice after a picture is saved: as for the shared screen's today, the browser's download indicator says it.
- Sharing one way of saving a file (save window or downloads) with the backup of R1, on its own branch: whichever
  lands second reuses the other's.
- The shared screen's "Enregistrer", unchanged.
