# Document camera

Roadmap item R3. Branch `feature/document-camera`, from `master`.

## Problem

"Every board maker gives its teachers a visualiser: I put a pupil's exercise book, a page of the reading book or a
real leaf under the camera, and the whole class sees it on the board. With Whiteboard+ I can share a window, open a
board or a PDF, but not show a sheet that is on my desk. I have a document camera plugged into the Mac, and the Mac has
its own camera too: I want to see the sheet on the board, go from one camera to the other, stop the picture while I
take the sheet back, circle the mistakes on it as I do over the shared screen, and keep that picture for the class's
notebook."

## Solution

### A new app: "Visualiseur"

1. The apps show a new tile, "Visualiseur", with a camera icon and the line "Montrer une feuille sous la caméra et
   écrire dessus.", after "Écran partagé" and before "Minuteur". One tap opens it in that pane, as every app.
2. The app opens with its camera off: a large camera icon, "Caméra éteinte", the line "Posez une feuille sous la
   caméra de documents branchée à ce Mac, ou sous sa caméra intégrée.", and one large button, "Allumer la caméra". The
   pane keeps its own header, "Visualiseur", as the whiteboard's does.

   Decided here: **the camera turns on only from a tap on that button**, never by itself. A camera at the front of a
   class films people as well as sheets; the teacher turns it on on purpose. That is also how the shared screen
   behaves: after a reload, a pane that showed the camera shows "Allumer la caméra" again, and the camera stays off
   until it is tapped.
3. One tap on "Allumer la caméra": while the camera starts, the button is greyed and the pane says "Démarrage de la
   caméra…". The first time, the browser asks whether Whiteboard+ may use the camera; once allowed, it does not ask
   again in Chrome. Then the camera's picture fills the pane, whole, in its proportions, centred on the dark ground the
   shared screen has around its picture. The camera's light (the Mac's green light, or the document camera's own) is
   on.
4. The pane's header shows the camera's name beside "Visualiseur": "IPEVO V4K", "FaceTime HD Camera". The name is the
   one the browser gives, without the USB numbers Chrome adds in brackets ("IPEVO V4K (1778:d002)" shows "IPEVO V4K").
   A camera the browser gives no name to is "Caméra 1", "Caméra 2"… by its place in the browser's list.

What the picture is, decided here:

- **As the camera sees it**, never mirrored: a sheet's writing reads the right way round, whichever camera shows it.
- **Up to the board's own width.** The camera is asked for a picture of 1920 × 1080 pixels, the board's own size; a
  camera that cannot gives the nearest it has. That is sharp on the board, and light enough for the Mac to draw ink over
  it with no lag.
- **No sound.** The microphone is never asked for, and never on.

### Another camera

1. When two cameras or more are plugged into the Mac (the document camera and the Mac's own, or an iPhone used as a
   camera), the header shows "Autre caméra" (its camera-switch icon and its name) as the pane's action. With one camera,
   it does not show. Plugging a second camera in while the app shows makes it appear; unplugging it makes it go.
2. One tap on "Autre caméra" shows the next camera, in the order the browser lists them, back to the first after the
   last. No list to choose from: with the two cameras a classroom has, one tap is the whole choice.
3. The picture shown stays until the next camera's arrives: the pane never goes black between the two. Its old camera
   then turns off.
4. With ink on the picture (or a frozen picture), "Autre caméra" first asks "Effacer le dessin ?", as "Autre fenêtre"
   does over the shared screen: the ink was drawn on the other camera's picture. "Garder le dessin" changes nothing;
   "Effacer le dessin" switches, and the ink and the frozen picture go once the other camera shows.
5. If the next camera cannot start (another application holds it, it was just unplugged), the camera shown stays, with
   its ink, and a warning says "L’autre caméra n’a pas démarré" — "« <name> » n’a pas pu s’allumer. La caméra montrée
   reste.".
6. **The camera chosen is kept** for the next lesson: "Allumer la caméra" starts the camera last shown by "Autre
   caméra", if it is plugged in; otherwise the browser's own first choice. The teacher who plugs in the document camera
   chooses it once.

### The same ink as over the shared screen

1. While the camera's picture shows, the pane's ink is on: the dock shows its drawing tools in its grey zone, named
   "Visualiseur", with the tools, colours, widths, undo, redo, "Tout effacer", "Figer" and "Enregistrer", as over the
   shared screen while it draws. There is no "Dessiner" to tap first: in this app, the picture is there to be written
   on, as a board's page is. There is no zoom, no "Fond" and no "Géométrie", as over the shared screen.
2. The ink is in the picture's own pixels, as over the shared screen: it stays on the word it circles when the pane is
   split, the divider moved, or the window moved between the MacBook's screen and the board.
3. **"Figer"** keeps the picture as it is now under the ink, while the camera goes on: the teacher takes the sheet back,
   or puts the next one under the camera, and the class still sees and writes on the frozen one. "Reprendre" shows the
   camera's picture again, with the ink.
4. **"Enregistrer"** saves the picture (frozen, or as it is at the tap) and its ink as one PNG, at the camera's own
   size, named as every picture the app saves, `Whiteboard+ 2026-12-21 14.30.png`, in the browser's downloads, within
   the tap (Safari downloads only from within the tap that asked). The shared screen's "Enregistrer" does exactly this
   today.
5. The ink is not kept: as over the shared screen, a reload, another app in the pane or a closed pane loses it, and
   "Enregistrer" is the way to keep it. Closing the pane or opening another app in it with ink (or a frozen picture)
   asks "Effacer le dessin ?" first, as for any pane with ink.
6. The cover ("Rideau") covers the camera's pane under its header, as it covers a whiteboard.

### When the camera turns off

- **Closing the pane, or opening another app in it, turns the camera off**: its light goes out at once. So does
  reloading or closing the page.
- **Two panes may each show a camera**, the same one or two different ones (the sheet beside the Mac's view of a model
  on the desk). Each pane has its own camera, its own ink, its own "Autre caméra"; closing one leaves the other on.
- **The camera stops by itself** (its cable pulled out, macOS or another application taking it):
  - with no frozen picture, the pane says "La caméra s’est arrêtée" — "Elle a été débranchée ou prise par une autre
    application. Rallumez-la pour revoir la feuille." with the button "Rallumer la caméra". The dock has no ink to
    drive there. The ink is kept: once the camera is on again, it shows again over the picture;
  - with a frozen picture, the frozen picture and its ink stay, and "Enregistrer" still saves them; the header says
    "Caméra arrêtée". "Reprendre" then shows "La caméra s’est arrêtée" and its button.

### When the camera does not start

The pane says why, in place of "Caméra éteinte", with "Réessayer" to ask again with one tap:

- **Refused** (the browser's question refused or closed, the camera blocked for this site, or macOS not letting the
  browser use the camera): "La caméra n’a pas démarré" — "Touchez « Réessayer », puis acceptez quand le navigateur
  demande la caméra. S’il ne demande plus rien, autorisez la caméra dans les réglages du navigateur pour ce site.". On
  the Mac only, under it, the three steps of macOS's own permission, as the shared screen gives them for its own:
  "Si macOS bloque la caméra, autorisez le navigateur :", "Ouvrez Réglages Système → Confidentialité et sécurité →
  Caméra.", "Activez votre navigateur dans la liste.", "Quittez le navigateur, puis rouvrez-le.".
- **No camera**: "Aucune caméra trouvée" — "Branchez une caméra à ce Mac, puis touchez « Réessayer ».".
- **Already in use**: "La caméra est déjà utilisée" — "Une autre application s’en sert. Fermez-la, puis touchez
  « Réessayer ».".
- **A browser with no camera at all**: "Ce navigateur n’utilise pas de caméra" — "Ouvrez Whiteboard+ dans Chrome ou
  Safari, à jour.", with no "Réessayer".
- **Anything else**: "La caméra n’a pas démarré" — "Le navigateur n’a pas pu l’allumer. Réessayez ; si cela se
  répète, quittez et rouvrez le navigateur.".

### Unchanged

The shared screen, its "Dessiner", "Figer" and "Enregistrer", the whiteboard and the worksheets stay as they are.

### The product's rules

- **Private.** The camera's picture is shown in the pane and goes nowhere: no request leaves the computer, nothing is
  recorded, and neither the picture nor its ink is kept in the browser. A PNG exists only once the teacher taps
  "Enregistrer", in the downloads. The one thing kept is which camera was chosen last: the id the browser gives that
  camera for Whiteboard+ alone, in IndexedDB, with the other settings. The microphone is never asked for. The camera
  turns on only from a tap, and off with its pane.
- **Offline.** The app is part of the build and precached with it; a camera needs no network. With no network, it
  turns on, switches, freezes, draws and saves as online.
- **One tap.** "Allumer la caméra", "Autre caméra", "Figer", "Enregistrer", "Réessayer": one tap of one finger each.
  The ink is one finger, as everywhere. No hover, double tap, long press or second finger.
- **Read from the back of the room.** The camera's picture as large as the pane holds it; the off, stopped and refused
  states at the size of the shared screen's "Aucun écran partagé", their button large; the header's "Autre caméra"
  follows the header's rules on a narrow pane (its icon alone, named by its hint).
- **Two languages.** Every new text below, in French and German. The texts that name the computer use the existing
  `{device}` and `{browsers}` platform words; macOS's steps show on the Mac only, as the shared screen's do. No new
  platform word.
- **The teacher's Mac.** Chrome first: it asks for the camera once, then remembers. Safari asks again at each visit
  unless the teacher allows Whiteboard+ for good in its settings; both are checked by hand on the board, with a document
  camera over USB and the Mac's own.

## User stories

1. As a teacher, I want to show a sheet from my desk on the board with one tap, so that the whole class sees the
   exercise book, the book or the object I am talking about.
2. As a teacher, I want the camera to turn on only when I tap, and off when I close it, so that I never film the class
   without meaning to.
3. As a teacher, I want to go from the document camera to the Mac's own with one tap, and have the app remember the one
   I use, so that the next lesson starts on the right camera.
4. As a teacher, I want to freeze the picture, so that I can take the sheet back, or put the next one under the
   camera, while the class still sees the first.
5. As a teacher, I want to write on the camera's picture with the same tools as over the shared screen, so that I
   circle a pupil's mistake and correct it in front of everyone.
6. As a teacher, I want to save the picture with what I wrote as a PNG, so that I keep the correction for the class's
   notebook or for the parents.
7. As a teacher, I want the app to tell me, in my words, why the camera does not start and what to do, so that I do
   not lose the lesson to a setting.
8. As a pupil, I want to see my own work on the board, sharp and the right way round, so that I can follow the
   correction from my seat at the back.
9. As a teacher with no network in the classroom, I want the visualiser to work offline, so that it does not depend on
   the Wi-Fi.

## Acceptance criteria

The app:

- **AC1** — The apps show "Visualiseur" with its camera icon and "Montrer une feuille sous la caméra et écrire
  dessus.", after "Écran partagé" and before "Minuteur"; a tap opens it in that pane. Checked by a unit test in
  `tests/unit/launcher-app.test.ts` (the tiles' names and lines, in order), the icon names in
  `tests/unit/icons.test.ts`, and the end-to-end test of AC4.
- **AC2** — The app opens with no camera asked for: "Caméra éteinte", its line and "Allumer la caméra", and
  `getUserMedia` not called; the same after a reload of a layout that showed it. Checked by a unit test in a new
  `tests/unit/camera-app.test.ts` with a fake `navigator.mediaDevices`, and by the end-to-end test of AC4 (the reload).
- **AC3** — A tap on "Allumer la caméra" asks for video only (`audio: false`), with an ideal size of 1920 × 1080, from
  within the tap; while it starts, the button is greyed and the pane says "Démarrage de la caméra…". Checked by a unit
  test in `tests/unit/camera-app.test.ts` (the constraints given to the fake `getUserMedia`, the call made before the
  tap's handler returns, the state while the fake is held).
- **AC4** — Once started, the camera's picture shows in the pane, unmirrored, and the header shows "Visualiseur" with
  the camera's name. Checked by an end-to-end test in a new `tests/e2e/camera.spec.ts`, with a stand-in camera in
  `tests/e2e/support.ts` (a canvas drawn with "Fiche 1" and the name "IPEVO V4K (1778:d002)", as `fakeScreenCapture`
  stands in for the screen): the video's width is the stand-in's, the video has no mirroring transform, the header
  reads "IPEVO V4K"; then a reload shows "Allumer la caméra" again (AC2).
- **AC5** — A camera's name is the browser's label without a trailing USB id in brackets, and "Caméra <n>" by its
  place in the list when the label is empty. Checked by a unit test of the pure rule, in a new
  `tests/unit/camera.rules.test.ts` ("IPEVO V4K (1778:d002)" gives "IPEVO V4K", "FaceTime HD Camera" stays, "" second
  in the list gives "Caméra 2"; "Kamera 2" in German).

Another camera:

- **AC6** — "Autre caméra" shows in the header only while two cameras or more are listed, and appears or goes when a
  camera is plugged in or out (`devicechange`). Checked by a unit test in `tests/unit/camera-app.test.ts` (the heading's
  action, with one camera, then two after a `devicechange`, then one).
- **AC7** — "Autre caméra" goes to the next camera in the browser's order, and from the last back to the first. Checked
  by a unit test of the pure rule in `tests/unit/camera.rules.test.ts` (three cameras; the current one unplugged gives
  the first), and by the end-to-end test with two stand-in cameras: the header's name and the video's size change.
- **AC8** — The old camera's tracks stop only once the next camera's picture is there; if the next camera fails, the
  old one keeps showing, its tracks not stopped, its ink kept, and the warning "L’autre caméra n’a pas démarré" shows.
  Checked by unit tests in `tests/unit/camera-app.test.ts` (fake tracks' `stop`, a fake `getUserMedia` held then
  resolved, and one rejecting with `NotReadableError`).
- **AC9** — With ink or a frozen picture, "Autre caméra" asks "Effacer le dessin ?" first; kept, nothing changes;
  confirmed, the next camera shows with no ink and nothing frozen. Without ink, it asks nothing. Checked by unit tests
  in `tests/unit/camera-app.test.ts` with the ink guard's answer stubbed, as `tests/unit/screen-app.test.ts` does for
  "Autre fenêtre".
- **AC10** — The camera chosen by "Autre caméra" is kept in the settings, and the next "Allumer la caméra", after a
  reload too, asks for it (`deviceId` as an ideal, so a camera unplugged since gives the browser's first choice).
  Checked by a unit test in `tests/unit/camera-app.test.ts` (the constraints of the next start), and the setting's guard
  in `tests/unit/storage.test.ts` (a string kept; anything else dropped).

The ink:

- **AC11** — While the camera's picture shows, the pane gives the dock its ink, with a live frame and no zoom: the dock
  shows the tools, "Figer" and "Enregistrer", its zone named "Visualiseur", and no zoom, "Fond" or "Géométrie".
  Checked by a unit test in `tests/unit/camera-app.test.ts` (the ink offered and its `inkState()`: `frame` `live`,
  `zoom` undefined, no page), and by the end-to-end test (the dock's buttons).
- **AC12** — A stroke drawn over the picture stays on the same place of the picture when the pane changes size.
  Checked by the end-to-end test: a red stroke drawn across the picture's middle, the divider moved, then
  "Enregistrer": the PNG is red at the picture's middle (the ink layer's own tests already cover its rescaling).
- **AC13** — "Figer" keeps the picture under the ink while the camera goes on; "Reprendre" shows the live picture again,
  the ink kept. Checked by the end-to-end test (the stand-in camera's ground turned from one colour to another after
  "Figer": the saved PNG's corner has the first colour; after "Reprendre", the second) and a unit test of the frame
  mode in `tests/unit/camera-app.test.ts`.
- **AC14** — "Enregistrer" downloads one PNG of the picture and its ink, at the camera's size, named
  `Whiteboard+ <YYYY-MM-DD HH.MM>.png`, before the tap's handler returns. Checked by the end-to-end test in Chromium
  and WebKit (the `download` event, its name, the PNG's width and height those of the stand-in camera, a red pixel where
  a red stroke was drawn).
- **AC15** — Closing a camera pane, or opening another app in it, with ink or a frozen picture, asks "Effacer le
  dessin ?" first. Checked by a unit test in `tests/unit/camera-app.test.ts` (`hasInk()` true with a stroke, and with a
  frozen picture alone), the shell's existing ink guard doing the rest.

The camera's life:

- **AC16** — Closing the pane, or another app opening in it, stops every track of its camera. Checked by a unit test in
  `tests/unit/camera-app.test.ts` (the app removed from the document: its fake tracks are stopped).
- **AC17** — Two camera panes each hold their own camera: stopping or switching one leaves the other's tracks running.
  Checked by a unit test in `tests/unit/camera-app.test.ts` with two apps.
- **AC18** — A camera that stops by itself (its track `ended`) with no frozen picture: the pane shows "La caméra s’est
  arrêtée", its line and "Rallumer la caméra", the dock gets no ink from it, and its ink comes back once the camera is
  on again. Checked by a unit test in `tests/unit/camera-app.test.ts` (a fake track ended, then a restart).
- **AC19** — A camera that stops by itself while frozen: the frozen picture and its ink stay, "Enregistrer" saves
  them, and the header's status says "Caméra arrêtée"; "Reprendre" then shows "La caméra s’est arrêtée". Checked by a
  unit test in `tests/unit/camera-app.test.ts`.

When it does not start:

- **AC20** — The browser's errors give the pane's state: `NotAllowedError` and `SecurityError` refused;
  `NotFoundError` and `OverconstrainedError` no camera; `NotReadableError` and `AbortError` already in use; no
  `getUserMedia` a browser with no camera; anything else failed. Checked by a unit test of the pure rule in
  `tests/unit/camera.rules.test.ts`.
- **AC21** — Each state shows its heading and its line, and "Réessayer", which asks for the camera again with one tap;
  the browser with no camera shows no "Réessayer". Checked by unit tests in `tests/unit/camera-app.test.ts`, one per
  state, the fake `getUserMedia` rejecting with each error, then resolving on "Réessayer".
- **AC22** — The refused state shows macOS's three steps on the Mac, and none elsewhere. Checked by a unit test in
  `tests/unit/camera-app.test.ts` with the platform stubbed as `tests/unit/support/platform.ts` does.

The product's rules:

- **AC23** — No request leaves the page from "Allumer la caméra" to the saved PNG, and nothing of the picture or its
  ink is written to IndexedDB: a reload shows the camera off, with no ink. Checked by the end-to-end test, which records
  the page's requests from the tap to the download (none), then reloads.
- **AC24** — With no network, once the app has been opened online, the visualiser turns the camera on, draws and saves
  its PNG. Checked by an end-to-end test in `tests/e2e/camera.spec.ts` (the service worker in control, the context
  offline, the stand-in camera) and the line of `MANUAL-TESTS.md` section 10.
- **AC25** — Every text of the app exists in German: "Dokumentenkamera", "Kamera einschalten", "Andere Kamera", "Die
  Kamera ist aus", "Keine Kamera gefunden". Checked by a unit test in `tests/unit/camera-app.test.ts` with the
  language set to German, and the type check of `src/i18n/de.ts` against `src/i18n/fr.ts`.
- **AC26** — On the board, in Chrome and in Safari, with a document camera over USB and the Mac's own camera: one tap
  turns the camera on, one tap goes to the other, the sheet reads from the back of the room the right way round, ink,
  "Figer" and "Enregistrer" work, and the camera's light goes out with its pane. Checked by the lines added to
  `MANUAL-TESTS.md` below.

## Texts

"Figer", "Reprendre", "Enregistrer" and the PNG's name reuse `ink.freeze`, `ink.unfreeze`, `ink.save` and
`ink.fileName`; "Effacer le dessin ?" reuses `inkGuard`; macOS's last two steps reuse `shareDialog.blocked.stepAllow`
and `shareDialog.blocked.stepRestart`, the same steps for another permission. The new texts belong to the app, under
`apps.camera`:

| Key                   | French                                                                                                                                                                   | German                                                                                                                                                                                   |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `title`               | Visualiseur                                                                                                                                                              | Dokumentenkamera                                                                                                                                                                         |
| `description`         | Montrer une feuille sous la caméra et écrire dessus.                                                                                                                     | Ein Blatt unter der Kamera zeigen und darauf schreiben.                                                                                                                                  |
| `off`                 | Caméra éteinte                                                                                                                                                           | Kamera ausgeschaltet                                                                                                                                                                     |
| `offText`             | Posez une feuille sous la caméra de documents branchée à {device}, ou sous sa caméra intégrée.                                                                           | Legen Sie ein Blatt unter die Dokumentenkamera an {device} oder unter seine eingebaute Kamera.                                                                                           |
| `start`               | Allumer la caméra                                                                                                                                                        | Kamera einschalten                                                                                                                                                                       |
| `starting`            | Démarrage de la caméra…                                                                                                                                                  | Kamera wird gestartet …                                                                                                                                                                  |
| `unnamed`             | Caméra {number}                                                                                                                                                          | Kamera {number}                                                                                                                                                                          |
| `switch`              | Autre caméra                                                                                                                                                             | Andere Kamera                                                                                                                                                                            |
| `switchHint`          | Montrer la caméra suivante branchée à {device}                                                                                                                           | Die nächste Kamera an {device} zeigen                                                                                                                                                    |
| `switchFailed`        | L’autre caméra n’a pas démarré                                                                                                                                           | Die andere Kamera ist nicht gestartet                                                                                                                                                    |
| `switchFailedText`    | « {name} » n’a pas pu s’allumer. La caméra montrée reste.                                                                                                                | «{name}» konnte nicht eingeschaltet werden. Die gezeigte Kamera bleibt.                                                                                                                  |
| `ended`               | La caméra s’est arrêtée                                                                                                                                                  | Die Kamera ist aus                                                                                                                                                                       |
| `endedText`           | Elle a été débranchée ou prise par une autre application. Rallumez-la pour revoir la feuille.                                                                            | Sie wurde getrennt oder von einer anderen Anwendung belegt. Schalten Sie sie wieder ein, um das Blatt wieder zu sehen.                                                                   |
| `endedStatus`         | Caméra arrêtée                                                                                                                                                           | Kamera aus                                                                                                                                                                               |
| `restart`             | Rallumer la caméra                                                                                                                                                       | Kamera wieder einschalten                                                                                                                                                                |
| `retry`               | Réessayer                                                                                                                                                                | Erneut versuchen                                                                                                                                                                         |
| `blocked.heading`     | La caméra n’a pas démarré                                                                                                                                                | Die Kamera ist nicht gestartet                                                                                                                                                           |
| `blocked.text`        | Touchez « Réessayer », puis acceptez quand le navigateur demande la caméra. S’il ne demande plus rien, autorisez la caméra dans les réglages du navigateur pour ce site. | Tippen Sie auf «Erneut versuchen» und erlauben Sie die Kamera, wenn der Browser fragt. Fragt er nicht mehr, erlauben Sie die Kamera in den Einstellungen des Browsers für diese Website. |
| `blocked.stepsIntro`  | Si macOS bloque la caméra, autorisez le navigateur :                                                                                                                     | Wenn macOS die Kamera blockiert, erlauben Sie den Browser:                                                                                                                               |
| `blocked.stepOpen`    | Ouvrez Réglages Système → Confidentialité et sécurité → Caméra.                                                                                                          | Öffnen Sie Systemeinstellungen → Datenschutz & Sicherheit → Kamera.                                                                                                                      |
| `notFound.heading`    | Aucune caméra trouvée                                                                                                                                                    | Keine Kamera gefunden                                                                                                                                                                    |
| `notFound.text`       | Branchez une caméra à {device}, puis touchez « Réessayer ».                                                                                                              | Schliessen Sie eine Kamera an {device} an und tippen Sie dann auf «Erneut versuchen».                                                                                                    |
| `busy.heading`        | La caméra est déjà utilisée                                                                                                                                              | Die Kamera wird bereits verwendet                                                                                                                                                        |
| `busy.text`           | Une autre application s’en sert. Fermez-la, puis touchez « Réessayer ».                                                                                                  | Eine andere Anwendung verwendet sie. Schliessen Sie diese und tippen Sie dann auf «Erneut versuchen».                                                                                    |
| `unsupported.heading` | Ce navigateur n’utilise pas de caméra                                                                                                                                    | Dieser Browser kann keine Kamera verwenden                                                                                                                                               |
| `unsupported.text`    | Ouvrez Whiteboard+ dans {browsers}, à jour.                                                                                                                              | Öffnen Sie Whiteboard+ in einem aktuellen {browsers}.                                                                                                                                    |
| `failed.heading`      | La caméra n’a pas démarré                                                                                                                                                | Die Kamera ist nicht gestartet                                                                                                                                                           |
| `failed.text`         | Le navigateur n’a pas pu l’allumer. Réessayez ; si cela se répète, quittez et rouvrez le navigateur.                                                                     | Der Browser konnte sie nicht einschalten. Versuchen Sie es erneut; wenn es wieder geschieht, beenden Sie den Browser und öffnen Sie ihn wieder.                                          |

`{device}` and `{browsers}` are the platform words of `platformWords()`; `{number}` is the camera's place in the
browser's list, from 1; `{name}` the camera's name as AC5 gives it. German is Swiss Standard German, "ss" never "ß",
and «…» for quotes, as the rest of `src/i18n/de.ts`. "Visualiseur" is the word French schools use for a document
camera; "Dokumentenkamera" the one German-speaking schools use.

## Tests

Seams, all existing but the camera's own:

- `tests/unit/camera.rules.test.ts` (new): the camera's name from its label (AC5), the next camera (AC7), the state an
  error gives (AC20). Pure rules, as `tests/unit/screen-source.test.ts` tests the shared screen's source name.
- `tests/unit/camera-app.test.ts` (new), built as `tests/unit/screen-app.test.ts`: the app with an `AppContext` whose
  `showHeading` and `offerInk` are recorded, and a fake `navigator.mediaDevices` with `getUserMedia`,
  `enumerateDevices` and `devicechange`, added beside the screen's in `tests/unit/support/fake-capture.ts` (its
  `FakeTrack` and `FakeStream` reused) (AC2, AC3, AC6, AC8–AC11, AC13, AC15–AC19, AC21, AC22, AC25).
- `tests/unit/launcher-app.test.ts` and `tests/unit/icons.test.ts`: the new tile and its icons (AC1).
- `tests/unit/storage.test.ts`: the guard of the kept camera (AC10).
- `tests/e2e/support.ts`: a stand-in for the Mac's cameras, as `fakeScreenCapture` is for the screen: `getUserMedia`
  and `enumerateDevices` replaced on `MediaDevices.prototype` by an init script, two named cameras each a canvas of its
  own size and colour drawn with a word, whose ground a test can change, with the same skip when the browser has no
  `captureStream`.
- `tests/e2e/camera.spec.ts` (new): turn on, the name, the picture, switch, draw, freeze, save and read the PNG, the
  divider moved, no request, reload, offline (AC1, AC4, AC7, AC11–AC14, AC23, AC24), in Chromium and WebKit.

Lines to add to `MANUAL-TESTS.md`:

In **2. Touch on the board**, the launcher's line: "four tiles to a row" now gives a second row with "Minuteur" alone.

A new section, **6. The document camera**, after "5. Drawing over the shared screen", the sections after it numbered
one more:

- [ ] Have at hand: a document camera over USB (an IPEVO, a Lumens…), the MacBook's own camera, and an iPhone near the
      Mac (Continuity Camera).
- [ ] "Visualiseur" on the apps, with its camera icon and "Montrer une feuille sous la caméra et écrire dessus.": it
      opens on "Caméra éteinte" and "Allumer la caméra"; no light on any camera.
- [ ] "Allumer la caméra", the first time in Chrome: Chrome asks for the camera, not the microphone. Allow: the
      picture fills the pane, the header says the camera's name (no numbers in brackets), its light is on.
- [ ] A pupil's exercise book under the document camera: from the back of the room, its handwriting reads, the right
      way round, with no lag when the book moves.
- [ ] "Autre caméra" in the header: one tap goes to the Mac's own camera with no black between, the document camera's
      light goes out; again, to the iPhone, then back to the document camera. Unplug the document camera's cable:
      "Autre caméra" goes when only one camera is left. Plug it back: it comes back.
- [ ] Reload, then "Allumer la caméra": the camera last chosen with "Autre caméra" shows.
- [ ] Circle a word with the pen, highlight a line: the ink stays on the words when the divider moves and when the
      window moves to the MacBook's screen and back.
- [ ] "Figer", take the book away: the class still sees it, the ink on it; write more. "Reprendre": the desk again,
      the ink there. "Enregistrer": a PNG of the picture and the ink lands in Downloads, named
      `Whiteboard+ <date> <time>.png`.
- [ ] "Autre caméra" with ink: "Effacer le dessin ?"; "Garder le dessin" keeps it all.
- [ ] Pull the document camera's cable out while it shows: "La caméra s’est arrêtée" and "Rallumer la caméra". Plug
      it in, tap it: the picture and the ink are back. The same while frozen: the frozen picture stays and saves, the
      header says "Caméra arrêtée".
- [ ] Close the pane with ink: it asks first; confirmed, the pane goes and the camera's light goes out at once. The
      same with the house (another app in the pane).
- [ ] Split, a camera in each pane, the document camera on the left, the Mac's own on the right: both live, each with
      its own ink.
- [ ] Camera blocked in macOS (System Settings → Privacy & Security → Camera, browser off): "La caméra n’a pas
      démarré" with the three steps. Allow it, restart the browser: it works. Refuse the browser's question: the same
      heading, with "Réessayer".
- [ ] FaceTime or Photo Booth using the document camera: note whether the camera shows in both or "La caméra est déjà
      utilisée" shows; either is right.
- [ ] No camera at all (the MacBook's lid closed on an external screen, the document camera unplugged): "Aucune caméra
      trouvée".
- [ ] "Rideau" over the camera's pane: it covers the picture under the header, as on a board.
- [ ] Safari: the same, from "Allumer la caméra" (Safari asks, and asks again after a reload unless allowed for good in
      Safari → Settings → Websites → Camera) to "Enregistrer", which downloads.
- [ ] "Deutsch": "Dokumentenkamera", "Kamera ausgeschaltet", "Kamera einschalten", "Andere Kamera".

In **10. Without internet** (11 once renumbered), in the line of what works offline:

- [ ] … and shows the document camera, draws on it and saves its picture.

## Out of scope

- Turning or mirroring the picture (a camera on the far side of the desk shows the sheet upside down: turn the camera
  or the sheet), and cropping it.
- Zooming into the picture from the app, and the camera's own controls (focus, exposure, light): the document camera's
  buttons do it.
- Recording a video, or taking several pictures into a gallery: one PNG at a time, in the downloads.
- Keeping the camera's ink or frozen pictures across a reload, as boards are kept.
- A list of the cameras to choose from: "Autre caméra" goes through them in turn.
- Putting a frozen picture onto a whiteboard, or opening it as a worksheet: R6 (pictures on a board) may take it up.
- macOS's Desk View, which is its own app: an iPhone shows here as an ordinary camera.
- A camera button in the dock: the app opens from the apps, as the timer does.
