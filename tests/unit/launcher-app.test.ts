import { Jadis } from '@jadis/core';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { APPS } from '../../src/apps/apps';
import { launcherApp } from '../../src/apps/launcher/launcher.manifest';
import { LauncherApp } from '../../src/apps/launcher/launcher-app';
import { registerApps } from '../../src/apps/registry';
import { screenApp } from '../../src/apps/screen/screen.manifest';
import { whiteboardApp } from '../../src/apps/whiteboard/whiteboard.manifest';
import { i18n } from '../../src/i18n/i18n';
import { platformWords } from '../../src/i18n/platform-words';
import { boards } from '../../src/services/boards/boards.service';
import { layout } from '../../src/services/layout/layout.service';
import { screenShare } from '../../src/services/screen-share/screen-share.service';
import { settings } from '../../src/services/settings/settings.service';
import { worksheets } from '../../src/services/worksheets/worksheets.service';

import type { JlButton, JlCard, JlIcon, JlMenu } from '@syware/jlib';
import type { AppLocale } from '../../src/types/i18n.types';

const renderLauncher = async (): Promise<LauncherApp> => {
  const launcher = document.body.appendChild(new LauncherApp());
  await Jadis.settled();
  return launcher;
};

const tilesOf = (launcher: LauncherApp): JlCard[] => [
  ...(launcher.shadowRoot?.querySelectorAll<JlCard>('.tile') ?? []),
];

/** What each tile says: its name, and what the app is for. */
const textsOf = (launcher: LauncherApp): string[][] =>
  tilesOf(launcher).map((tile) => [tile.heading.get(), tile.description.get()]);

const textOf = (launcher: LauncherApp, selector: string): string | null | undefined =>
  launcher.shadowRoot?.querySelector(selector)?.textContent;

// Not written: a locale kept would stay for the tests after the one that chose it.
const keepNoSetting = (): void => {
  vi.spyOn(settings, 'set').mockImplementation(() => undefined);
};

describe('wb-launcher-app', () => {
  afterEach(async () => {
    vi.restoreAllMocks();
    document.body.replaceChildren();
    await i18n.setLocale('fr');
  });

  it('shows a tile for each app registered but itself, and the next app once it is registered', async () => {
    registerApps([launcherApp, whiteboardApp]);
    expect(textsOf(await renderLauncher())).toEqual([['Tableau blanc', 'Écrire, dessiner, garder chaque tableau.']]);

    registerApps([screenApp]);
    expect(textsOf(await renderLauncher())).toEqual([
      ['Tableau blanc', 'Écrire, dessiner, garder chaque tableau.'],
      ['Écran partagé', 'Montrer une fenêtre de ce Mac et dessiner dessus.'],
    ]);
  });

  it('says what it is for under its heading, and each tile is one tap', async () => {
    const launcher = await renderLauncher();

    expect([textOf(launcher, 'h2'), textOf(launcher, '.lead')]).toEqual([
      'Applications',
      'Touchez une application pour l’ouvrir dans ce panneau.',
    ]);
    expect(tilesOf(launcher).map((tile) => tile.interactive.get())).toEqual([true, true]);
  });

  it('opens the app tapped in its own pane', async () => {
    const open = vi.spyOn(layout, 'openApp').mockImplementation(() => undefined);
    const launcher = new LauncherApp();
    launcher.appContext = {
      boards,
      layout,
      offerInk: () => undefined,
      paneId: 'right',
      screenShare,
      showHeading: () => undefined,
      worksheets,
    };
    document.body.append(launcher);
    await Jadis.settled();

    tilesOf(launcher)[1]?.events.emit('press');

    expect(open).toHaveBeenCalledWith(screenApp.id, 'right');
  });

  it('speaks German once chosen from its menu, and remembers it for the next visit', async () => {
    keepNoSetting();
    const launcher = await renderLauncher();
    const language = launcher.shadowRoot?.querySelector<JlMenu<AppLocale>>('.language');
    const button = launcher.shadowRoot?.querySelector<JlButton>('.language-button');
    expect([button?.label.get(), button?.hint.get(), language?.label.get()]).toEqual([
      'Français',
      'Langue : Français',
      'Langue',
    ]);
    expect(language?.items.get().map((item) => ('label' in item ? item.label : ''))).toEqual(['Français', 'Deutsch']);

    language?.events.emit('select', 'de');
    await vi.waitFor(() => expect(button?.label.get()).toBe('Deutsch'));

    expect(settings.set).toHaveBeenCalledWith('locale', 'de');
    expect(document.documentElement.lang).toBe('de');
    expect([textOf(launcher, 'h2'), textOf(launcher, '.lead')]).toEqual([
      'Anwendungen',
      'Tippen Sie auf eine Anwendung, um sie in diesem Bereich zu öffnen.',
    ]);
    expect(textsOf(launcher)).toEqual([
      ['Wandtafel', 'Schreiben, zeichnen, jede Tafel behalten.'],
      ['Freigegebener Bildschirm', 'Ein Fenster auf diesem Mac zeigen und darauf zeichnen.'],
    ]);
  });

  it('lists the document camera after the shared screen and before the timer, with its icon and its line', async () => {
    // The apps in the order the app registers them: this file registered some before, in another order.
    expect(APPS.map((app) => [i18n.t(app.titleKey), i18n.t(app.descriptionKey, platformWords())])).toEqual([
      ['Applications', 'Touchez une application pour l’ouvrir dans ce panneau.'],
      ['Tableau blanc', 'Écrire, dessiner, garder chaque tableau.'],
      ['Fiches PDF', 'Ouvrir une fiche et écrire dessus, page par page.'],
      ['Écran partagé', 'Montrer une fenêtre de ce Mac et dessiner dessus.'],
      ['Visualiseur', 'Montrer une feuille sous la caméra et écrire dessus.'],
      ['Minuteur', 'Compte à rebours, chronomètre, horloge.'],
    ]);

    registerApps(APPS);
    const tile = tilesOf(await renderLauncher()).find((each) => each.heading.get() === 'Visualiseur');

    expect(tile?.description.get()).toBe('Montrer une feuille sous la caméra et écrire dessus.');
    expect(tile?.querySelector<JlIcon>('jl-icon')?.name.get()).toBe('camera');
  });
});
