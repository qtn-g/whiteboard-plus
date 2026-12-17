import { Jadis } from '@jadis/core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';

import { launcherApp } from '../../src/apps/launcher/launcher.manifest';
import { registerApps } from '../../src/apps/registry';
import { whiteboardApp } from '../../src/apps/whiteboard/whiteboard.manifest';
import { layout } from '../../src/services/layout/layout.service';
import { WbShell } from '../../src/shell/shell';

import type { WbPane } from '../../src/shell/pane';

const panesOf = (shell: WbShell): WbPane[] => [
  ...(shell.shadowRoot?.querySelectorAll<WbPane>('jl-split-view > wb-pane') ?? []),
];

const appOf = (pane: WbPane | undefined): Element | null | undefined =>
  pane?.shadowRoot?.querySelector('.app')?.firstElementChild;

// The shell follows the app's one layout service: each test sets the layout it starts from.
describe('wb-shell', () => {
  beforeAll(() => {
    registerApps([launcherApp, whiteboardApp]);
  });

  afterEach(() => {
    document.body.replaceChildren();
  });

  it('shows one pane on the launcher, then two once split', async () => {
    layout.unsplit(layout.current().focusedPaneId);
    layout.openApp(launcherApp.id);
    const shell = document.body.appendChild(new WbShell());
    await Jadis.settled();

    expect(panesOf(shell).map((pane) => pane.slot)).toEqual(['start']);
    expect(appOf(panesOf(shell)[0])?.localName).toBe('wb-launcher-app');

    layout.split();

    expect(panesOf(shell).map((pane) => pane.slot)).toEqual(['start', 'end']);
  });

  it('swaps the panes by their slots, each app keeping its element', async () => {
    layout.split();
    const shell = document.body.appendChild(new WbShell());
    await Jadis.settled();
    layout.openApp(whiteboardApp.id, layout.current().panes[0]?.id);
    const [left, right] = panesOf(shell);
    const leftApp = appOf(left);

    layout.swap();

    expect(left?.slot).toBe('end');
    expect(right?.slot).toBe('start');
    expect(appOf(left)).toBe(leftApp);
  });

  it('removes a closed pane and its app, the other pane taking the whole width', async () => {
    layout.split();
    const shell = document.body.appendChild(new WbShell());
    await Jadis.settled();
    const [kept, closed] = layout.current().panes;
    const keptPane = panesOf(shell).find((pane) => pane.pane.get()?.id === kept?.id);
    const keptApp = appOf(keptPane);

    layout.unsplit(kept?.id ?? '');

    expect(panesOf(shell)).toEqual([keptPane]);
    expect(keptPane?.slot).toBe('start');
    expect(appOf(keptPane)).toBe(keptApp);
    expect(panesOf(shell).some((pane) => pane.pane.get()?.id === closed?.id)).toBe(false);
  });
});
