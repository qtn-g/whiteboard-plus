# A calmer bar: seven large buttons, the colours above the pen

Request: replace the dock with one row of seven large buttons, the active tool's colours showing in a tab above it.
Mock-up: board "G2. Colours peeking out". Where the mock-up and this spec differ, this spec wins.

"The bar" is the dock (`wb-dock`), "the tab" the piece that rises over the active tool, "the strip" the choices that
open above the bar, "the panel" what "Plus" opens. Sizes are CSS pixels.

## Problem

"The bar at the bottom has about nineteen buttons, most with no name. From the back of the room nobody can tell which is
which, and I look for the right one while the class waits. I use the pen, the highlighter, the eraser and undo; the rest
once a lesson. I also forget which colour I am about to write in."

## Solution

### The bar

1. One centred row: **Stylo, Surligneur, Gomme, Déplacer**, a thin line, **Annuler, Rétablir, Plus**. Each has its icon
   and its name under it. On a board 1920 wide: buttons 128 × 100, icons 34, names 18 semibold, always visible.
2. **Stylo** and **Surligneur** carry their own colour. Active: filled with it. Not active: lightly tinted with it, with
   a small line of it at the top. Active **Gomme** and **Déplacer** are black.
3. Annuler and Rétablir are greyed when they can do nothing, as today.
4. It stays on one row, nothing cut off, from 768 wide. The buttons shrink first, then the names' size, down to 14.
   Names are hidden only on a window narrower than 768. No target is ever under 48 × 48.
5. The theme's tokens stay as they are. The bar is taller than the dock was, so the room the apps leave at the bottom
   (`--wb-dock-clearance`, `--jl-shell-bottom`) follows it: no button of an app, page or message goes under the bar.

Decided here:

- **Readable text on a filled button**: white on black, blue, red, green and purple; the theme's near-black on orange
  (white on it is 3.6:1) and on the four highlighter colours. Every pair is at least 4.5:1.
- A button that is not active writes its icon and name in the theme's text colour. The mock-up colours the pen's icon,
  which orange on its own tint would make too pale: the line and the tint carry the colour.

### The tab

1. Only the active tool has one, and only Stylo, Surligneur and Gomme: it rises over the bar above its button, about
   146 × 52, with an up arrow. It shrinks with its button.
2. Stylo and Surligneur: one dot per colour, the current one bigger (22 against 13). Gomme: a short line.
3. It is part of its button: one target, one name for screen readers, the same gestures.
4. It goes while a strip or the panel is open, and comes back once it closes.

### The strip

1. It opens just above the bar, in the tab's place, and always whole inside the window. The strips of colours, the pen's
   and the highlighter's, start at the bar's left edge; the eraser's is centred over its button.
2. **Stylo**: Noir, Bleu, Rouge, Vert, Orange, Violet, then Fin, Moyen, Épais. **Surligneur**: Jaune, Vert, Rose, Bleu,
   then the same three widths. **Gomme**: "Par endroits" and "Trait entier", with today's pictures. Colours are 46 dots
   in 92 × 100 targets, their names under them, the current one ringed; the current width or way is on grey. On a narrow
   window the targets shrink, never under 48, the names staying.
3. **One tap**: a tap on the tab, or on the tool that is already active, opens it. A tap on a choice applies it and
   closes the strip. A tap on a tool that is not active only chooses it.
4. **Closing without choosing**: a second tap on the tool, Escape, or a tap anywhere outside. That outside press is
   swallowed whole, a drag included: it draws nothing, presses nothing in the app. The bar's own buttons are not
   "outside": they close the strip and act.
5. **Extras, with the one mouse pointer**, from the button or its tab: hold about 380 ms, or swipe up about 25, and the
   strip opens under the finger; slide to a choice, which grows, and release to take it.
   - On a tool that is not active, a hold or a swipe chooses it and opens its strip.
   - A choice is taken only when the finger slid sideways by more than 40 % of the button's height, or rested on it for
     200 ms. A quick flick that merely ends on one leaves the strip open and changes nothing.
   - Released on no choice, or the pointer taken back by the system: the strip stays open, nothing changes.
   - The release is not also a tap: it does not close the strip it opened.
6. These buttons show no context menu, select no text, and scroll nothing.

Decided here: the thickness stays one setting shared by the pen and the highlighter, as today (one per tool is out of
scope). The eraser's words are the app's own, "Par endroits" and "Trait entier", not the mock-up's.

### Colours

1. The pen keeps its six colours. The highlighter gets its own four: Jaune `#facc15` (default), Vert `#4ade80`, Rose
   `#f472b6`, Bleu `#38bdf8`. Each tool remembers its own, across a reload too.
2. A stroke keeps its own CSS colour, as today, and the highlighter its opacity of 40 %. So every stroke already drawn,
   an old red highlighter stroke included, looks the same on the board, in a backup, in a PNG and in a PDF. The format
   of boards, worksheets and backup files does not change.
3. Settings kept before this change load as they are: the kept colour becomes the pen's, the highlighter starts yellow,
   and the tool, width and eraser's way are kept. An unknown highlighter colour gives way to yellow alone.

### Déplacer

1. While active, one finger moves the page and never draws, not even on an instrument, which moves with the page.
2. Its zoom panel shows above the bar while it is active and "Plus" is closed: **−**, the percentage, **+**. The steps
   are today's (25 % to 400 %), − and + greyed at the ends; a tap on the percentage goes back to 100 % and the page's top
   left corner, or the board's first screen. A tap on the page does not close it.
3. It is there wherever the ink has a zoom today: the whiteboard and a worksheet's page. Two fingers, a trackpad and a
   wheel still move the view with any tool, as extras.
4. **Never out of view**, whatever moves or zooms the view, a window that changes size included. At least 96
   of the page, or all of it when smaller, stays in view across and down. The page is a worksheet's page, whose top left
   corner never comes past the pane's; on the whiteboard, which has no edge on any side, it is the first screen (the
   pane at 100 %) and the ink, together. So there is always nearly a whole empty screen to write on past the ink, up
   and left as right and down. Undoing
   or erasing far ink does not move the view by itself: the next movement brings it within.

Decided here: Déplacer is not kept as the tool. After a reload, and when the bar starts to drive ink with no zoom, the
last other tool is active. So a lesson never starts, and the shared screen is never tapped, with a tool that does
nothing there. Older versions also keep reading the settings.

### Plus

1. A panel above the bar, large buttons with an icon and a name, in two groups:
   - **Sur le tableau**: Sélection, Fond, Géométrie, Enregistrer, Tout effacer (red).
   - **À l'écran**: Rideau, Partager l'écran, Diviser, Accueil. Once split, Inverser les panneaux and Plein écran
     replace Diviser.
2. Each shows only where it applies today, with the same behaviour and the same confirmations:

   | Action                          | Shows                                   | Greyed                          |
   | ------------------------------- | --------------------------------------- | ------------------------------- |
   | Sélection                       | with ink                                | never                           |
   | Fond, Géométrie                 | on the whiteboard                       | never                           |
   | Enregistrer                     | shared screen, camera, worksheet, board | nothing to save yet             |
   | Tout effacer                    | with ink                                | no ink drawn                    |
   | Rideau                          | the focused pane shows an app           | never                           |
   | Partager l'écran                | nothing is shared                       | never                           |
   | Diviser / Inverser, Plein écran | one pane / two panes                    | never                           |
   | Accueil                         | always                                  | the focused pane shows the apps |

   Tout effacer asks nothing, as today: "Annuler" brings the ink back.
3. A tap on an action does it and closes the panel. **Fond** and **Géométrie** show their choices in the panel's place
   (the seven backgrounds, the three instruments), a tap on one applying it and closing. Rideau shows pressed while the
   cover is laid, Géométrie while an instrument is out, as today.
4. It closes as a strip does: Plus again, Escape, or outside, leaving no dot. Only one of them is open at a time.
5. While **Sélection** is active, Plus is black and shows the lasso and "Sélection". A tap on it opens the panel.
6. **Recolouring a selection**: the selection's own bar gains the six pen colours beside "Dupliquer" and "Supprimer".
   One tap recolours every selected stroke as one step to undo, the selection kept; a highlighter stroke stays
   see-through. Strokes that all have that colour already change nothing. In a narrow pane the colours go on more rows,
   each still 48. Where that is still too tall, between a worksheet's page buttons, "Dupliquer" and "Supprimer" show
   their icon alone, their names still read by screen readers.

Decided here: a colour tapped in the selection's bar no longer changes the pen's colour. Each tool keeps its own, and
the pen button would otherwise change colour while the teacher looks elsewhere.

### Cases the mock-up does not show

- **Over the shared screen and the camera's picture**: "Figer" takes Déplacer's place, as these have no zoom. Once
  frozen it reads "Reprendre" and is black. It is greyed with no picture to freeze. The tool chosen stays active.
- **Split**: a small label above the end of the bar says which pane the tools draw in: the pane's side as an icon, then
  its app's icon and name; the side is read by screen readers and shown in the tooltip, as today. It takes no tap, gives
  way to a strip or panel in its place, and shows only when split and with ink.
- **No ink** (the apps, the timer, the list of worksheets): the bar holds only the "À l'écran" actions, directly, by the
  table above, and no Plus. Long names ("Partager l'écran", "Bereiche tauschen") take two lines, never cut.

### The product's rules

- **Private.** Everything stays in the browser; one setting is added to those in IndexedDB, the highlighter's colour.
- **Offline.** The new icons (hand, dots) are bundled with the others. No font or file from the network.
- **One tap.** Every action is reached with taps alone. Hold, swipe and slide only save one.
- **Read from the back of the room.** Fewer, larger, named buttons; contrast as decided above.
- **Two languages.** Below. No text names the computer, so no platform word is needed.
- **The teacher's Mac.** One mouse pointer; Chrome, then Safari, checked by hand below.
- **Keyboard and screen readers.** The bar stays one toolbar, the arrows, Home and End going along its buttons, past
  those hidden or greyed. Tools carry `aria-pressed`; those with a strip, and Plus, `aria-expanded`. A strip or panel
  opened from the keyboard takes the focus on its current choice, the arrows go along it, and Escape gives it back.
- **Reduced motion.** With `prefers-reduced-motion`, nothing slides, rises or grows with a movement.

## User stories

1. As a teacher, I want few, large, named buttons, so that I find the right one without stopping the lesson.
2. As a pupil at the back, I want to read the names and see which tool is active, so that I follow what is done.
3. As a teacher, I want to see the pen's colour on its button, so that I know what I am about to write in.
4. As a teacher, I want the other colours to show above the pen, so that I guess where to change them.
5. As a teacher, I want to change colour in two taps, or in one slide once I know it, so that I hardly look away.
6. As a teacher, I want the highlighter to stay yellow when I change the pen, so that I do not set it each time.
7. As a pupil at the board, I want to move the page with one finger, so that I reach writing that is too high.
8. As a teacher, I want the page never to get lost, so that a pupil's push costs nothing.
9. As a teacher, I want the rare actions behind one button, so that they are there but out of the way.
10. As a teacher, I want a tap beside an open menu only to close it, so that it leaves no dot on the board.
11. As a teacher with two panes, I want to know where the tools draw, so that I write in the right one.
12. As a teacher, I want my old boards and settings unchanged, so that the new bar costs me nothing.

## Acceptance criteria

The bar:

- **AC1** — With whiteboard ink, the bar's buttons are, in order, Stylo, Surligneur, Gomme, Déplacer, Annuler, Rétablir,
  Plus, each with a visible name, and no other button shows while nothing is open. Checked in `tests/unit/dock.test.ts`.
- **AC2** — At 1920 × 1080 the seven buttons are 128 × 100, icons 34, names 18 at weight 600. Checked end to end in
  `tests/e2e/dock.spec.ts`.
- **AC3** — At 1920, 1024 and 768 wide, in French and German, one pane and split, with ink and without, the bar is on one
  row, whole on the screen, no name cut or hidden, no target under 48 × 48; the open strips and panel are whole on the
  screen too. Checked end to end in `tests/e2e/dock.spec.ts`.
- **AC4** — The active Stylo or Surligneur is filled with its own colour; the other is tinted with a line of its own;
  active Gomme and Déplacer are black; the tools' `aria-pressed` says the one active. Checked in
  `tests/unit/dock.test.ts`, the colours end to end in `tests/e2e/dock.spec.ts`.
- **AC5** — Each of the ten colours with the text colour written on it has a contrast of at least 4.5:1. Checked by a
  unit test over the colour tables in `tests/unit/dock-colors.test.ts`.
- **AC6** — No app's button, the page's turn, nor a message lies under the bar at 1920 × 1080 and 1024 × 768. Checked end
  to end in `tests/e2e/dock.spec.ts` (camera's start button, worksheet's page buttons, a message).

The tab and the strip:

- **AC7** — Only the active tool among Stylo, Surligneur and Gomme has a tab: six dots, four dots, a line; the current
  colour's dot is 22, the others 13; no tab while a strip or the panel is open, nor with Déplacer or Sélection. Checked
  in `tests/unit/dock.test.ts`.
- **AC8** — A tap on the tab, or on the active tool, opens its strip with the choices listed above, named, the current
  one pressed; a tap on an inactive tool chooses it and opens nothing. `aria-expanded` follows. Checked in
  `tests/unit/dock.test.ts` and, with the mouse, in `tests/e2e/dock.spec.ts`.
- **AC8b** — The pen's and the highlighter's strips start at the bar's left edge. Checked in
  `tests/unit/dock-place.test.ts` and end to end in `tests/e2e/dock.spec.ts`.
- **AC9** — A tap on a colour, a width or an eraser's way applies it, closes the strip and brings the tab back; the next
  stroke has it. Checked in `tests/unit/dock.test.ts` and `tests/e2e/dock.spec.ts`.
- **AC10** — Holding the button or the tab 380 ms without moving opens the strip, and releasing leaves it open with
  nothing changed; on an inactive tool it chooses it too. Checked by unit tests of the pure gesture in
  `tests/unit/dock-gesture.test.ts` and end to end in `tests/e2e/dock.spec.ts`.
- **AC11** — A swipe up of 25 opens the strip, one of 20 does not; sliding on to a choice marks it, and releasing applies
  it and closes. Checked in `tests/unit/dock-gesture.test.ts` and `tests/e2e/dock.spec.ts`.
- **AC12** — A quick flick up, released over a choice without a sideways slide or a 200 ms rest, leaves the strip open and
  the colour unchanged; so do a release on no choice and a cancelled pointer. Checked in
  `tests/unit/dock-gesture.test.ts`, the flick also in `tests/e2e/dock.spec.ts`.
- **AC13** — With a strip or the panel open, a press outside, dragged or not, closes it, adds no stroke and presses
  nothing in the app; a second tap on the button and Escape close it too, Escape giving the focus back. Checked in
  `tests/unit/dock.test.ts` and `tests/e2e/dock.spec.ts` (the board's strokes counted).
- **AC14** — On the tools and their tab, `contextmenu` is prevented, and text cannot be selected. Checked in
  `tests/unit/dock.test.ts` and `tests/e2e/dock.spec.ts`.
- **AC15** — With `prefers-reduced-motion: reduce`, the bar, tab, strip and choices have no transition or animation.
  Checked end to end in `tests/e2e/dock.spec.ts` (emulated media).

Colours and what is kept:

- **AC16** — A colour chosen for the pen leaves the highlighter's, and the reverse; both are the same after a reload.
  Checked in `tests/unit/ink-target.service.test.ts`, `tests/unit/storage.test.ts` and `tests/e2e/dock.spec.ts`.
- **AC17** — Settings kept before this change (`tool`, `color`, `width`, `eraser`) load with the four kept and the
  highlighter yellow, a kept highlighter with red included; an unknown highlighter colour becomes yellow, the rest kept.
  Checked in `tests/unit/storage.test.ts`.
- **AC18** — A highlighter stroke kept in red loads from the database and from an older backup file unchanged, and is
  drawn, and exported to PNG and PDF, in the same colour at 40 %; a new yellow one is exported in yellow at 40 %. Checked
  in `tests/unit/board-picture.test.ts`, `tests/unit/pdf-ink.test.ts` and `tests/unit/backup.rules.test.ts`.

Déplacer:

- **AC19** — With Déplacer, a one-pointer drag moves the view by the drag and adds no stroke nor step to undo, on the
  whiteboard, zoomed or not, over an instrument, and on a worksheet's page. Checked in `tests/unit/ink-surface.test.ts`
  and `tests/e2e/dock.spec.ts` (whiteboard) and `tests/e2e/pdf.spec.ts` (worksheet).
- **AC20** — Its zoom panel shows while it is active and Plus is closed; − and + go one step and are greyed at 25 % and
  400 %; the percentage goes back to 100 %. No zoom control shows with another tool. Checked in
  `tests/unit/dock.test.ts`; "zooms the whiteboard with a trackpad pinch" in `tests/e2e/smoke.spec.ts` updated.
- **AC21** — After any movement, zoom or change of size, a worksheet's top left corner is not past the pane's, and at least
  96 of the page, as defined above, or all of it when smaller, is in view on both axes. Checked in
  `tests/unit/ink-geometry.test.ts` (at 25 %, 100 % and 400 %, with and without far ink, a page with a size) and
  `tests/unit/ink-surface.test.ts` (a resize).
- **AC22** — Déplacer is not kept: after a reload, and when the bar drives ink with no zoom, the last other tool is
  active. Checked in `tests/unit/ink-target.service.test.ts`.

Plus and the selection:

- **AC23** — The panel shows the two named groups, each action present, absent or greyed as the table says, on the
  whiteboard, a worksheet, the shared screen, the camera, one pane and split. Checked in `tests/unit/dock.test.ts`.
- **AC24** — Each action does what it did in the dock, asking the same questions (sharing over ink, Plein écran, Accueil),
  and closes the panel. Checked by the dock's tests of those actions, moved to the panel, in `tests/unit/dock.test.ts`.
- **AC25** — Fond and Géométrie show their choices in the panel's place; one tap applies one and closes. Checked in
  `tests/unit/dock.test.ts` and "gives the board a background…" in `tests/e2e/smoke.spec.ts`, updated.
- **AC26** — With Sélection active, Plus is black, shows the lasso and "Sélection", and is named "Plus : Sélection"; with
  another tool it is "Plus" again. Checked in `tests/unit/dock.test.ts`.
- **AC27** — The selection's bar has the six pen colours, named; one recolours the selected strokes as one step to undo,
  their tool kept, the selection kept, the pen's colour unchanged; strokes that all have it add no step. Checked in
  `tests/unit/ink-surface.test.ts` and "turns a stroke on a worksheet red…" in `tests/e2e/pdf.spec.ts`, updated.
- **AC28** — In the narrowest pane, 1024 wide, over the whiteboard, a worksheet, the shared screen and the camera, every
  button of the selection's bar is whole, clear of the header and the bar, and at least 48 × 48. Checked by the existing
  "keeps the selection's buttons…" tests in `tests/e2e`, extended to the colours.

The other cases:

- **AC29** — Over the shared screen and the camera, the fourth button is Figer, then Reprendre, black, once frozen; greyed
  with no picture; there is no Déplacer. Checked in `tests/unit/dock.test.ts`, `tests/e2e/smoke.spec.ts` and
  `tests/e2e/camera.spec.ts`.
- **AC30** — Split with ink, a label names the pane the tools draw in, by its side and app, even when the other pane is
  focused; there is none with one pane or no ink. Checked in `tests/unit/dock.test.ts`.
- **AC31** — With no ink, the bar holds the "À l'écran" actions alone: on the apps, Partager l'écran, Diviser and Accueil
  greyed; on the timer, Rideau too. Checked in `tests/unit/dock.test.ts`.
- **AC32** — The arrows, Home and End go along the bar's buttons past those hidden or greyed; opened from the keyboard, a
  strip or panel takes the focus and the arrows go along it. Checked in `tests/unit/dock.test.ts`.
- **AC33** — Every new text exists in French and German, and the bar, strips and panel change with the language. Checked
  in `tests/unit/dock.test.ts` and by the type check of `src/i18n/de.ts` against `src/i18n/fr.ts`.
- **AC34** — The new icons are registered, and the bar works with no network once installed: a colour chosen and a stroke
  drawn. Checked in `tests/unit/icons.test.ts` and "starts with no network once installed" in `tests/e2e/smoke.spec.ts`.
- **AC35** — Screenshots are taken at 1920 × 1080, 1024 × 768 and 768 × 1024, in French and German, with a black pen, a
  red pen, the highlighter and the eraser, on a whiteboard, a worksheet, the shared screen and split view. Checked by
  `tests/e2e/dock-screenshots.spec.ts`, in Chromium: it writes them to `test-results/`, never committed, and asserts one
  row and nothing cut on each; they are looked at in review.
- **AC36** — On the real board, in Chrome and Safari: swipe distance, hold time, children's reach, and reading from the
  back of the room. Checked by the lines of `MANUAL-TESTS.md` below.

## Texts

| Key                     | French         | German             |
| ----------------------- | -------------- | ------------------ |
| `ink.tools.move`        | Déplacer       | Verschieben        |
| `ink.highlights.yellow` | Jaune          | Gelb               |
| `ink.highlights.green`  | Vert           | Grün               |
| `ink.highlights.pink`   | Rose           | Rosa               |
| `ink.highlights.blue`   | Bleu           | Blau               |
| `dock.more`             | Plus           | Mehr               |
| `dock.moreActive`       | Plus : {name}  | Mehr: {name}       |
| `dock.groups.board`     | Sur le tableau | Auf der Tafel      |
| `dock.groups.screen`    | À l'écran      | Auf dem Bildschirm |

The French texts use the typographic apostrophe, as the rest of `src/i18n/fr.ts`. Everything else reuses today's texts.
The strips are named by their tool. A tool's description for screen readers says its choices with today's
`ink.colors.current`, `ink.widths.current` and `ink.erasers.current` ("Couleur : Rouge"), so its name stays "Stylo".
The selection's colours are grouped under `ink.colors.label`.

## Tests

Seams:

- `tests/unit/dock.test.ts`: the bar's states, from an ink target given to the service, as today. Its tests of the old
  layout (the colour's and width's menus, the sliding black, the zone's chip with one pane, "Enregistrer" after
  "Géométrie") are rewritten for the new one; those of a behaviour that stays (sharing, questions, cover, zoom,
  backgrounds, instruments, freeze, save, focus, German) are kept and reach it through the bar, a strip or the panel.
- `tests/unit/dock-gesture.test.ts`, new: tap, hold, swipe, slide and flick as pure rules, given points and times.
- `tests/unit/dock-colors.test.ts`, new: the contrasts.
- `tests/unit/ink-geometry.test.ts`, `ink-surface.test.ts`: the view's limits, Déplacer, the selection's colours.
- `tests/unit/ink-target.service.test.ts`, `storage.test.ts`: a colour per tool, what is kept. The service's test that a
  colour chosen reaches the selection moves to the selection's bar.
- `tests/unit/board-picture.test.ts`, `pdf-ink.test.ts`, `backup.rules.test.ts`: old highlighter strokes.
- `tests/e2e/dock.spec.ts`, new, in Chromium and WebKit, with mouse events: tab tap, second tap, hold, swipe and slide,
  quick flick, tap outside leaving no stroke, moving the page with one finger, the sizes at three widths.
- `tests/e2e/dock-screenshots.spec.ts`, new. The other end-to-end files reach colours, "Fond", "Géométrie", "Sélection",
  "Enregistrer" and the split through helpers in `tests/e2e/support.ts`; what they check stays.

In `MANUAL-TESTS.md`, every line that names the old dock's layout is rewritten: in **2** the house, the MacBook's screen,
the grey zone and the 1920 row; in **3** where "Partager l'écran" is; in **4** the colour's, width's and eraser's menus,
"Sélection" and its recolouring, the zoom, "Fond", "Géométrie", "Enregistrer" and the one-row lines; in **5** the "Écran"
chip and freeze; and the paths to those actions in **6**, **7**, **9** and **11**. Then add, in **2. Touch on the board**:

- [ ] From the back of the room, with the lights on: the seven names read, and the active tool and its colour are clear,
      with a black, a red and an orange pen, the yellow highlighter and the eraser.
- [ ] A child of six standing at the board reaches every button of the bar, the tab, a strip and Plus's top row.
- [ ] Tap the tab above "Stylo": the strip opens in its place. Tap "Rouge": it closes, the button is red. Tap "Stylo"
      twice: it opens, then closes. No tap leaves a dot on the board.
- [ ] Swipe up from "Stylo" and slide to "Bleu": it grows under the finger, and is taken on release. Ten times, by the
      teacher and by a child: the swipe (25) neither opens by accident on a tap nor needs a second try.
- [ ] Hold "Surligneur": its strip opens before one thinks the board froze (380 ms), and never on an ordinary slow tap.
- [ ] Flick up quickly and release: the strip stays open, the colour unchanged.
- [ ] With a strip open, tap then drag on the board: it closes and nothing is drawn; the next stroke draws.
- [ ] "Déplacer": one finger moves the board, with no lag on a full board. Push it as far as it goes each way, at 25 %,
      100 % and 400 %: some of the page always shows.
- [ ] All of these again in Safari: no context menu, no text selected, no magnifier on a hold, no page swiped back.

and in **4. Drawing**:

- [ ] Highlight printed words on a worksheet and writing on the board in yellow, green, pink and blue: the words read
      through, and each colour is told apart from the back of the room.
- [ ] A board with highlighter strokes made before this version looks the same, on the board, in its PNG and restored
      from an older backup.

## Out of scope

- Palm rejection; the coloured tab variant (G1); a vertical column at the side.
- A thickness for each pen or tool.
- A choice of colours by the teacher, or more of them.
- Hold and slide on "Plus": a tap opens it, a tap chooses.
- Remembering Déplacer across a reload.
