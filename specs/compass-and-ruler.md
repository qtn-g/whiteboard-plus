# Compass and ruler

Roadmap item R10. Branch `feature/compass-and-ruler`, from `master`.

## Problem

"I teach geometry at the board, and I only have the set square. To draw a circle I draw it by hand, and it is a potato.
To show how to use a compass, the point here, the opening there, then turn, I fetch the big wooden one, which does not
write on this board. For a segment of 12 cm, the set square is too short, and its zero is in the middle: the children's
ruler starts at 0. I want the ruler and the compass they have in their pencil case, on the board, beside the set square,
and I want a pupil to come and use them with one finger."

## Solution

### "Géométrie" offers three instruments

1. The whiteboard's dock keeps its "Géométrie" button, where it is, with its name and at its size. One tap on it now
   opens a menu upwards, as "Fond" does, headed "Géométrie": **"Règle"**, **"Équerre"**, **"Compas"**, in that order,
   each as big as a finger, its picture with its name under it.
2. One tap on an instrument lays it on the board, in the middle of what shows, and closes the menu. In the menu, an
   instrument that lies on the board is pressed; one tap on it takes it off, and closes the menu.
3. The three are independent: any of them can lie on the board together, one of each at most.
4. "Géométrie" is pressed (black) while at least one instrument lies on the board, as it was for the set square. Its
   name and its icon stay readable while its menu is open, pressed or not. Its icon becomes a pencil and a ruler
   (`pencil-ruler`), as it now stands for all three; the set square keeps its triangle in the menu. "Rideau", a
   button of the same kind, gets the same: pressed, it now stays white on black under the mouse, where it turned white
   on pale grey and could not be read.

Decided here: a menu, rather than two more buttons. The whiteboard's dock is full at 1920 pixels, and a button that
stays in place at the same width moves nothing under the finger. The set square takes two taps instead of one, each a
plain tap, as a colour does.

### The ruler

1. A pale, see-through bar, level when it is laid, in the set square's look: 22 cm long and 2.5 cm high, graduated along
   its **top edge** from **0 to 20 cm**, a tick every 2 mm, a longer one with its figure every cm. The 0 is 0.5 cm
   from its left end. The figures are 20 pixels high at 100 %, larger than the set square's, to read them from the back
   of the room. Its centimetres are the board's: one is a square of "Carreaux 1 cm".
2. **Slide it**: drag it by its body with one finger.
3. **Turn it**: drag the round handle in the middle of its right end. It turns **about its 0**, marked by a small circle
   on the edge, its angle in a black pill over it while it turns; it lands on every 15° when it comes within 3°, as the
   set square does. So a pupil puts the 0 on a point, then turns the ruler towards the other.
4. **Draw along it**: a pen or highlighter stroke started within a finger's reach (24 CSS pixels) of either **long edge**
   is ruled along it, against the edge, never past its ends, exactly as along the set square. The short ends rule
   nothing.

Decided here: 20 cm, since the whole ruler, its handle included, then fits in half of a 1920-pixel board; a longer
segment is drawn in two goes, as with a ruler at a desk.

### The compass

It is seen from above, flat on the board: an arm, with its point at one end and its pencil at the other. The circle's
inside stays free to write in.

- **The point**: a small black cross on the board, the circle's centre. No grip covers it, so that the finger does not
  hide where it is put.
- **The pencil's tip**: a small black dot, on the circle it will draw.
- **Three round grips**, on the arm's line, a finger wide at any zoom, each with its picture: _move_ (four arrows, white),
  behind the point; _draw_ (a pencil, **white on black**, as it is the one that draws), beyond the tip; _open_ (a double
  arrow, white), beyond the pencil. They never overlap, even with the compass closed to its least.

1. **Lay it**: the point is in the middle of what shows, open to 5 cm, the pencil to the right.
2. **Move it**: drag the _move_ grip, or the arm itself. The opening and the arm's direction do not change: a teacher
   carries the same opening to another point.
3. **Open it**: drag the _open_ grip. The point stays; the pencil follows the finger, nearer, farther and round, so it can
   be put on a point already drawn, or where an arc is to start. Nothing is drawn. The opening shows in a black pill over
   the point while it changes ("5 cm", "5,3 cm"). It goes from 1 cm to 20 cm, and lands on every half centimetre when it
   comes within 3 CSS pixels.
4. **Draw**: drag the _draw_ grip round the point. The ink follows the pencil on the circle, at the exact opening,
   whatever the finger's distance from the point: a wobbly finger draws a true arc. Either way round.
   - Going back shortens the arc, as going back along the ruler shortens the line.
   - One turn closes the circle: from 350° on, the arc closes by itself, with no gap at the seam. Turning on past a full
     turn adds nothing, and turning back from there shortens it at once.
   - The arm turns with the pencil and stays where the finger left it, so the next arc can go on from there.
   - While the finger is within 16 CSS pixels of the point, where its direction means nothing, the compass waits.
   - A tap on the grip, with no movement, draws nothing and adds no step to undo.
5. **What it draws with**: the pen or the highlighter chosen in the dock, in its colour and width, the middle of the line
   on the circle. With any other tool chosen, such as the eraser, the compass draws with the **pen**, in the dock's colour
   and width, and the tool chosen stays chosen.

Decided here:

- _Draw_ and _open_ are two grips. On a wooden compass one hand holds the opening while the other turns; one finger
  cannot, and a circle whose opening drifts is no circle.
- The compass always draws. A child who turns it with the eraser chosen and sees nothing would think it broken.
- The circle's inside takes no finger: only the grips and the arm, 32 CSS pixels wide, do. Everywhere else, drawing is
  free.

### What the three share

- **They lie over the ink, never in it.** They are in no board's picture, no PNG and no backup. "Annuler", "Rétablir" and
  "Tout effacer" change the ink and leave the instruments. They stay where they are when another board opens in the
  pane, and are gone after a reload, as the set square is. Each whiteboard pane has its own.
- **They grow and shrink with the zoom**, with the ink; their handles and grips stay as big as a finger. Two fingers on
  them, or the trackpad, move the view.
- **One over the other**: the last one laid is on top, and the one a finger takes comes on top. A finger where two
  overlap takes the one on top. Beside two edges, a stroke is ruled along the nearest.
- **What they draw is ordinary ink**: a ruled line or an arc is a stroke like any other, one step to undo, rubbed out in
  part or whole, kept, backed up, saved in the picture. The format of boards and backups does not change.
- A finger on an instrument moves it or draws with it whatever the tool chosen, and never erases or draws freely.
- A stroke interrupted by a second finger, or by the system, leaves nothing; the instrument stays where the finger
  had brought it, as the set square does.
- The set square itself does not change: its look, its handle, its edges.

On the whiteboard only, as the set square is: over a shared screen, a camera's picture or a worksheet, there is no
"Géométrie".

### The product's rules

- **Private.** Everything is worked out on the computer; nothing is sent, and nothing new is kept.
- **Offline.** Nothing new to load: the pictures come with the app, from the icons it already has.
- **One tap.** An instrument is laid or taken off by plain taps, and moved, turned, opened and drawn with by dragging one
  finger. No double tap, no long press, no second finger, no hover.
- **Read from the back of the room.** The ruler's figures are larger than the set square's; the opening and the angle show
  in the large black pill; the grip that draws is the one black one; the menu's choices show their names.
- **Two languages.** The three names below, in French and German; no platform word. The opening is written by the
  browser's own number format in the app's language, as the zoom is.
- **The teacher's Mac.** Chrome and Safari, on the board, checked by hand below.

## User stories

1. As a teacher, I want a compass on the board, so that I draw true circles and arcs in front of the class.
2. As a pupil at the board, I want to turn the compass with one finger and get a round circle, so that my drawing is
   right even if my hand shakes.
3. As a teacher, I want to set the opening to 5 cm, or to the distance between two points, so that I construct figures
   as in the pupils' book.
4. As a teacher, I want to carry the same opening to another point, so that I build an equilateral triangle or a
   perpendicular bisector.
5. As a teacher, I want a ruler that starts at 0, like the children's, so that I show how to measure and draw a segment.
6. As a pupil at the board, I want to put the ruler's 0 on a point and turn it towards another, so that I join them
   straight.
7. As a teacher, I want the ruler, the set square and the compass out together, so that I draw a construction that needs
   more than one.
8. As a teacher, I want the instruments to stay out of my board's picture, so that the class gets the figure alone.

## Acceptance criteria

The dock:

- **AC1** — "Géométrie" opens a menu headed "Géométrie" with "Règle", "Équerre" and "Compas", in that order, each with
  its picture and its name; no command runs on opening it. Checked by a unit test in `tests/unit/dock.test.ts`, and of
  the icons in `tests/unit/icons.test.ts`.
- **AC2** — One tap on a choice asks the ink driven to show or hide that instrument alone, and closes the menu. Checked
  by a unit test in `tests/unit/dock.test.ts` (the fake ink's commands, the popover's `hide`).
- **AC3** — Each choice is pressed while its instrument lies on the board, and "Géométrie" is pressed while any does,
  not pressed when none does. Checked by a unit test in `tests/unit/dock.test.ts`, in place of "shows or hides the set
  square with "Géométrie"".
- **AC4** — The dock's arrows reach "Géométrie" and never a choice of its closed menu. Checked by the focus test of
  `tests/unit/dock.test.ts`.
- **AC5** — In German, the choices read "Lineal", "Geodreieck", "Zirkel". Checked by a unit test in
  `tests/unit/dock.test.ts`.
- **AC6** — "Géométrie" shows only for ink with a page, the whiteboard's. Checked by the existing test of
  `tests/unit/dock.test.ts` for the page's group ("offers the page's background only for ink that has a page").

The ruler:

- **AC7** — Laid, the ruler is level, its middle in the middle of the view; laid again, it is gone. Checked by a unit
  test in `tests/unit/ink-surface.test.ts`.
- **AC8** — A drag on its body slides it by as much and draws nothing; a drag on its handle turns it about its 0, which
  does not move, and lands on 45° from 43°, stays at 37° from 37°. Checked by unit tests in `tests/unit/ruler.test.ts`
  (the pure rules) and `tests/unit/ink-surface.test.ts`.
- **AC9** — A pen or highlighter stroke started within 24 CSS pixels of either long edge is straight along it, half the
  stroke's width off it on the outside, within its ends, one step to undo; one started beside a short end's middle, or
  farther away, is free. At 200 %, the reach is half as far in the board's units. Checked by unit tests in
  `tests/unit/ruler.test.ts` and `tests/unit/ink-surface.test.ts`.
- **AC10** — The eraser beside the ruler erases, never ruled. Checked by a unit test in `tests/unit/ink-surface.test.ts`.

The compass:

- **AC11** — Laid, its point is in the middle of the view, its opening 5 cm (200 of the board's units), its pencil to the
  right; laid again, it is gone. Checked by a unit test in `tests/unit/ink-surface.test.ts`.
- **AC12** — A drag on the _move_ grip or on the arm slides the compass by as much, its opening and direction unchanged,
  and draws nothing. Checked by unit tests in `tests/unit/compass.test.ts` and `tests/unit/ink-surface.test.ts`.
- **AC13** — A drag on the _open_ grip changes the opening and the direction, the point unmoved, and draws nothing; the
  pencil does not jump when the grip is taken off its centre. The opening stays from 1 cm to 20 cm, lands on a half
  centimetre within 3 CSS pixels of it, and is left as it is otherwise. Checked by unit tests in
  `tests/unit/compass.test.ts`.
- **AC14** — While it opens, the pill reads the opening to the millimetre: "5 cm" and "5,3 cm" in French. It shows at no
  other time. Checked by a unit test of the text in `tests/unit/compass.test.ts`, and by hand for the pill.
- **AC15** — A drag on the _draw_ grip leaves one stroke whose every point is at the opening's distance from the point,
  within 0.01 of a unit, though the finger's distance varies; from the direction it began in to the finger's, either way
  round, across 180° included; points at most 4 CSS pixels apart. The arm ends in the finger's direction. Checked by unit
  tests in `tests/unit/compass.test.ts` and `tests/unit/ink-surface.test.ts`.
- **AC16** — Going back shortens the arc. From 350°, the arc is a full circle, its last point on its first; turning on
  adds nothing, and turning back from past a full turn shortens it at once. Checked by unit tests in
  `tests/unit/compass.test.ts`.
- **AC17** — A move of the finger within 16 CSS pixels of the point changes nothing; a tap on the _draw_ grip leaves no
  stroke and no step to undo. Checked by unit tests in `tests/unit/compass.test.ts` and
  `tests/unit/ink-surface.test.ts`.
- **AC18** — The arc takes the colour and width chosen, and the tool: the pen, the highlighter (at the highlighter's
  width), or the pen when the eraser is chosen, which stays chosen and erases nothing on the way. One arc is one step to
  undo. Checked by unit tests in `tests/unit/ink-surface.test.ts`.
- **AC19** — The three grips do not overlap at an opening of 1 cm, at 25 %, 100 % and 400 %: a finger on each one's
  centre takes that one. A finger inside the circle, away from the arm, takes nothing. Checked by unit tests in
  `tests/unit/compass.test.ts`.

Together:

- **AC20** — The three can lie on the board at once, and taking one off leaves the others. Where two overlap, the finger
  takes the one on top: the last laid, or the last taken. Beside two edges, the stroke is ruled along the nearest.
  Checked by unit tests in `tests/unit/ink-surface.test.ts`.
- **AC21** — Two fingers on the ruler or the compass move the view, not the instrument; a second finger down while the
  compass draws leaves no stroke. Checked by unit tests in `tests/unit/ink-surface.test.ts`.
- **AC22** — Opening another board, "Annuler" and "Tout effacer" leave the instruments where they are. Checked by a unit
  test in `tests/unit/whiteboard-boards.test.ts` (another board) and `tests/unit/ink-surface.test.ts` (undo, clear).
- **AC23** — On the whiteboard, "Géométrie" then "Compas", the pen red, and one turn of the _draw_ grip: one stroke is
  kept, and is still there after a reload, the compass gone. "Enregistrer", the ruler and the compass shown, gives a PNG
  red all round the circle, its seam included, and the board's paper at its centre and under the instruments, with no
  request leaving the page. Checked by an end-to-end test in `tests/e2e/smoke.spec.ts`, in Chromium and WebKit.
- **AC24** — On the whiteboard, "Géométrie" then "Règle": a drag on the ruler draws nothing, one just above its top edge
  draws one stroke; the set square still does the same, chosen in the menu. Checked by an end-to-end test in
  `tests/e2e/smoke.spec.ts`, the existing set square steps and the picture test going through the menu.
- **AC25** — On the real board, in Chrome and Safari: one finger lays, moves, turns, opens and draws with each instrument;
  the ink keeps up with the finger; circles look round and even, with no mark at the seam; the figures and the pill read
  from the back of the room; the dock stays on one row, and "Géométrie" stays readable while its menu is open. Checked
  by the lines added to `MANUAL-TESTS.md`.

## Texts

The button and the menu's heading reuse `dock.geometry` ("Géométrie", "Geometrie"). New, under `dock.instruments`:

| Key         | French  | German     |
| ----------- | ------- | ---------- |
| `compass`   | Compas  | Zirkel     |
| `ruler`     | Règle   | Lineal     |
| `setSquare` | Équerre | Geodreieck |

"Geodreieck", not "Winkel": the set square carries a protractor and its 0 in the middle, which is what a German-speaking
class calls so.

The opening is no text to translate: `Intl.NumberFormat` in the app's language (`i18n.locale`), in centimetres, one
decimal at most, writes "5 cm" and "5,3 cm". The angle stays "45°".

## Tests

Seams, existing unless said:

- `tests/unit/ruler.test.ts` and `tests/unit/compass.test.ts`, new: the pure rules of each instrument, as
  `tests/unit/set-square.test.ts` does for the set square, which stays as it is (AC8, AC9, AC12–AC17, AC19).
- `tests/unit/ink-surface.test.ts`: a pointer on each instrument, beside the existing "with the set square on it"
  (AC7–AC12, AC15, AC17, AC18, AC20–AC22).
- `tests/unit/dock.test.ts`: the menu, its texts, the focus (AC1–AC6). `tests/unit/icons.test.ts`: the new icons, already
  covered through `INK_ICON` (AC1).
- `tests/unit/whiteboard-boards.test.ts`: another board opened (AC22). The tests that read `hasSetSquare` follow the
  page's state as it becomes.
- `tests/e2e/smoke.spec.ts`: a circle kept and saved, the ruler, the set square through the menu (AC23, AC24), with
  `drawStroke`, `strokeCounts`, `readPicture` and `recordRequests`.

Lines to change and add in `MANUAL-TESTS.md`, in **4. Drawing**. The heading "The set square, on the whiteboard only:"
becomes "The instruments, on the whiteboard only:", and its first line becomes these two:

- [ ] "Géométrie" in the dock: its menu opens with "Règle", "Équerre", "Compas", each as big as a finger with its picture
      and its name. One tap on "Équerre": the menu closes, "Géométrie" shows pressed. Open the menu again: "Équerre" is
      pressed, and "Géométrie" stays readable on the dock. One tap on "Équerre": it goes, "Géométrie" no longer pressed.
- [ ] The set square lies in the middle of the board, level: a pale triangle, its centimetres from 6 to 0 to 6 along its
      long edge, the protractor's arc with its ticks every 10° and 30°, 60°, 90°, and the round handle on its right
      corner.

After "Open another board from "Tableaux": the set square stays where it was…":

- [ ] "Règle": a pale ruler in the middle, level, 0 to 20 along its top edge, its figures read from the back of the room;
      1 cm on it is one square of "Carreaux 1 cm". Split in two halves, the whole ruler fits in the pane.
- [ ] With one finger, slide the ruler to put its 0 on a dot, then drag its handle until its edge meets another dot: it
      turns about its 0, its angle showing. Draw along the edge: a straight line joins the dots. The same along its
      bottom edge, and with the highlighter.
- [ ] "Compas": its point in the middle, its pencil 5 cm to the right, three round grips a finger wide, the pencil's
      black. From the back of the room, the point and the pencil show.
- [ ] A pupil turns the black grip once round with one finger, not carefully: the ink follows with no lag, the circle is
      round, closes by itself, and shows no gap, bump or thin place where it closes. The same with the thick
      highlighter: no darker patch at the seam. "Annuler": the circle goes at once.
- [ ] Drag the outer grip: the pencil follows, the opening shows in a black pill, lands on 4 cm, 4,5 cm, 5 cm; nothing is
      drawn. Put the pencil on a dot already drawn: the arc then goes through it.
- [ ] Build an equilateral triangle: a segment with the ruler, the compass's point on one end and its pencil on the
      other, an arc, the compass moved to the other end with the same opening, an arc: they cross; join them with the
      ruler.
- [ ] The eraser chosen, turn the compass: it draws with the pen, and the eraser stays chosen. Then rub out part of the
      circle: the rest stays.
- [ ] The three out together: a finger where two overlap takes the one on top, which comes forward. Write inside the
      circle and between them: free writing. Zoomed to 25 % and 400 %, each grip still takes a finger.
- [ ] Open another board: the ruler and the compass stay. They are in no board's picture and in no PNG; after a reload,
      they are gone.
- [ ] The same in Safari. At 1920 pixels, split, the dock stays on one row, as before; in German, "Geometrie", "Lineal",
      "Geodreieck", "Zirkel".

In **5. Drawing over the shared screen**, after "The cover over a shared slide…":

- [ ] "Rideau" pressed, on the MacBook's screen: leave the mouse over it: it stays white on black, easy to read.

## Out of scope

- The instruments over a shared screen, the document camera's picture or a worksheet: the set square is not there
  either; the three would go there together.
- Measuring for the pupil: a length shown while a line is ruled, or lines landing on whole centimetres. Reading the ruler
  is the exercise.
- Typing an opening or a length; a ruler of another length; graduations every millimetre, too close to read on the
  board.
- Instruments that stick to one another, such as the set square sliding along the ruler for parallels: it is slid by
  hand.
- The circle shown dotted before it is drawn, filled circles, and other shapes.
- Keeping the instruments on the board across a reload.
- Anything more with "Sélection" (R5) than this: a finger on an instrument takes the instrument, but where a selection's
  frame, handle or bar lies over it, which take the finger first; a loop is never ruled along an edge; the compass draws
  with the pen, as with the eraser, and what is selected stays selected. A circle moved, enlarged or copied stays even
  all round, whatever its size.
