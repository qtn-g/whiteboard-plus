# Erase part of a stroke

Roadmap item R4. Branch `feature/erase-part-of-a-stroke`, from `master`.

## Problem

"On the real board, I rub out the last letter of a word, or the bit of a line that went too far, and the rest stays.
On Whiteboard+, the eraser takes the whole stroke it touches: I wrote "maison" in one go, I wanted to fix the "n", and
the whole word went. I circled an answer and the circle went past it: to shorten it I have to erase it and draw it
again. A pupil at the board rubs out a mistake and loses half of what was right. I want the eraser to rub out only where
it goes, like a sponge on the board. But sometimes I do want a whole squiggle gone at once, with one touch, without
rubbing over all of it: I want to keep that too."

## Solution

### The eraser rubs out what it passes over

1. The eraser is where it is, the third tool of the dock, after the pen and the highlighter, with its icon and its name
   "Gomme".
2. Chosen, it rubs out **only the ink it passes over**: a finger-wide band along the finger's path, as wide as today's
   eraser reaches (16 CSS pixels round the finger, at any zoom, over any picture). Every stroke it crosses is cut
   there; what lies outside its path stays, where it was, in its colour, its width, its tool (a highlighter's piece stays
   see-through).
3. The cut follows the eraser's own edge: across the whole width of the line, so that no sliver of ink is left inside
   the band the eraser covered; each piece left ends round, as any stroke ends. A thick line or a highlighter
   loses a little more than the eraser's width along its length, since its round end must stay outside the band too.
4. The rubbed part goes **at once**, under the finger, while it moves: the teacher sees what goes as it goes.
5. The eraser rubs **all along its path**, not only where the board reported the finger: a quick rub, whose points the
   board reports far apart, leaves no ink between them.
6. Rubbing out the end of a stroke shortens it; rubbing over all of it removes it; a dot (a full stop, the dot of an
   "i") it touches goes whole. Nothing is left as a crumb: a piece with no length of its own beyond the eraser's edge
   goes with the rest.
7. **One rub, from the finger down to the finger up, is one step to undo**: "Annuler" brings back every stroke it cut,
   whole, as it was; "Rétablir" cuts them again. A rub that touched nothing changes nothing and adds no step.
8. The eraser rubs out ink only: never the shared screen's picture, the frozen frame, the camera's picture, a
   worksheet's printed page or a board's background.

Decided here: **"Par endroits" is the eraser's own way from this version on**, for every teacher, including those whose
settings were kept by an older version, since that is the way of a real board. A teacher who prefers the old way
chooses "Trait entier" once; it is kept.

### A whole stroke at once: "Trait entier"

1. The dock already keeps, beside the tools, the colour's menu and the width's menu; today, with the eraser chosen, both
   are greyed in their place. From this version, with the eraser chosen, **the width's menu is the eraser's menu**: it
   is no longer greyed. The colour's menu stays greyed: the eraser has no colour.
2. Its button, in the width's place and at its size, shows the eraser's way chosen, as a small picture beside the
   chevron ⌃: "Par endroits", a line with a gap in its middle; "Trait entier", the same line dashed. It is named
   "Gomme : Par endroits" or "Gomme : Trait entier", read aloud and shown as a tooltip, as "Épaisseur : Moyen" is.
3. One tap on it opens the menu upwards, as the width's opens, headed "Gomme": two choices, each as big as a finger, its
   picture and its name under it, read from the board ("Par endroits", "Trait entier"); the one chosen is pressed. One
   tap on the other chooses it: the menu closes and the button shows it. A tap outside, or Escape, closes the menu
   with nothing changed.
4. With "Trait entier", the eraser works as it did before this version: every stroke it touches goes, whole, at once,
   and the touched strokes of one gesture are one step to undo. It touches along its whole path too (point 5 above).
5. The way chosen is kept with the tool, the colour and the width, for every pane and after a reload, as they are.
   Choosing it changes neither the pen's width nor its colour; tapping the pen gives back the width's menu, showing the
   pen's width.
6. Nothing in the dock moves: no button is added, the eraser's menu takes the width's place. The dock on the board at
   1920 pixels stays on one row, in French and in German, as today.

Decided here: the choice is in the width's place rather than a fourth tool on the rail. A second eraser beside the first
would look the same to a child at the board and widen a dock that is already full on the whiteboard; and the width's
menu, greyed with the eraser today, is free exactly when the eraser is chosen. Picking the way is two taps (the menu,
then the choice), as a colour is, and is done once: the eraser keeps it.

### Everywhere the ink is

The same eraser, both ways, on the whiteboard (zoomed or not, beside the set square), on a worksheet's page, over the
shared screen (live or frozen) and over the document camera's picture: they draw on the one ink surface.

### What is kept

- The pieces are strokes like any other: the board keeps them in the browser as it keeps any change, its picture in
  "Tableaux" shows them, a backup saves them and restores them, "Enregistrer" (PNG, PDF) shows them. A board kept before
  this version opens as it was. The format of boards, worksheets and backup files does not change: a backup made by
  this version opens in the version before it, with its pieces.
- "Tout effacer", undo and redo, the set square and the zoom are as they are.

### The product's rules

- **Private.** Rubbing out is worked out on the computer; nothing leaves it. The way chosen is kept in IndexedDB with
  the other ink settings; nothing else is added.
- **Offline.** Nothing new to load: the eraser works with no network as the pen does.
- **One tap.** The eraser rubs with one finger, as it erased before; "Par endroits" and "Trait entier" are one tap each
  in a menu, as a colour is. No long press, no double tap, no second finger: two fingers still move the view and erase
  nothing.
- **Read from the back of the room.** The rubbed part goes at once under the finger, so the class sees the correction
  as it is made; the menu's choices are finger-sized with their name shown, as the backgrounds' are.
- **Two languages.** The new texts below, in French and German. No platform word.
- **The teacher's Mac.** Chrome and Safari, on the board and with the MacBook's trackpad, checked by hand below. The
  cut must keep up with a quick rub on a board full of writing on the teacher's Mac.

## User stories

1. As a teacher, I want the eraser to rub out only what it passes over, so that I fix one letter, or shorten a line,
   without writing the rest again.
2. As a pupil at the board, I want to rub out my mistake and keep what was right, so that I correct my work as on a
   real board.
3. As a teacher, I want to remove a whole squiggle with one touch of the eraser, so that I do not rub over all of it.
4. As a teacher, I want my choice of eraser kept, so that I choose it once.
5. As a teacher, I want "Annuler" to bring back everything one rub took, so that a slip of the eraser costs nothing.
6. As a teacher, I want what I rubbed out to stay rubbed out when I come back to the board, save it as a picture or back
   it up, so that the board is what the class saw.
7. As a teacher, I want the eraser to rub out my ink and never the slide, the camera's picture or the worksheet under
   it, so that I can correct my notes on them freely.

## Acceptance criteria

Rubbing out, "Par endroits":

- **AC1** — A rub across the middle of a stroke leaves two strokes, each with the stroke's tool, colour and size; none of
  their points lies nearer the eraser's path than the eraser's reach plus half the stroke's size, and every point of the
  stroke farther than that is kept, in its order. Checked by a unit test of the pure rule in
  `tests/unit/ink-gesture.test.ts` (a pen stroke and a highlighter stroke, `startGesture`, `extendGesture`,
  `finishGesture`).
- **AC2** — The cut lands on the eraser's edge, even between two points far apart: a straight stroke of two points, from
  x 0 to x 400, rubbed at x 200, leaves one piece ending and one starting at the eraser's reach from x 200, within half a
  CSS pixel. Checked by a unit test in `tests/unit/ink-gesture.test.ts` (a ruled line's points are 4 pixels apart; a
  fast stroke's may be far more).
- **AC3** — The eraser rubs all along its path: an eraser moving in one step from above a stroke to below it cuts the
  stroke, though neither reported point is within reach. The same with "Trait entier": the stroke goes. Checked by unit
  tests in `tests/unit/ink-gesture.test.ts`, and of the geometry in `tests/unit/ink-geometry.test.ts`.
- **AC4** — Rubbing the end of a stroke shortens it into one stroke; rubbing all of it removes it; a one-point stroke
  touched goes; no piece is left whose points all lie on the eraser's edge. Strokes the eraser does not touch are kept
  as they are, the same stroke objects. Checked by unit tests in `tests/unit/ink-gesture.test.ts`.
- **AC5** — While the finger is down, the strokes shown are the ink with the rubbed part already gone; the finger up
  makes them the ink, as one step to undo; undo gives back the strokes as they were before the rub, redo the pieces
  again; a rub that touched nothing gives the same history, no step added. Checked by unit tests in
  `tests/unit/ink-gesture.test.ts` (`visibleStrokes`, `finishGesture`) and `tests/unit/ink-surface.test.ts` (a pointer
  rubbing on the surface, then `undo` and `redo`).
- **AC6** — The eraser reaches 16 CSS pixels round the finger at any scale: over a screen shown at half its size, twice
  as far in the screen's pixels; on a whiteboard at 200 %, half as far in the board's units. Checked by the existing
  scale test of `tests/unit/ink-gesture.test.ts`, run for both ways, and a unit test in `tests/unit/ink-surface.test.ts`
  with a zoomed view.
- **AC7** — On the whiteboard, a red stroke rubbed across its middle with the eraser becomes two strokes, kept across a
  reload; "Enregistrer" then gives a PNG that is red at both ends of the stroke and the board's paper where it was
  rubbed, with no request leaving the page. Checked by an end-to-end test in `tests/e2e/smoke.spec.ts`, in Chromium and
  WebKit (`drawStroke`, `strokeCounts`, the picture's pixels as the existing whiteboard picture test reads them,
  `recordRequests`).
- **AC8** — Over a frozen frame and over a worksheet's page, a rub cuts the ink and leaves the picture under it: the
  saved PNG shows the picture's own colour where ink was rubbed. Checked by a unit test in
  `tests/unit/ink-layer.test.ts` (the background kept, the strokes cut) and the lines of `MANUAL-TESTS.md`.

"Trait entier":

- **AC9** — With "Trait entier", every stroke the eraser's path touches goes whole, hidden at once, removed as one step
  to undo; untouched strokes stay. Checked by the existing eraser tests of `tests/unit/ink-gesture.test.ts` and
  `tests/unit/ink-surface.test.ts`, run with "Trait entier" chosen, and the end-to-end test of AC14.

The dock:

- **AC10** — With the eraser chosen, the colour's menu is greyed in its place and the width's menu is not: its button
  shows the eraser's way and is named "Gomme : Par endroits"; with the pen or the highlighter, it is the width's menu
  again, named after the width, which the eraser's way did not change. Checked by a unit test in
  `tests/unit/dock.test.ts`, in place of "greys the colour and the width for the eraser".
- **AC11** — The eraser's menu, headed "Gomme", offers "Par endroits" and "Trait entier", each with its picture and its
  name, the one chosen pressed; a tap on one chooses it for the ink driven, closes the menu and names the button after
  it. Checked by a unit test in `tests/unit/dock.test.ts` (the settings the fake ink receives, `aria-pressed`, the
  popover closed, the button's name).
- **AC12** — The dock's arrows reach the eraser's menu with the eraser chosen, and still skip the greyed colour.
  Checked by the focus test of `tests/unit/dock.test.ts`, updated.
- **AC13** — The way chosen is kept with the tool, colour and width: it is given to every ink driven, and read back
  after a reload. Ink settings kept by an older version, with no way, give "Par endroits", their tool, colour and width
  kept; an unknown way gives "Par endroits" too. Checked by unit tests in `tests/unit/ink-target.service.test.ts` and
  `tests/unit/storage.test.ts` (beside "keeps the tool and width chosen with a colour the dock no longer has").
- **AC14** — On the whiteboard, "Gomme", then "Gomme : Par endroits", then "Trait entier": a rub over one end of a stroke
  removes the whole stroke; after a reload, the eraser's button still reads "Gomme : Trait entier". Checked by an
  end-to-end test in `tests/e2e/smoke.spec.ts` (`strokeCounts` 1, then 0; the button's name after the reload).
- **AC15** — Every new text exists in German: "Radierer: Stellenweise", "Ganzer Strich". Checked by a unit test in
  `tests/unit/dock.test.ts` with the language set to German, and the type check of `src/i18n/de.ts` against
  `src/i18n/fr.ts`.

What is kept:

- **AC16** — A backup made after a rub restores the pieces as strokes, and the format of boards, worksheets and backups
  is unchanged: a stroke cut in two is two strokes of the shape kept today. Checked by a unit test in
  `tests/unit/backup.test.ts` (a board holding pieces, saved and restored, its strokes equal) and the existing guards of
  `tests/unit/backup.rules.test.ts`, unchanged.
- **AC17** — On the board, in Chrome and Safari: rubbing out one letter of a word written in one stroke, the end of a
  line, a band across a highlighter, with no lag on a board full of writing; "Trait entier" takes a whole word with one
  touch; the dock stays on one row. Checked by the lines added to `MANUAL-TESTS.md` below.

## Texts

The menu's heading and its group's name reuse `ink.tools.eraser` ("Gomme", "Radierer"). The new texts belong to the
ink, under `ink.erasers`:

| Key       | French           | German             |
| --------- | ---------------- | ------------------ |
| `current` | Gomme : {name}   | Radierer: {name}   |
| `part`    | Par endroits     | Stellenweise       |
| `stroke`  | Trait entier     | Ganzer Strich      |

`{name}` is the name of the way chosen. French puts a space before the colon, as "Épaisseur : {name}" does; German
none, as "Strichstärke: {name}". German is Swiss Standard German, as the rest of `src/i18n/de.ts`.

## Tests

Seams, all existing:

- `tests/unit/ink-gesture.test.ts`: the pure rules of a rub, both ways (AC1–AC6, AC9). The rubbing rule lives with the
  gesture's other rules in `src/ink/ink-gesture.ts`, its geometry (a stroke cut by the eraser's path) in
  `src/ink/ink-geometry.ts`, tested in `tests/unit/ink-geometry.test.ts` (AC3).
- `tests/unit/ink-surface.test.ts`: a pointer rubbing on the surface, undo and redo, the zoomed view (AC5, AC6, AC9);
  `tests/unit/ink-layer.test.ts`: the background kept under a rub (AC8).
- `tests/unit/dock.test.ts`: the eraser's menu, its texts in both languages, the focus (AC10–AC12, AC15).
- `tests/unit/ink-target.service.test.ts` and `tests/unit/storage.test.ts`: the way kept and older settings read
  (AC13).
- `tests/unit/backup.test.ts`: pieces backed up and restored (AC16).
- `tests/e2e/smoke.spec.ts`: a rub on the whiteboard, kept across a reload, saved as a PNG with no request (AC7);
  "Trait entier" chosen and kept (AC14). Its "drives the whiteboard from the dock" test, which taps "Gomme", stays as
  it is.

Lines to change and add in `MANUAL-TESTS.md`:

In **4. Drawing**, the eraser's line "The eraser greys the colour's and the width's menus, in their place: nothing else
in the dock moves. The pen gives them back." becomes:

- [ ] The eraser greys the colour's menu, in its place; the width's place shows the eraser's menu, "Gomme : Par
      endroits", with a line broken in its middle ⌃: nothing else in the dock moves. The pen gives back the width's
      menu, with the pen's width.

and after it:

- [ ] Write "maison" in one stroke with the pen, medium. The eraser, then rub over the "n" only: the "n" goes under the
      finger as it moves, "maiso" stays, sharp, its ends round, nothing else of it moving. "Annuler": the whole word is
      back; "Rétablir": the "n" goes again.
- [ ] Rub quickly back and forth across a page of writing, on the board: the ink goes all along the finger's path, with
      no dots left between, and with no lag behind the finger.
- [ ] Rub the end of a long line: it is shorter. Rub across a thick highlighter stroke over writing: a clean band goes,
      the rest stays see-through, the writing under it untouched.
- [ ] Rub out the dot of an "i" and a full stop: they go whole, no crumb left.
- [ ] Zoomed to 200 % then to 50 %: the eraser rubs a band as wide as a finger on the screen.
- [ ] The eraser's menu: "Gomme" with two choices, each as big as a finger with its picture and its name, "Par
      endroits" pressed. "Trait entier": the menu closes, the button shows a dashed line. Touch a word once: the whole
      stroke goes at once. Reload: the eraser still says "Trait entier". Choose "Par endroits" again.
- [ ] At 1920 pixels, the whiteboard's dock with the eraser chosen stays on one row; in German, "Radierer:
      Stellenweise", "Ganzer Strich".
- [ ] Rub a word in half, then "Tableaux": the board's picture shows the half left. Back it up, restore it on another
      browser: the half is there.

In **5. Drawing over the shared screen**, after "Figer":

- [ ] Over the live and the frozen slide, rub out part of a circle: the circle is cut, the slide under it untouched;
      "Enregistrer" shows the slide where the ink was.

In **6. The document camera**, after its ink line:

- [ ] Rub out part of a circle over the camera's picture: the circle is cut, the sheet under it untouched.

In **9. PDF worksheets**, in "Writing on it at the board", the eraser now reads:

- [ ] … eraser (rubbing out part of a word leaves the printed text under it whole) …

## Out of scope

- Eraser sizes (a larger sponge for big areas): the eraser keeps one finger's width; "Tout effacer" and "Trait entier"
  clear large areas.
- A ring showing the eraser's reach round the finger or the pointer: the ink goes at once under it, which shows the
  reach.
- Erasing with the palm or with two fingers, as some boards do: the board reports one pointer.
- Choosing which strokes to remove by drawing a loop round them: R5 (selecting the ink).
- Keeping a pen stroke's simulated thickness exactly at a cut: a piece is drawn as a stroke drawn along the same points,
  and may thin a little at its new end, as a felt pen does where it starts.
