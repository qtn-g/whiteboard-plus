import { Jadis } from '@jadis/core';
import { JlCard, JlIcon } from '@syware/jlib';

import { i18n } from '../../i18n/i18n';
import { LAUNCHER_APP_ID } from '../../shared.constants';
import { listApps } from '../registry';
import { LAUNCHER_TILE_ICON_SIZE } from './launcher.constants';
import styles from './launcher-app.css?inline';

import type { AppContext, AppId, AppManifest } from '../../types/app.types';

/** What an empty pane shows: one tile per app, a tap opens it in this pane. */
export class LauncherApp extends Jadis {
  static readonly selector = 'wb-launcher-app';

  appContext: AppContext | undefined = undefined;

  private readonly _tiles = new Map<AppManifest, JlCard>();

  private readonly _refs = this.useRefs((ref) => ({
    heading: ref('h2'),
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
        <h2 />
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
        <JlIcon name={app.icon} size={LAUNCHER_TILE_ICON_SIZE} />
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
    this._refs.heading.textContent = i18n.t('apps.launcher.heading');
    this._tiles.forEach((tile, app) => {
      tile.heading.set(i18n.t(app.titleKey));
    });
  }
}

LauncherApp.register();
