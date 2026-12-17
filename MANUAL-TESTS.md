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
- [ ] The Mac in dark mode: Whiteboard+ stays light.

## 2. Touch on the board

macOS reports the board's touch as one mouse pointer.

- [ ] Every button works with one tap of a finger: no double tap, no long press, no hover needed.
- [ ] The toolbar and each pane's bar sit at the bottom, within reach of a child standing at the board.
- [ ] The divider moves under a finger; 30 / 70, 50 / 50, 70 / 30 and "Inverser" each work with one tap.

## 3. Screen sharing

- [ ] "Partager l'écran" the first time: the tip to share a window shows, then the browser's picker.
- [ ] Share the Keynote, PowerPoint or PDF window: it shows on the left, the app in use stays on the right.
- [ ] Share the entire screen while the board mirrors the Mac: the mirror loop shows, as the tip warned.
- [ ] The browser's own "Stop sharing": the screen pane says the share stopped, and "Arrêter le partage" goes away.
- [ ] macOS without the permission (System Settings → Privacy & Security → Screen & System Audio Recording, browser
      off): the help with the three steps shows. Allow it, restart the browser: sharing works.
- [ ] Reload during a share: the screen pane shows its big share button again.

## 4. Drawing

- [ ] Whiteboard: draw fast circles and writing. The line follows the finger, with no lag and no gaps.
- [ ] Pen, highlighter, eraser; the 8 colours; the 3 widths; undo, redo, "Tout effacer" then undo.
- [ ] A palm or a second finger on the board draws nothing.
- [ ] Lines are sharp on the board, and on the MacBook's screen after moving the window there.
- [ ] Draw, then let go outside the window, or press Cmd-Tab mid-stroke: the stroke ends; the next tap draws normally.
- [ ] Highlighter over a slide: the text shows through.

## 5. Drawing over the shared screen

- [ ] "Dessiner" on the screen pane: the tools show along its bottom; draw around a word of the slide.
- [ ] Change the split (30 / 70, 70 / 30): the ink stays on the word.
- [ ] Move the shared window between the MacBook's screen and the board: the ink stays on the word.
- [ ] "Figer", then scroll the document: the frozen slide stays under the ink. "Reprendre": the live screen again.
- [ ] "Enregistrer": a PNG of the slide and the ink lands in Downloads, named `Whiteboard+ <date> <time>.png`.
      In Safari too.
- [ ] "Terminer" then "Dessiner": the ink is still there.
- [ ] "Changer" with ink over the screen: it asks first; "Garder le dessin" keeps it.

## 6. Boards are kept

- [ ] Draw on the whiteboard, close the browser, open Whiteboard+ again: the same panes, the same board, the same ink.
- [ ] "Tableaux": the boards show by their picture; "Nouveau tableau" starts an empty one; open the earlier one.
- [ ] Two whiteboards side by side: they never show the same board.
- [ ] Remove a board: it asks first, and it is gone after a reload.
- [ ] The tool, colour and width chosen last are the first ones after a reload.

## 7. Languages

- [ ] "DE" in the toolbar: every text in German, the browser's own texts too (dialogs, toasts).
- [ ] Reload: still German. "FR": French again.

## 8. Without internet

- [ ] Open Whiteboard+ once with internet, then turn Wi-Fi off and quit the browser.
- [ ] Open it again: it starts, in both languages, and shares the screen and draws as before.
- [ ] Build a new version and serve it with internet back: "Nouvelle version disponible" shows and stays.
      Nothing reloads until "Mettre à jour" is tapped.

## 9. A whole lesson

- [ ] 45 minutes of use: switching apps, sharing, drawing, freezing, saving. Nothing slows down, nothing is lost.
