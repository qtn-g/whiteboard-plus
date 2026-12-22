# Select the ink

Roadmap item R5. Branch `feature/select-the-ink`, from `master`.

## Problem

"I wrote the date too low and the exercise doesn't fit under it any more: I have to erase the date and write it
again. A pupil drew the sun in the middle of the picture, it belongs in the corner. I wrote a word too small for the
back row to read. I underlined in blue and I wanted it red. I drew one nice triangle and I need three of them. Today the
only thing I can do with ink is erase it. On SMART Notebook I draw a loop round what I want and I move it, I make it
bigger, I change its colour, I copy it or I throw it away. I want that here, on the whiteboard and on a worksheet, with
one finger, the way the children see me do it."

## Solution

### A fourth tool: "Sélection"

1. The dock's rail of tools gets a fourth tool after the eraser: "Sélection", its icon a lasso (`lasso-select`). It is
   chosen with one tap, as the pen is, pressed while chosen; the black under the chosen tool slides to it.
2. With "Sélection" chosen, the colour's menu is on: it recolours what is selected (below). The width's menu is greyed
   in its place, as the colour's is for the eraser: nothing in the dock moves under the finger.
3. Choosing another tool (pen, highlighter, eraser) lets go of the selection.
4. The tool chosen is kept with the colour, width and eraser's way, for every pane and after a reload, as they are.

Decided here: a tool on the rail, beside the others, as every board's software has it, rather than a button elsewhere.
A child at the board sees four tools; what the finger does on the board is always the tool pressed.

### Selecting: a loop round the ink

1. With "Sélection" chosen, the finger down on the ink draws a **loop**: a dashed line follows the finger, dark on a
   white edge, 2 CSS pixels at any zoom, so it reads on the board's paper, a slide or the camera's picture. It is not
   ink: it leaves nothing.
2. The finger up closes the loop (from where it ended straight back to where it started) and **selects the strokes in
   it**: a stroke is in the loop when at least half of its length lies inside it; a dot (a stroke of one point) when
   its point does. A loop drawn roughly round a word takes the whole word, even where a letter pokes out.
3. **A tap** (the finger never farther than 16 CSS pixels, the eraser's reach, from where it went down until it lifts)
   selects the stroke under the finger, the one drawn last when several are; on no ink, it selects nothing. A loop that
   ends where it began went farther on its way: it is a loop.
4. A loop or a tap that takes nothing selects nothing, and lets go of the selection there was.
5. A finger down outside the selection's frame starts a new loop: the selection there was goes at once.

### What a selection shows

1. The selected strokes stay as they are, in their colours; round them, a **frame**: a dashed rectangle round the
   strokes, their width included, 8 CSS pixels away from them, drawn as the loop is.
2. At the frame's bottom right corner, a **handle**, a round 28 CSS pixels wide in the theme's accent on a white ring,
   that takes a finger 48 CSS pixels wide, named "Agrandir ou réduire" (read aloud, shown as a tooltip).
3. Above the frame, centred on it, a **bar** on the dock's paper, with its shadow: "Dupliquer" (icon `copy-plus`) and
   "Supprimer" (icon `trash-2`), each with its icon and its name shown, as tall as the dock's buttons. Where there is no
   room above the frame, the bar is under it; where there is none under it either, it is inside the frame, at its top.
   It never leaves what shows of the pane: the pane's header, the dock and a worksheet's page buttons, which float over
   the ink, are no room for it. In a pane too narrow for the two buttons side by side, they go one under the other,
   and, narrower still, each icon goes over its name. The bar is named "Sélection".
4. Frame, handle and bar keep their size on the screen at any zoom, and follow the ink as two fingers or the trackpad
   move and zoom the view. They lie over the set square: on them, the finger acts on the selection; elsewhere on the
   set square, it moves the set square, as with any tool.
5. None of them is ink: they are in no board's picture in "Tableaux", no PNG, no PDF, no backup. A reload, another board,
   another page of a worksheet, another window shared: the selection is gone, the ink where it was.

### Moving

1. A finger down inside the frame, and moved: the selected strokes **follow the finger**, at once, the frame with them;
   the bar hides while the finger moves and comes back on the finger up.
2. The finger up: the strokes are where they were let go, **one step to undo**. A tap inside the frame, with no move,
   changes nothing and adds no step; the selection stays.
3. The frame never goes past the board's top and left edges on the whiteboard, as the view never does; on a page (a
   worksheet's, the shared screen's, the camera's picture), it stays on the page: the strokes stop at its edges while
   the finger goes on.

### Enlarging or shrinking

1. A finger down on the handle, and moved: the selection **grows or shrinks about the frame's top left corner**, its
   proportions kept: the factor is the handle's distance from that corner over its distance when the finger went down.
   The handle follows the finger from wherever in its reach it was taken, so nothing jumps on touch. The strokes' widths
   grow and shrink with them: a word enlarged is the same word, bigger and bolder, read from the back of the room.
2. The finger up: **one step to undo**; the selection stays, its frame round the strokes as they are now.
3. Shrinking stops when the frame's longer side is 32 CSS pixels on the screen (at once if it is already smaller): the
   handle stays within the finger's reach. Enlarging stops at the edges, as moving does (point 3 above).

### Colour, copy, delete

1. **Colour**: with strokes selected, a colour tapped in the dock's colour menu recolours every selected stroke, as one
   step to undo, and is the colour chosen for the next stroke, as any colour tapped is. The colour already chosen,
   tapped again, recolours them too. A highlighter's stroke stays a highlighter's, see-through, in the new colour.
   Strokes that already all have that colour change nothing and add no step. The selection stays.
2. **"Dupliquer"**: a copy of the selected strokes lands 32 CSS pixels lower and to the right, on the screen, within the
   edges (Moving, point 3), as one step to undo; the copy is then the selection, ready to be dragged away, the
   originals where they were.
3. **"Supprimer"**: the selected strokes go, as one step to undo; the selection with them.
4. Undo, redo and "Tout effacer" in the dock act as they do today, and let go of the selection first.

### Cancelled

A second finger, or the system taking the pointer back (Cmd-Tab, a notification), while a loop, a move or a resize is
under way: a loop selects nothing; a move or a resize goes back to where the strokes were, the selection kept; nothing
is added to undo. The two fingers move the view, as everywhere.

### Where it works

The same selection on every ink the dock drives, since they draw on one surface: on the whiteboard (zoomed or not), on a
worksheet's page, over the shared screen (live or frozen) and over the document camera's picture. Each ink has its own
selection; the dock driving another pane's ink lets go of the one it drove.

Decided here: the roadmap names the whiteboard and a worksheet; the selection also works over a picture rather than
greying a tool there, since a tool that does nothing on one pane and works on the other would puzzle a teacher who
moves between them.

### What is kept

- Moved, enlarged, recoloured and copied strokes are strokes like any other: the board and the worksheet keep them in
  the browser as they keep any change, "Tableaux" shows them, "Enregistrer" (PNG, PDF) and a backup take them. The
  format of boards, worksheets and backup files does not change.
- Kept settings with the tool "Sélection", opened by a version before this one, are refused by its guard as an unknown
  tool: that version starts on its default tool, colour and width (pen, black, medium). Nothing drawn is lost.

### The product's rules

- **Private.** Selecting, moving and copying are worked out on the computer. The copy is no clipboard: nothing reaches
  the system's clipboard or leaves the page. The tool chosen is kept in IndexedDB with the other ink settings; nothing
  else is added.
- **Offline.** Nothing new to load: the lasso, copy-plus and trash icons are bundled with the others.
- **One tap.** A loop is one finger drawing; a tap selects one stroke; moving and resizing are one finger dragging;
  "Dupliquer", "Supprimer" and a colour are one tap each. No long press, no double tap, no second finger: two fingers
  still move the view and act on nothing.
- **Read from the back of the room.** The frame and the loop are dark on white, 2 pixels at any zoom; the bar's buttons
  show their names, as tall as the dock's; the handle takes a finger. A moved or enlarged word shows at once as the class
  watches.
- **Two languages.** The new texts below, in French and German. No platform word.
- **The teacher's Mac.** Chrome and Safari, on the board over HDMI or USB-C and with the MacBook's trackpad, checked by
  hand below. Moving or enlarging a selection of a board full of writing follows the finger with no lag on the
  teacher's Mac. The dock with its fourth tool stays on one row on the board at 1920 pixels, in French and in German.

## User stories

1. As a teacher, I want to draw a loop round some writing to select it, so that I act on it without touching the rest.
2. As a teacher, I want to move what I selected, so that I make room or put a drawing where it belongs.
3. As a teacher, I want to enlarge a word or a drawing, so that the back row reads it; and to shrink one, so that the
   rest fits.
4. As a teacher, I want to change the colour of what I selected, so that I highlight an answer after it is written.
5. As a teacher, I want to duplicate what I selected, so that I draw a shape once and use it several times.
6. As a teacher, I want to delete what I selected in one tap, so that I remove a whole drawing without rubbing it out.
7. As a pupil at the board, I want to drag a word to its place, so that I sort and match on the board as on paper.
8. As a teacher, I want each of these to be one step to undo, so that a slip costs nothing.
9. As a teacher, I want the same selection on a worksheet's page, so that I move my notes off the printed text.
10. As a teacher, I want what I moved to stay moved when I come back, save or back up the board, so that the board is
    what the class saw.

## Acceptance criteria

Selecting:

- **AC1** — A closed loop selects the strokes with at least half their length inside it and a dot whose point is
  inside; a stroke with less than half inside, or outside, is not selected. Checked by unit tests of the pure rule in
  `tests/unit/ink-selection.test.ts` (a stroke fully in, one 60 % in, one 40 % in, one out, a dot in and a dot out).
- **AC2** — A tap with "Sélection" (never farther than 16 CSS pixels from where it went down, at any zoom) selects the
  one stroke within reach drawn last; on no ink, nothing. A loop or tap that selects nothing lets go of the selection.
  Checked by unit tests in `tests/unit/ink-selection.test.ts` and `tests/unit/ink-surface.test.ts` (a pointer on the
  surface, the selection read from it).
- **AC3** — While a loop is drawn, and with strokes selected, the strokes are unchanged and the history has no new step;
  the loop, frame, handle and bar are not ink: the board the whiteboard writes while a selection shows holds its
  strokes alone, and "Enregistrer" saves them alone. Checked by unit tests in `tests/unit/ink-surface.test.ts`
  (`history()` unchanged by a loop and a selection) and `tests/unit/whiteboard-app.test.ts` (the board written equal
  with and without a selection), and the `MANUAL-TESTS.md` line on the PNG and the board's picture.
- **AC4** — With strokes selected, the surface shows a frame 8 CSS pixels round their bounds (their width included), a
  handle named "Agrandir ou réduire" at its bottom right corner, and a bar named "Sélection" holding "Dupliquer" and
  "Supprimer", above the frame or, with no room above, under it, or, with none under it, inside it at its top, clear of
  the pane's header, the dock and a worksheet's page buttons; their sizes on the screen are the same at 50 % and 200 %.
  Checked by unit tests in `tests/unit/ink-selection.test.ts` (the bar's place) and `tests/unit/ink-surface.test.ts`
  (the bar's and the handle's names and places, with the view at 1, 0.5 and 2), and end to end in
  `tests/e2e/smoke.spec.ts` and `tests/e2e/pdf.spec.ts` (both buttons within reach beside the header, down to the dock,
  beside a page button, and whole in a narrow pane).

Moving and resizing:

- **AC5** — Dragging from inside the frame moves every selected stroke by the finger's move, in the ink's units, the
  others not; the finger up commits one step; undo puts them back, redo moves them again; a tap inside the frame adds no
  step and keeps the selection. Checked by unit tests in `tests/unit/ink-selection.test.ts` (the pure move) and
  `tests/unit/ink-surface.test.ts` (a pointer dragging, `undo`, `redo`).
- **AC6** — A move stops at the edges: on a zoomable surface with no content (the whiteboard), the frame's left and top
  never go below 0; on a surface with a content size (a page, a picture), the frame stays within it. Checked by unit
  tests in `tests/unit/ink-selection.test.ts`.
- **AC7** — Dragging the handle scales the selected strokes about the frame's top left corner by the handle's distance
  from it over its distance when the finger went down, wherever in its reach the finger landed, their points
  and their sizes alike, proportions kept, as one step to undo; shrinking stops at a frame of 32 CSS pixels on its
  longer side at the current zoom, enlarging at the edges of AC6. Checked by unit tests in
  `tests/unit/ink-selection.test.ts`, `tests/unit/ink-gesture.test.ts` and `tests/unit/ink-surface.test.ts`.
- **AC8** — A second finger, or the pointer cancelled or lost to another app with no finger lifted, during a loop, a
  move or a resize: no stroke changes, no step is added; after a move or a resize, the selection is kept where it was.
  Checked by unit tests in `tests/unit/ink-surface.test.ts`, beside "leaves nothing when the system cancels the
  gesture".

Colour, copy, delete:

- **AC9** — With strokes selected, a colour tapped in the dock, the one chosen already included, recolours every
  selected stroke, their tool and size kept, as one step to undo, and becomes the colour chosen; strokes already all of
  that colour add no step. The dock giving its settings to an ink as it takes it recolours nothing. Checked by unit
  tests in `tests/unit/ink-selection.test.ts` (the pure recolour), `tests/unit/ink-target.service.test.ts` (a colour
  chosen reaches the ink driven as a choice, attaching does not) and `tests/unit/dock.test.ts`.
- **AC10** — "Dupliquer" adds a copy of the selected strokes 32 CSS pixels lower and to the right at the current zoom,
  within the edges of AC6, as one step to undo; the copy is then the selection. "Supprimer" removes the selected
  strokes as one step to undo, and lets go of the selection. Checked by unit tests in `tests/unit/ink-selection.test.ts`
  and `tests/unit/ink-surface.test.ts` (pressing the bar's buttons).
- **AC11** — The selection is let go when another tool is chosen, on undo, redo and "Tout effacer", when other ink is
  loaded (another board, another page), when the ink is rescaled (the shared screen captured at another size), and when
  the dock drives another ink. Checked by unit tests in `tests/unit/ink-surface.test.ts`, `tests/unit/ink-layer.test.ts`
  and `tests/unit/whiteboard-app.test.ts`.

The dock and the settings:

- **AC12** — The rail offers four tools in order, pen, highlighter, eraser, "Sélection", each named and pressed when
  chosen; with "Sélection", the colour's menu is on and the width's menu greyed in its place; the arrows reach the
  fourth tool and the colour, and skip the greyed width. Checked by unit tests in `tests/unit/dock.test.ts` (beside
  "offers the pen first…" and "greys the colour for the eraser…", and the focus test updated).
- **AC13** — The tool "Sélection" is kept with the ink settings and read back after a reload; the guard accepts it; ink
  settings with an unknown tool are still refused. Checked by unit tests in `tests/unit/storage.test.ts`.
- **AC14** — Every new text exists in German: "Auswahl", "Duplizieren", "Löschen", "Vergrössern oder verkleinern".
  Checked by a unit test in `tests/unit/dock.test.ts` (the tool's name) and one in `tests/unit/ink-surface.test.ts`
  (the bar's and the handle's names) with the language set to German, and the type check of `src/i18n/de.ts` against
  `src/i18n/fr.ts`.
- **AC15** — The icons `lasso-select` and `copy-plus` are registered, so they draw with no network. Checked by
  `tests/unit/icons.test.ts`, which checks every icon the app writes is registered.

End to end:

- **AC16** — On the whiteboard, two strokes drawn apart; "Sélection", a loop round the first, a drag from inside the frame
  200 pixels to the right: the first stroke's points are 200 pixels further right, the second's unchanged; after a
  reload, the board keeps them so; "Sélection", a loop round the second, "Supprimer": one stroke left, kept across a
  reload; no request leaves the page. Checked by an end-to-end test in `tests/e2e/smoke.spec.ts`, in Chromium and
  WebKit (`drawStroke`, `strokeCounts`, a new helper reading the strokes' bounds, `recordRequests`).
- **AC17** — On a worksheet's page, a stroke selected with a loop, then "Rouge" in the colour's menu: the stroke is red;
  after a reload, the page shows it red. Checked by an end-to-end test in `tests/e2e/pdf.spec.ts` (the stroke's colour
  read from the surface).
- **AC18** — On the board, in Chrome and Safari: a loop round a word, moving it, enlarging it, recolouring it,
  duplicating and deleting, over the whiteboard zoomed, a worksheet, a frozen slide and the camera's picture; the
  frame, handle and bar readable from the back of the room; no lag on a board full of writing; the dock on one row at
  1920 pixels in French and German. Checked by the lines added to `MANUAL-TESTS.md` below.

## Texts

The tool's name belongs with the other tools, under `ink.tools`; the selection's under `ink.selection`. The bar's name
reuses `ink.tools.select`.

| Key                    | French              | German                       |
| ---------------------- | ------------------- | ---------------------------- |
| `ink.tools.select`     | Sélection           | Auswahl                      |
| `ink.selection.copy`   | Dupliquer           | Duplizieren                  |
| `ink.selection.remove` | Supprimer           | Löschen                      |
| `ink.selection.resize` | Agrandir ou réduire | Vergrössern oder verkleinern |

German is Swiss Standard German, as the rest of `src/i18n/de.ts`: "Vergrössern", as the zoom's button writes it.
"Supprimer" and "Löschen" are the words the worksheet and board lists already use for removing.

## Tests

Seams:

- `tests/unit/ink-selection.test.ts`, new, beside `ink-gesture.test.ts`: the pure rules of a selection in a new
  `src/ink/ink-selection.ts` — which strokes a loop or a tap takes, the frame's bounds, a move, a scale, their limits,
  a recolour, a copy, a removal (AC1, AC2, AC5–AC7, AC9, AC10). The geometry it needs (a point in a closed loop, the
  share of a stroke's length inside it) goes in `src/ink/ink-geometry.ts`, tested in `tests/unit/ink-geometry.test.ts`.
  The gesture's other rules stay in `src/ink/ink-gesture.ts`: a loop, a move and a resize are new kinds of
  `InkGesture`, committed by `finishGesture` as one step.
- `tests/unit/ink-surface.test.ts`: a pointer drawing a loop, tapping, dragging, resizing, cancelled; the bar's buttons;
  the frame's sizes at three zooms; the selection let go (AC2–AC8, AC10, AC11, AC14).
- `tests/unit/ink-layer.test.ts`: the selection over a frozen frame, let go on a rescale (AC11).
- `tests/unit/whiteboard-app.test.ts`: the board written with a selection shown (AC3), the selection let go when
  another board opens (AC11).
- `tests/unit/dock.test.ts`: the fourth tool, the menus with it, the focus, the colour recolouring, German (AC9, AC12,
  AC14).
- `tests/unit/ink-target.service.test.ts`: a colour chosen told apart from settings given on attaching (AC9).
- `tests/unit/storage.test.ts`: the tool kept and read back (AC13).
- `tests/unit/icons.test.ts`: the new icons registered (AC15).
- `tests/e2e/smoke.spec.ts`: select, move, delete on the whiteboard, kept across a reload, no request (AC16); its test
  "drives the whiteboard from the dock" stays as it is. `tests/e2e/pdf.spec.ts`: recolour on a worksheet, kept (AC17).

Lines to change and add in `MANUAL-TESTS.md`:

In **4. Drawing**, the dock's line becomes:

- [ ] In the dock: pen, highlighter, eraser, "Sélection"; the colour's menu (the colour chosen ⌃), no colour beside it;
      the width's menu (its line, as thick as the pen ⌃); undo, redo, "Tout effacer" then undo.

and after the eraser's lines, a new part:

Selecting the ink:

- [ ] "Sélection" (a lasso) in the dock: it shows pressed, the black sliding under it; the colour's menu stays on, the
      width's is greyed in its place: nothing else in the dock moves.
- [ ] Write "chat" and "chien" apart. Draw a rough loop round "chat", a letter poking out: a dashed line follows the
      finger, then a dashed frame goes round the whole word, the round handle at its bottom right corner, the bar
      "Dupliquer", "Supprimer" above it. From the back of the room, the frame and the bar's names read.
- [ ] Drag "chat" from inside its frame: it follows the finger with no lag, the bar hidden while it moves. "Annuler":
      it is back; "Rétablir": moved again.
- [ ] Drag the handle away: "chat" grows, its lines bolder, proportions kept; drag it back in: it shrinks, and stops
      before the handle is out of reach. "Annuler" once: the size before.
- [ ] Tap red in the colour's menu: "chat" turns red; the next stroke with the pen is red too. A highlighter stroke
      selected and turned green stays see-through.
- [ ] "Dupliquer": a second "chat" lands just below and to the right, framed; drag it away. "Supprimer": it goes.
- [ ] Tap on "chien" with "Sélection": the stroke tapped is framed alone. Tap on the empty board: the frame goes.
- [ ] Write the date at the very top, beside the pane's name, and select it; then select writing from the top of the board
      down to the dock: each time the bar shows whole, clear of the pane's name and of the dock, and both buttons take
      the finger.
- [ ] Split, the divider near an end, then the same with a worksheet: select a word in the narrow pane. The bar's two
      buttons go one under the other, whole, both names readable, and both take the finger.
- [ ] Drag a selection against the board's top or left edge: it stops there. Zoomed to 200 % then 50 %, the frame,
      handle and bar keep their size on the screen; two fingers or the trackpad move the board and the frame with it.
- [ ] The set square shown: a loop and a move work beside it; the handle and the bar over it take the finger; elsewhere
      on it, the finger moves the set square.
- [ ] While moving a selection, Cmd-Tab: the words go back where they were, still framed.
- [ ] Choose the pen: the frame goes. Select, then "Enregistrer" and "Tableaux": no frame in the PNG nor in the board's
      picture. Reload: no frame, the words where they were moved.
- [ ] On a board full of writing, select half of it with one loop, and move and enlarge it: it follows the finger with
      no lag, in Chrome and in Safari.
- [ ] At 1920 pixels, split, the whiteboard focused, the dock with four tools stays on one row, in French and in
      German ("Auswahl", "Duplizieren", "Löschen"). On the MacBook's own screen, it stays on one row or two, never off
      the screen.

In **5. Drawing over the shared screen**, after the eraser's line:

- [ ] Over the live and the frozen slide, select a circle and move it onto another word: the slide stays still under
      it. "Autre fenêtre": the frame goes with the ink.

In **6. The document camera**, after its ink line:

- [ ] Over the camera's picture, select an arrow, enlarge it and turn it red: the sheet under it untouched.

In **9. PDF worksheets**, in "Writing on it at the board", after the eraser:

- [ ] Write a note over the printed text, select it and move it into the margin: the printed text shows again. Turn to
      page 3 and back: no frame, the note in the margin. "Toute la fiche en PDF": the note in the margin.

## Out of scope

- Changing the width of selected strokes from the width's menu: it is greyed with "Sélection"; enlarging thickens them.
- Turning a selection, and handles on every side or corner: one handle enlarges and shrinks, proportions kept.
- Copying to another board, another page or another app, and the system's clipboard: "Dupliquer" copies in place;
  pasting comes with pictures (R6).
- Selecting text, shapes and pictures: they come with R6, and will join this selection there.
- Keyboard shortcuts (Delete, Escape, Cmd-C, Cmd-V, Cmd-D) and arrows to nudge a selection: the board's one finger does
  it all.
- Selecting with a rectangle dragged on empty board: the loop, roughly drawn, does it, and a tap takes one stroke.
- Keeping the selection across a reload, another board or another page.
