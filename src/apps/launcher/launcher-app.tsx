import { Jadis } from '@jadis/core';
import { JlCard, JlIcon } from '@syware/jlib';

import { i18n } from '../../i18n/i18n';
import { platformWords } from '../../i18n/platform-words';
import { LAUNCHER_APP_ID } from '../../shared.constants';
import { listApps } from '../registry';
import { LAUNCHER_TILE_ICON_SIZE } from './launcher.constants';
import styles from './launcher-app.css?inline';

import type { AppContext, AppId, AppManifest } from '../../types/app.types';

/**
 * What an empty pane shows, and where "Accueil" leads: one tile per app, its icon, its name and what it is for; a tap
 * opens it in this pane. The backup and the language are in the settings' menu, in the pane's header.
 */
export class LauncherApp extends Jadis {
  static readonly selector = 'wb-launcher-app';

  appContext: AppContext | undefined = undefined;

  private readonly _tiles = new Map<AppManifest, JlCard>();

  private readonly _refs = this.useRefs((ref) => ({
    heading: ref('h2'),
    lead: ref('.lead'),
  }));

  constructor() {
    super();
    this.useTranslation(i18n, () => this.writeTexts());
  }

  templateHtml(): Node {
    const tiles = listApps()
      .filter((app) => app.id !== LAUNCHER_APP_ID)
      .map((app) => this.createTile(app));
    return (
      <div class="launcher">
        <div class="titles">
          <h2 />
          <p class="lead" />
        </div>
        <div class="grid">{tiles}</div>
      </div>
    );
  }

  templateCss(): string {
    return styles;
  }

  private createTile(app: AppManifest): JlCard {
    const tile: JlCard = (
      <JlCard class="tile" interactive onPress={() => this.openApp(app.id)}>
        <div slot="media" class="media">
          <span class="app-icon">
            <JlIcon name={app.icon} size={LAUNCHER_TILE_ICON_SIZE} />
          </span>
        </div>
      </JlCard>
    );
    this._tiles.set(app, tile);
    return tile;
  }

  private openApp(appId: AppId): void {
    if (!this.appContext) {
      return;
    }
    this.appContext.layout.openApp(appId, this.appContext.paneId);
  }

  private writeTexts(): void {
    const { heading, lead } = this._refs;
    heading.textContent = i18n.t('apps.launcher.title');
    lead.textContent = i18n.t('apps.launcher.description');
    this._tiles.forEach((tile, app) => {
      tile.heading.set(i18n.t(app.titleKey));
      tile.description.set(i18n.t(app.descriptionKey, platformWords()));
    });
  }
}

LauncherApp.register();
