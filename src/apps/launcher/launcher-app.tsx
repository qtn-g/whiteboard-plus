import { Jadis } from '@jadis/core';
import { JlButton, JlCard, JlIcon, JlMenu } from '@syware/jlib';

import { i18n } from '../../i18n/i18n';
import { platformWords } from '../../i18n/platform-words';
import { BACKUP_NOTHING_SHOWN } from '../../services/backup/backup.constants';
import { settings } from '../../services/settings/settings.service';
import { LAUNCHER_APP_ID } from '../../shared.constants';
import { listApps } from '../registry';
import { WbBackupBand } from './backup-band';
import { LAUNCHER_LANGUAGE_ICON, LAUNCHER_TILE_ICON_SIZE, LOCALE_NAME } from './launcher.constants';
import styles from './launcher-app.css?inline';

import type { MenuItem } from '@syware/jlib';
import type { AppContext, AppId, AppManifest } from '../../types/app.types';
import type { ShownWork } from '../../types/backup.types';
import type { AppLocale } from '../../types/i18n.types';

/**
 * What an empty pane shows, and where the dock's house leads: one tile per app, its icon, its name and what it is for,
 * a tap opens it in this pane, the language, chosen once for every text, and under the tiles the backup of every board
 * and worksheet.
 */
export class LauncherApp extends Jadis {
  static readonly selector = 'wb-launcher-app';

  appContext: AppContext | undefined = undefined;

  private readonly _tiles = new Map<AppManifest, JlCard>();

  private readonly _refs = this.useRefs((ref) => ({
    heading: ref('h2'),
    language: ref<JlMenu<AppLocale>>('.language'),
    languageButton: ref<JlButton>('.language-button'),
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
        <div class="top">
          <div class="titles">
            <h2 />
            <p class="lead" />
          </div>
          <JlMenu<AppLocale>
            class="language"
            placement="top-end"
            items={i18n.locales.map((locale): MenuItem<AppLocale> => ({ label: LOCALE_NAME[locale], value: locale }))}
            onSelect={(locale) => this.chooseLocale(locale)}
          >
            <JlButton slot="trigger" class="language-button" icon={LAUNCHER_LANGUAGE_ICON} />
          </JlMenu>
        </div>
        <div class="grid">{tiles}</div>
        {this.createBackupBand()}
      </div>
    );
  }

  templateCss(): string {
    return styles;
  }

  private createBackupBand(): WbBackupBand {
    const band: WbBackupBand = <WbBackupBand class="backup" />;
    band.shownElsewhere = () => this.shownElsewhere();
    return band;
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

  /** What the other pane shows now: a restore leaves it alone, as that pane would write its own ink back over it. */
  private shownElsewhere(): ShownWork {
    const context = this.appContext;
    return context
      ? { boards: context.boards.takenFrom(context.paneId), worksheets: context.worksheets.takenFrom(context.paneId) }
      : BACKUP_NOTHING_SHOWN;
  }

  /** The language for every text, now and at the next visit. */
  private chooseLocale(locale: AppLocale): void {
    settings.set('locale', locale);
    void i18n.setLocale(locale);
  }

  private writeTexts(): void {
    const { heading, language, languageButton, lead } = this._refs;
    heading.textContent = i18n.t('apps.launcher.title');
    lead.textContent = i18n.t('apps.launcher.description');
    languageButton.label.set(LOCALE_NAME[i18n.locale]);
    languageButton.hint.set(i18n.t('language.current', { name: LOCALE_NAME[i18n.locale] }));
    language.label.set(i18n.t('language.label'));
    this._tiles.forEach((tile, app) => {
      tile.heading.set(i18n.t(app.titleKey));
      tile.description.set(i18n.t(app.descriptionKey, platformWords()));
    });
  }
}

LauncherApp.register();
