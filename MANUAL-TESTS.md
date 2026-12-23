# Manual tests: a Mac and a board

What the automated tests cannot check: a real board, a real screen capture, Safari, and a lesson's conditions.
Run through it before a release, on the teacher's MacBook with the board plugged in (image over HDMI or USB-C,
touch over USB), in **Chrome** first, then in **Safari**.

Note for each line: ✅ works, ❌ fails (what happened), or — not tried.

## 1. Install and start

- [ ] `npm run build && npm run preview`, then open the address in Chrome: the launcher shows, in French.
- [ ] Chrome offers to install Whiteboard+ (icon in the address bar). Once installed, it opens in its own window,
      with the blue icon in the Dock.
- [ ] Safari: File → Add to Dock. It opens in its own window.
- [ ] The Mac in dark mode: Whiteboard+ stays light, black on white, in Inter even with no internet.

## 2. Touch on the board

macOS reports the board's touch as one mouse pointer.

- [ ] Every button works with one tap of a finger: no double tap, no long press, no hover needed.
- [ ] The bar sits at the bottom, in the middle, within reach of a child standing at the board. Each pane's
      "Accueil" (a house), its app's name beside it, and its close button sit at the top of the pane.
- [ ] Tap "Accueil" at the top left of the whiteboard: the apps show in that pane, alone or split. A tap on the name
      beside it does nothing. On the apps, "Accueil" is not there, and nothing covers the heading "Applications".
- [ ] The cog at the top right of the apps: one tap opens its menu, "Sauvegarde" then "Langue", readable at the board;
      a tap outside closes it. Split, the cog sits beside the close button, and the menu is whole on the screen.
- [ ] "Accueil", with "Plus" on a board or in the bar of the timer: the apps show in the focused pane (a pane with
      ink asks first). On the apps, it is greyed in the bar.
- [ ] Move the window to the MacBook's own screen, split, share and draw over the screen: the bar stays on one row,
      whole on the screen, its buttons smaller but still named. A message ("Écran partagé"…) shows above the bar,
      never over it.
- [ ] The divider moves under a finger, between 15 % and 85 %, showing "42 / 58" while it moves. A double tap puts
      it back at 50 / 50. "Inverser les panneaux" works with one tap.
- [ ] Drag the divider on past 85 % towards the right edge: it resists, then snaps to the edge, the right pane
      greyed, "Lâcher pour fermer" in red. Let go: the right pane closes (a pane with ink asks first). Come back
      before letting go: it springs back to 85 / 15, both panes kept. The same towards the left edge.
- [ ] With a keyboard: Tab to the divider; the arrows move it by 5 %, Home and End to either end.
- [ ] With a keyboard: Tab into the bar; the arrows go from button to button, past hidden or greyed ones, Home and
      End to the first and the last. Enter on the pen in use opens its strip on the current colour, the arrows go along
      it, and Escape closes it and comes back to the pen.
- [ ] Split: the pane last tapped has a black outline, and the bar's tools draw in that pane only.
- [ ] Split, a small label above the end of the bar says where the tools draw: the side of the pane as an icon, then its
      app's icon and name ("Tableau blanc", "Écran partagé"…). Whiteboard on the left, timer on the right: tap the
      timer, and the label still says "Tableau blanc" with the left side, since the tools still draw there. A tap on the
      label does nothing; it goes while a strip or "Plus" is open, and there is none with one pane.
- [ ] At 1920 pixels, the bar on one row: "Stylo", "Surligneur", "Gomme", "Déplacer", "Annuler", "Rétablir", "Plus". On
      the apps, "Partager l'écran", "Diviser" and "Accueil" alone; on the timer, "Rideau" too. The same in German, the
      long names on two lines, never cut.
- [ ] A narrow pane (the divider near an end): the header buttons shrink to their icons, "Accueil" too; the
      app's name stays.
- [ ] The apps, from the back of the room: each tile's name and its line under it ("Écrire, dessiner, garder chaque
      tableau.") read without stepping closer; the grey square of its icon shows on the board's white.
- [ ] The apps on the whole board: four tiles to a row, a second row with "Minuteur" alone, the heading and the tiles
      in the middle, between the top and the bar. Split, the apps in a pane: two to a row; the divider near an end:
      one to a row, nothing cut and no scrolling sideways.
- [ ] A tile opens its app in its own pane with one tap anywhere on it, its icon, its name or its line. With a
      keyboard, Tab reaches each tile, a black ring shows round it, and Enter opens it.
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

## 3. Screen sharing

- [ ] "Partager l'écran", with "Plus" on a board or in the bar of the apps, the first time: the tip to share a window
      shows, then the browser's picker.
- [ ] Share the Keynote, PowerPoint or PDF window: it shows on the left in a framed window, the app in use stays on
      the right. The window's bar shows a red dot, the window's name (or "Fenêtre", "Écran entier", "Onglet"),
      "En direct" under it, then "Dessiner", "Autre fenêtre" and "Arrêter"; the pane shows no header of its own.
- [ ] While it shares, neither the bar nor "Plus" has "Partager l'écran": the window's bar stops the share.
- [ ] "Autre fenêtre", then pick another window: the bar says "Choix d'une fenêtre…" and the picture dims while the
      picker is open; the new window shows, and the share never stopped.
- [ ] "Autre fenêtre", then "Annuler" in the picker: the same window shows again, with no message.
- [ ] "Arrêter" in the bar: the share stops, the whiteboard takes the whole board, and a message says "Partage
      arrêté" with "Partager à nouveau", which shares again.
- [ ] Close the screen's pane another way ("Plein écran" on the other pane): the share stops too
      (the browser's sharing bar goes), with the same message.
- [ ] Share the entire screen while the board mirrors the Mac: the mirror loop shows, as the tip warned.
- [ ] The browser's own "Stop sharing": the frame and the dot go grey, the bar says "Partage arrêté" with "Fermer",
      and the window "Le partage est arrêté" with "Partager à nouveau". "Fermer" gives the board back to the other
      pane.
- [ ] macOS without the permission (System Settings → Privacy & Security → Screen & System Audio Recording, browser
      off): the help with the three steps shows. Allow it, restart the browser: sharing works.
- [ ] Reload during a share: the screen pane shows its big share button again.

## 4. Drawing

- [ ] Whiteboard: draw fast circles and writing. The line follows the finger, with no lag and no gaps.
- [ ] In the bar: pen, highlighter, eraser, "Déplacer"; undo, redo, greyed when they can do nothing. "Plus", "Tout
      effacer" in red, then undo: the ink is back. The pen and the highlighter show their own colour, filled when in
      use, a line of it when not; the eraser and "Déplacer" are black when in use.
- [ ] Tap the pen in use, or the tab above it: a strip opens with the 6 colours, named, the chosen one ringed, and the 3
      widths. Tap a colour: the strip closes and the pen shows it. The highlighter's strip has yellow, green, pink and
      blue, and keeps its own colour when the pen's changes.
- [ ] In the same strip, tap a width: it closes, and the pen and the highlighter both draw with it. A tap outside, a
      second tap on the tool, or Escape, closes a strip and changes nothing.
- [ ] The eraser in use: the tab above it shows a line, not dots, and nothing else in the bar moves. The pen again: its
      tab shows its 6 colours, the current one bigger.
- [ ] Write "maison" in one stroke with the pen, medium. The eraser, then rub over the "n" only: the "n" goes under the
      finger as it moves, "maiso" stays, sharp, its ends round, nothing else of it moving. "Annuler": the whole word is
      back; "Rétablir": the "n" goes again.
- [ ] Rub quickly back and forth across a page of writing, on the board: the ink goes all along the finger's path, with
      no dots left between, and with no lag behind the finger.
- [ ] Rub the end of a long line: it is shorter. Rub across a thick highlighter stroke over writing: a clean band goes,
      the rest stays see-through, the writing under it untouched.
- [ ] Rub out the dot of an "i" and a full stop: they go whole, no crumb left.
- [ ] Zoomed to 200 % then to 50 %: the eraser rubs a band as wide as a finger on the screen.
- [ ] The eraser's strip, one tap on the eraser in use: two choices, each as big as a finger with its picture and its
      name, "Par endroits" pressed. "Trait entier": the strip closes. Touch a word once: the whole stroke goes at once.
      Reload: the eraser's strip still has "Trait entier" pressed. Choose "Par endroits" again.
- [ ] In German, the eraser's strip says "Stellenweise" and "Ganzer Strich", nothing cut.
- [ ] Rub a word in half, then "Tableaux": the board's picture shows the half left. Back it up, restore it on another
      browser: the half is there.
- [ ] A second finger on the board draws nothing: the stroke under way goes, and the two fingers move the view.
- [ ] Lines are sharp on the board, and on the MacBook's screen after moving the window there.
- [ ] Draw, then let go outside the window, or press Cmd-Tab mid-stroke: the stroke ends; the next tap draws normally.
- [ ] Highlighter over a slide: the text shows through.
- [ ] Highlight printed words on a worksheet and writing on the board in yellow, green, pink and blue: the words read
      through, and each colour is told apart from the back of the room.
- [ ] A board with highlighter strokes made before this version looks the same, on the board, in its PNG and restored
      from an older backup.

Selecting the ink:

- [ ] "Plus", then "Sélection" (a lasso): "Plus" goes black with the lasso and "Sélection", and no tab shows. A tap on
      it opens the actions again; the pen gives "Plus" back.
- [ ] Write "chat" and "chien" apart. Draw a rough loop round "chat", a letter poking out: a dashed line follows the
      finger, then a dashed frame goes round the whole word, the round handle at its bottom right corner, the bar
      "Dupliquer", "Supprimer" and the 6 colours above it. From the back of the room, the frame and the bar's names
      read.
- [ ] Drag "chat" from inside its frame: it follows the finger with no lag, the bar hidden while it moves. "Annuler":
      it is back; "Rétablir": moved again.
- [ ] Drag the handle away: "chat" grows, its lines bolder, proportions kept; drag it back in: it shrinks, and stops
      before the handle is out of reach. "Annuler" once: the size before.
- [ ] Tap red in the bar above "chat": it turns red, still framed; "Annuler" once gives its colour back. The pen keeps
      its own colour, and so does the next stroke. A highlighter stroke selected and turned green stays see-through.
- [ ] "Dupliquer": a second "chat" lands just below and to the right, framed; drag it away. "Supprimer": it goes.
- [ ] Tap on "chien" with "Sélection": the stroke tapped is framed alone. Tap on the empty board: the frame goes.
- [ ] Write the date at the very top, beside the pane's name, and select it; then select writing from the top of the
      board down to the tools: each time the selection's bar shows whole, clear of the pane's name and of the tools,
      and its buttons and colours take the finger.
- [ ] Split, the divider near an end, then the same with a worksheet: select a word in the narrow pane. The bar's two
      buttons go one under the other, the colours on two or three rows, whole, and all take the finger. Between a
      worksheet's ‹ and ›, in the narrowest pane, the two buttons may show their icon alone.
- [ ] Drag a selection against a worksheet's top or left edge: it stops there. Zoomed to 200 % then 50 %, the frame,
      handle and bar keep their size on the screen; two fingers or the trackpad move the board and the frame with it.
- [ ] The set square shown: a loop and a move work beside it; the handle and the bar over it take the finger; elsewhere
      on it, the finger moves the set square.
- [ ] Draw a circle with the compass, select it and enlarge it as far as it goes: it stays even all round, with no mark
      where it closes. Something selected, turn the compass: it draws with the pen, and the selection stays.
- [ ] While moving a selection, Cmd-Tab: the words go back where they were, still framed.
- [ ] Choose the pen: the frame goes. Select, then "Enregistrer" and "Tableaux": no frame in the PNG nor in the board's
      picture. Reload: no frame, the words where they were moved.
- [ ] On a board full of writing, select half of it with one loop, and move and enlarge it: it follows the finger with
      no lag, in Chrome and in Safari.
- [ ] In German, the selection's bar says "Duplizieren" and "Löschen", and "Mehr" says "Auswahl" while it is on. The
      tools stay on one row at 1920 pixels and on the MacBook's own screen, split.

Zoom, on the whiteboard and on a worksheet:

- [ ] On the board, if it reports more than one finger: spread two fingers apart, the board zooms in around them;
      move them together, it slides. Lift them: one finger draws again.
- [ ] On the MacBook's trackpad: pinch zooms around the pointer, two fingers slide the board. A mouse's wheel slides
      it, with Ctrl it zooms. The page itself never zooms or scrolls.
- [ ] "Déplacer": "−", the zoom ("100 %"), "+" show above it, and with no other tool. Each tap goes one step, from
      25 % to 400 %, "−" and "+" greyed at the ends; a tap on the zoom goes back to 100 %, at the board's first
      screen. Reload: the tool used before "Déplacer" is on.
- [ ] Zoomed in, write small: the pen keeps its width on the screen. Back at 100 %, the writing is small and sharp.
- [ ] The grid of dots moves and grows with the ink. On a blank board, slide right and
      down: there is room to write up and left of where it opened, as on the other sides.
- [ ] Open another board from "Tableaux": it shows at 100 %, on its first screen.
- [ ] Over the shared screen, "Figer" is in the place of "Déplacer": no zoom shows, and two fingers or the trackpad
      move nothing.

Backgrounds, on the whiteboard only:

- [ ] "Plus", then "Fond": "Fond de page" opens in its place with 7 pictures, each as big as a finger with its name:
      Blanc, Points, Lignes 1P–2P, Lignes, Carreaux 5 mm, Carreaux 1 cm, Portée. The board's own is ringed in black. One
      tap on another: it closes and the board shows it.
- [ ] Writing on the lines with a finger: "Lignes 1P–2P", then write "Le chat dort." on the board with a finger.
      Each row has its four lines, the baseline darker, the band between the x-height and the baseline lightly
      shaded; a child's letters fit between them, read from the back of the room, and the ink reads above the lines.
- [ ] Lines, squares and staves stay hairlines and light grey zoomed in to 400 % and out to 25 %; they move with the
      ink and go on every way the board slides. Only the dots thin out, zoomed far out.
- [ ] Measure a square of "Carreaux 1 cm" on the board with a ruler: write down how big it is (40 px at 100 %), to
      tune it.
- [ ] Undo and "Tout effacer" leave the background as it is. Reload: each board shows its own background again. A new
      board with only a background chosen is kept. A board kept before this version shows the dots.
- [ ] "Tableaux": each board's picture shows its background behind its ink.
- [ ] Over the shared screen, "Plus" shows no "Fond" and no "Géométrie".

The instruments, on the whiteboard only:

- [ ] "Plus", then "Géométrie": "Règle", "Équerre", "Compas" open in its place, each as big as a finger with its picture
      and its name. One tap on "Équerre": it closes. "Plus" again: "Géométrie" shows pressed, still readable, and in it
      "Équerre" is pressed. One tap on "Équerre": it goes, "Géométrie" no longer pressed.
- [ ] The set square lies in the middle of the board, level: a pale triangle, its centimetres from 6 to 0 to 6 along its
      long edge, the protractor's arc with its ticks every 10° and 30°, 60°, 90°, and the round handle on its right
      corner.
- [ ] Moving and turning the set square on the real board with one pointer: drag its body with one finger, it follows
      the finger; drag its handle round, it turns about the middle of its long edge, its angle shows above it while it
      turns, and it lands on 15°, 30°, 45°… when it comes near. A tap on it, the pen chosen, draws nothing.
- [ ] Two fingers on it, if the board reports them: the view zooms and slides as anywhere else. The set square grows
      and shrinks with the zoom; at 100 %, 1 cm on it is one square of "Carreaux 1 cm".
- [ ] Straight lines along it: with the pen, start a stroke a finger's width from its long edge and draw roughly
      along it: the line is straight, against the edge, from where it started to where the finger left, never past the
      edge's ends. The same along each leg, and with the highlighter. Away from it, strokes are free as before. The
      eraser erases beside it as anywhere. Undo, the eraser and "Tableaux" treat the line as any stroke.
- [ ] Open another board from "Tableaux": the set square stays where it was. It is in no board's picture and in no
      PNG; after a reload, it is gone.
- [ ] "Règle": a pale ruler in the middle, level, 0 to 20 along its top edge, its figures read from the back of the
      room; 1 cm on it is one square of "Carreaux 1 cm". Split in two halves, the whole ruler fits in the pane.
- [ ] With one finger, slide the ruler to put its 0 on a dot, then drag its handle until its edge meets another dot: it
      turns about its 0, its angle showing. Draw along the edge: a straight line joins the dots. The same along its
      bottom edge, and with the highlighter.
- [ ] "Compas": its point in the middle, its pencil 5 cm to the right, three round grips a finger wide, the pencil's
      black. From the back of the room, the point and the pencil show.
- [ ] A pupil turns the black grip once round with one finger, not carefully: the ink follows with no lag, the circle is
      round, closes by itself, and shows no gap, bump or thin place where it closes. The same with the thick
      highlighter: no darker patch at the seam. "Annuler": the circle goes at once.
- [ ] Drag the outer grip: the pencil follows, the opening shows in a black pill, lands on 4 cm, 4,5 cm, 5 cm; nothing
      is drawn. Put the pencil on a dot already drawn: the arc then goes through it.
- [ ] Build an equilateral triangle: a segment with the ruler, the compass's point on one end and its pencil on the
      other, an arc, the compass moved to the other end with the same opening, an arc: they cross; join them with the
      ruler.
- [ ] The eraser chosen, turn the compass: it draws with the pen, and the eraser stays chosen. Then rub out part of the
      circle: the rest stays.
- [ ] The three out together: a finger where two overlap takes the one on top, which comes forward. Write inside the
      circle and between them: free writing. Zoomed to 25 % and 400 %, each grip still takes a finger.
- [ ] Open another board: the ruler and the compass stay. They are in no board's picture and in no PNG; after a reload,
      they are gone.
- [ ] The same in Safari. In German, "Geometrie", "Lineal", "Geodreieck", "Zirkel".
- [ ] Whiteboard: "Plus" shows "Enregistrer", greyed on an empty board. Draw across the whole board, zoom in to 200 %
      and slide to a corner, then "Plus" and "Enregistrer": a PNG lands in Downloads at once, named `Whiteboard+ <date>
      <time>.png`. Open it: the whole board, all the ink, on the board's off-white paper and
      its background, sharp; no set square, even shown.
- [ ] Print that PNG on the school's printer: the writing and the lines read as on the board.
- [ ] What "Plus" opens is whole on the screen at 1920 pixels and on the MacBook's screen, every action with its icon
      and its name, in two groups. The same in German ("Auf der Tafel", "Auf dem Bildschirm", "Speichern").

## 5. Drawing over the shared screen

- [ ] "Dessiner" in the window's bar: it reads "Terminer", pressed. The label above the bar says "Écran partagé",
      "Figer" takes the place of "Déplacer", and "Plus" has "Enregistrer"; draw around a word of the slide.
- [ ] Tap the whiteboard: the tools draw on the board again, the label says "Tableau blanc", and the ink on the screen
      stays. Tap the screen while not drawing on it: the tools keep drawing on the board.
- [ ] Drag the divider to 30 % then 70 %: the ink stays on the word.
- [ ] Move the shared window between the MacBook's screen and the board: the ink stays on the word.
- [ ] "Figer", then scroll the document: the frozen slide stays under the ink, and the button reads "Reprendre",
      black, the pen still in use. "Reprendre": the live screen again.
- [ ] Over the live and the frozen slide, rub out part of a circle: the circle is cut, the slide under it untouched;
      "Enregistrer" shows the slide where the ink was.
- [ ] Over the live and the frozen slide, select a circle and move it onto another word: the slide stays still under
      it. "Autre fenêtre": the frame goes with the ink.
- [ ] "Enregistrer": a PNG of the slide and the ink lands in Downloads, named `Whiteboard+ <date> <time>.png`.
      In Safari too.
- [ ] "Terminer" then "Dessiner": the ink is still there.
- [ ] "Autre fenêtre" with ink over the screen: it asks "Effacer le dessin ?" first; once another window is
      chosen, the ink is gone. Cancelled in the picker, the ink stays.
- [ ] "Arrêter" with ink over the screen: it asks "Arrêter le partage ?"; "Continuer le partage" keeps both,
      "Arrêter et effacer" stops the share and says so. The same with "Plein écran" on the other pane.
- [ ] The cover over a shared slide: split, the whiteboard beside a shared slide, the screen's pane focused. "Plus",
      then "Rideau": it shows pressed in "Plus", and an opaque sheet hides the slide under the window's bar, which
      stays in reach. Drag its edge down with one finger: the slide shows line by line, the rest stays hidden. A tap or
      a stroke on the sheet, drawing on the screen, does nothing. The share window, on the other screen, shows the
      slide whole. "Rideau" again: the slide shows whole. Focus the whiteboard: "Rideau" covers it the same, under its
      header; on the apps, there is no "Rideau". Open another app in a covered pane, or reload: the cover is gone.
- [ ] "Rideau" pressed, on the timer, on the MacBook's screen: leave the mouse over it: it stays easy to read.

## 6. The document camera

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
- [ ] Rub out part of a circle over the camera's picture: the circle is cut, the sheet under it untouched.
- [ ] Over the camera's picture, select an arrow, enlarge it and turn it red from the bar above it: the sheet under it
      untouched.
- [ ] "Figer", take the book away: the class still sees it, the ink on it; write more. "Reprendre": the desk again,
      the ink there. "Plus", "Enregistrer": a PNG of the picture and the ink lands in Downloads, named
      `Whiteboard+ <date> <time>.png`.
- [ ] "Autre caméra" with ink: "Effacer le dessin ?"; "Garder le dessin" keeps it all.
- [ ] Pull the document camera's cable out while it shows: "La caméra s’est arrêtée" and "Rallumer la caméra". Plug
      it in, tap it: the picture and the ink are back. The same while frozen: the frozen picture stays and saves, the
      header says "Caméra arrêtée".
- [ ] Close the pane with ink: it asks first; confirmed, the pane goes and the camera's light goes out at once. The
      same with "Accueil".
- [ ] Split, a camera in each pane, the document camera on the left, the Mac's own on the right: both live, each with
      its own ink.
- [ ] Camera blocked in macOS (System Settings → Privacy & Security → Camera, browser off): "La caméra n’a pas
      démarré" with the three steps. Allow it, restart the browser: it works. Refuse the browser's question: the same
      heading, with "Réessayer".
- [ ] FaceTime or Photo Booth using the document camera: note whether the camera shows in both or "La caméra est déjà
      utilisée" shows; either is right.
- [ ] No camera at all (the MacBook's lid closed on an external screen, the document camera unplugged): "Aucune caméra
      trouvée".
- [ ] "Plus", "Rideau" over the camera's pane: it covers the picture under the header, as on a board.
- [ ] Safari: the same, from "Allumer la caméra" (Safari asks, and asks again after a reload unless allowed for good in
      Safari → Settings → Websites → Camera) to "Enregistrer", which downloads.
- [ ] "Deutsch": "Dokumentenkamera", "Kamera ausgeschaltet", "Kamera einschalten", "Andere Kamera".

## 7. Boards are kept

- [ ] Draw on the whiteboard, close the browser, open Whiteboard+ again: the same panes, the same board, the same ink.
- [ ] The whiteboard's header shows the board's name, and "Enregistré sur ce Mac" once something is drawn on it (a
      new, empty board is not kept). "Tableaux": tiles of one size, "Nouveau tableau" first, then each board by its
      picture, name and date, in line. The board shown here is ringed, "Ouvert ici"; a tap on it only closes the list.
      "Nouveau tableau" starts an empty one; a tap on the earlier one's tile opens it.
- [ ] Split, a whiteboard in each pane: the other pane's board says "Ouvert à côté", greyed, and cannot be opened or
      removed.
- [ ] Two whiteboards side by side: they never show the same board.
- [ ] Remove a board with the bin beside its name: it asks first, and it is gone after a reload.
- [ ] The tool, colour and width chosen last are the same after a reload.

## 8. The timer

- [ ] "Minuteur" on the apps, with its icon and "Compte à rebours, chronomètre, horloge.": one tap opens it in that
      pane; split, it opens beside the app in use.
- [ ] Readable from the back: the timer full screen on the board, "10" in the durations. From the back of the room,
      the digits and "sur 10 minutes" read without stepping closer, and the black ring empties as time passes.
- [ ] Beside the whiteboard: split, the timer in one pane, the whiteboard in the other, the divider at 50 %, then
      near either end. The digits stay whole on one line, never cut; a very narrow pane scrolls, its buttons show
      their icon alone. Drawing on the whiteboard does not stop the countdown.
- [ ] Every control is one tap of a finger: the modes, the durations, "Pause" then "Reprendre", "+1 min" (the time
      left and "sur N minutes" grow), "Recommencer", "Autre" then − and + and "Démarrer". No keyboard needed.
- [ ] Reload while running: start "5", wait a minute, reload (Cmd-R). The countdown shows the right time and goes
      on. Pause it, reload: still paused on the same time. Swap the panes, split, full screen: the time is right.
- [ ] Leave it in a background tab or behind another window for two minutes: back, the time is right at once.
- [ ] The chime on the board's speakers: the Mac's sound out through the board (HDMI or USB-C), "1 min", wait. A soft
      chime plays once, heard at the back of the room; the digits say 0:00 and "Temps écoulé", the ring is empty, and
      it stays so until a duration, "Recommencer" or "+1 min" ("+1 min" starts a new minute).
- [ ] Hidden for long: start "10", then cover the browser's window whole (Keynote or a video full screen) or open
      another tab, and wait. The chime plays at 0:00, not up to a minute late.
- [ ] Reload while "5" runs, then touch nothing: in the installed app, the chime plays at the end. In a browser tab
      that refuses it, one tap anywhere in the timer (a mode, the pane) is enough for the chime to play.
- [ ] Close the Mac's lid while "1 min" runs, open it two minutes later: "Temps écoulé", with no sound.
- [ ] "Son" off: the end shows "Temps écoulé" with no sound. Still off after a reload.
- [ ] Start "1 min", quit the browser, open it again two minutes later: "Temps écoulé", with no sound.
- [ ] Start "3", go to "Chronomètre" and "Horloge" and back: the countdown went on, and chimed at its end. The
      stopwatch counts, pauses and resets ("1:00:00" after an hour); the clock shows "14:05", 24 hours, no seconds.
- [ ] The pane's header says "Minuteur · 10 min", "Chronomètre" or "Horloge".
- [ ] macOS "Reduce motion" on (Accessibility → Display): at the end, nothing blinks.
- [ ] "Deutsch": "Timer", "Stoppuhr", "Uhr", "von 10 Minuten", "Zeit abgelaufen", "Timer · 10 Min.", with no reload.
- [ ] Close the timer's pane: nothing asks first. Open the timer again: a new countdown, not started.

## 9. PDF worksheets

Have at hand: a scanned worksheet of about 10 MB (several pages, scanned at 300 dpi), a worksheet scanned in black and
white on the school's copier, a worksheet exported from Word or Pages, a PDF protected by a password, a PDF over 30 MB,
and a photo.

- [ ] "Fiches PDF" on the apps, with its page icon and "Ouvrir une fiche et écrire dessus, page par page.": one tap
      opens it, with the big "Ouvrir une fiche PDF" button; split, it opens beside the app in use.
- [ ] "Ouvrir une fiche PDF": the Finder's picker offers PDFs only. Pick the scanned 10 MB worksheet: it opens on its
      first page within a few seconds, as wide as the pane, on a light grey ground. The header says its name without
      ".pdf", "· 1 / 4" (its page and its page count) and "Enregistré sur ce Mac".
- [ ] Drag a PDF from the Finder onto the pane, on the button or anywhere else in it, also while a worksheet shows:
      the pane says "Déposez le PDF pour l’ouvrir", and the PDF opens. Dropped beside the pane, nothing opens in its
      place.
- [ ] The scanned page is sharp on the board: its small print reads from the front row, not blurred. Zoom in with
      "Déplacer" or with two fingers: after a moment, the page is drawn sharp again at that zoom.
- [ ] The worksheet scanned in black and white on the copier opens with its print, not as a white page; also with the
      Wi-Fi off.
- [ ] The large ‹ and › on the page's edges, one tap each, turn the pages quickly; ‹ is greyed on the first page and
      › on the last. Each page opens as wide as the pane, from its top. The next page shows at once (drawn ahead).
- [ ] Writing on it at the board: pen, highlighter over the printed words (they show through), eraser (rubbing out
      part of a word leaves the printed text under it whole), colours, widths, undo, redo and "Tout effacer" work on
      the page shown only. Write on page 2, go to page 3 and back: the ink is on page 2 alone, on the same words.
- [ ] Write a note over the printed text, select it and move it into the margin: the printed text shows again. Turn to
      page 3 and back: no frame, the note in the margin. "Toute la fiche en PDF": the note in the margin.
- [ ] The ink stays on the words: split the screen, drag the divider to 30 % then 70 %, zoom in and out, move the
      window to the MacBook's screen and back. "Déplacer", or two fingers, slides the page down to its last lines, never
      out of view.
- [ ] "Plus", "Enregistrer" on a worksheet: the dialog "Enregistrer « … »" opens, readable from the back of the
      room, "Toute la fiche en PDF" greyed with "Préparation du PDF…" for a moment, then on. "Cette page en image": a
      PNG of the page shown with its ink lands in Downloads, the whole page, even zoomed in; the dialog closes.
- [ ] Chrome: write on pages 1 and 3 of the scanned 10 MB worksheet, with the pen and the highlighter, then "Plus" →
      "Enregistrer" → "Toute la fiche en PDF": the PDF is ready within 10 seconds; the Mac's save window opens on
      "<name> annotée <date> <time>.pdf"; pick a USB key. "PDF enregistré" shows. Open the file in Preview: every page,
      the ink on pages 1 and 3 on the same words, the highlighted words showing through, page 2 as in the file.
- [ ] Print that PDF: the worksheet exported from Word or Pages prints its text as sharp as the original, the ink over
      it; in Preview, its text can still be selected.
- [ ] Cancel the save window: the dialog stays, nothing is said. Pull the USB key out while it writes: "PDF non
      enregistré", and the dialog stays to try again.
- [ ] A landscape worksheet scanned sideways (a page turned in its file): write on it, save it as PDF, open it in
      Preview: the ink is on the same words.
- [ ] Safari: "Toute la fiche en PDF" downloads the PDF at once into Downloads (Safari does not open it in a tab), and
      "« … » est dans les téléchargements." shows. The whiteboard's "Enregistrer" downloads its PNG too.
- [ ] "Deutsch": "„…“ speichern", "Diese Seite als Bild", "Ganzes Arbeitsblatt als PDF", "PDF gespeichert".
- [ ] Reload (Cmd-R) after writing on page 3: the same worksheet opens on page 3 with all its ink. Quit the browser
      and open it again: the same.
- [ ] "Fiches" in the header: the worksheets opened before, the newest first, each with its first page's picture and
      its name. A tap opens one on the page shown last. The bin asks first, then the worksheet is gone, also after a
      reload. Open the same file twice: two worksheets, each with its own ink.
- [ ] Split, the worksheets in both panes: the one shown beside says "Ouverte à côté", greyed, and cannot be opened
      twice or removed.
- [ ] Refused, with a clear message, and nothing added to the list: the photo ("Ce fichier n’est pas un PDF."), the
      PDF over 30 MB ("Ce PDF dépasse 30 Mo."), the PDF with a password, and a PDF cut short (a copy of a PDF with its
      end removed).
- [ ] Safari: the same, from opening the scanned worksheet to the reload on page 3 and "Enregistrer". Then the Wi-Fi
      off, Safari quit and opened again: a worksheet still opens and turns its pages, the copier's black-and-white scan
      included.
- [ ] "Deutsch": "PDF-Arbeitsblätter", "PDF-Arbeitsblatt öffnen", "Auf diesem Mac gespeichert", "Arbeitsblätter",
      and the refusals in German.

## 10. Back up and restore

- [ ] On the apps, in the cog's menu: "Sauvegarde", "Sur ce Mac : N tableaux et M fiches.", "Sauvegarder" and
      "Restaurer", nothing cut. "Sauvegarder" closes the menu and opens the dialog.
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
- [ ] A large backup: 20 worksheets of nearly 30 MB each. "Sauvegarder" prepares it without the page freezing or
      reloading, saves it, and it restores on the other Mac with every worksheet and its pages.
- [ ] Chrome: "Enregistrer le fichier", then pull the USB key out while it writes: the file lands in Downloads, and
      the message says so.
- [ ] Refused with a message, nothing added: a PDF, a photo, a backup cut short (a copy with its end removed).
- [ ] Wi-Fi off: back up and restore as above.
- [ ] Every step with one tap of a finger at the board, the system's save and open windows included.
- [ ] "Deutsch": "Sicherung", "Sichern", "Wiederherstellen", the file `Whiteboard+ Sicherung <date> <time>.wbplus`,
      the question and the messages in German.

## 11. Languages

- [ ] On the apps ("Accueil"), the cog, "Langue", then "Deutsch": every text in German, the menu's too, and the
      browser's own texts too (dialogs, toasts). The tiles too: "Wandtafel", "Schreiben, zeichnen, jede Tafel
      behalten."; in a split pane, the longer German lines wrap inside their tiles.
- [ ] Reload: still German. The cog, "Sprache", then "Français": French again.

## 12. Without internet

- [ ] Open Whiteboard+ once with internet, then turn Wi-Fi off and quit the browser.
- [ ] Open it again: it starts, in both languages, and shares the screen, draws, runs the timer and opens a
      worksheet kept before, as before, and saves the whiteboard as a picture and a worksheet as a PDF.
- [ ] … and shows the document camera, draws on it and saves its picture.
- [ ] Build a new version and serve it with internet back: "Nouvelle version disponible" shows and stays.
      Nothing reloads until "Mettre à jour" is tapped.

## 13. A whole lesson

- [ ] 45 minutes of use: switching apps, sharing, drawing, freezing, saving. Nothing slows down, nothing is lost.
