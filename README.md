# Whiteboard+

The classroom's interactive board: screen sharing, a whiteboard, annotations and PDF worksheets, made for touch and
working offline. In French and German.

**Open it: <https://qtn-g.github.io/whiteboard-plus/>**

Chrome offers to install it as an app (the icon in the address bar); in Safari, File → Add to Dock. Once opened, it
works with no network.

Boards and worksheets are kept in the browser of the computer they were made on (IndexedDB). Nothing is sent to a
server. A backup file ("Sauvegarder", in the cog's menu on the apps) carries them to another computer; it is not
encrypted, so keep it as you keep your paper copies.

## Develop

Node 24 (see `.nvmrc`).

```bash
npm ci
```

```bash
npm run dev
```

```bash
npm run check
```

```bash
npm run test:e2e
```

`npm run check` runs the lint, the type check and the unit tests; `npm run test:e2e` builds the app and runs the
end-to-end tests in Chromium and WebKit. CI runs both on every pull request, and deploys `master` to GitHub Pages once
they pass. What the tests cannot check, on a real board and in Safari, is in [MANUAL-TESTS.md](MANUAL-TESTS.md).
