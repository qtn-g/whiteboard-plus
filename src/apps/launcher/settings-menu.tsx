import { Jadis } from '@jadis/core';
import { JlButton, JlField, JlIcon, JlPopover, JlSelect } from '@syware/jlib';

import { i18n } from '../../i18n/i18n';
import { BACKUP_NOTHING_SHOWN } from '../../services/backup/backup.constants';
import { settings } from '../../services/settings/settings.service';
import { nameIconButton } from '../../shell/button-name';
import { WbBackupDialog } from './backup-dialog';
import { WbBackupSection } from './backup-section';
import { LOCALE_NAME, SETTINGS_ICON, SETTINGS_ICON_SIZE } from './launcher.constants';
import styles from './settings-menu.css?inline';

import type { SelectOption } from '@syware/jlib';
import type { ShownWork } from '../../types/backup.types';
import type { AppLocale } from '../../types/i18n.types';

/**
 * The cog at the top right of the apps, and its menu: what is set or kept once for the whole of Whiteboard+, not for
 * one app. The backup of every board and worksheet, and a restore from one; and the language of every text.
 */
export class WbSettingsMenu extends Jadis {
  static readonly selector = 'wb-settings-menu';

  /** The boards and worksheets another pane shows now: a restore leaves them alone. */
  shownElsewhere: () => ShownWork = () => BACKUP_NOTHING_SHOWN;

  private readonly _refs = this.useRefs((ref) => ({
    backup: ref(WbBackupSection),
    dialog: ref(WbBackupDialog),
    language: ref<JlSelect<AppLocale>>('.language'),
    languageField: ref(JlField),
    menu: ref(JlPopover),
    trigger: ref<JlButton>('.trigger'),
  }));

  constructor() {
    super();
    this.useTranslation(i18n, () => this.writeTexts());
  }

  templateHtml(): Node {
    return (
      <>
        <JlPopover placement="bottom-end" onOpen={() => void this._refs.backup.updateCounts()}>
          <JlButton slot="trigger" class="trigger">
            <JlIcon name={SETTINGS_ICON} size={SETTINGS_ICON_SIZE} />
            <span class="name sr-only" />
          </JlButton>
          <div class="panel">
            {this.createBackupSection()}
            <div class="line" aria-hidden="true" />
            <JlField>
              <JlSelect<AppLocale>
                class="language"
                options={i18n.locales.map(
                  (locale): SelectOption<AppLocale> => ({ label: LOCALE_NAME[locale], value: locale }),
                )}
                onChange={(locale) => this.chooseLocale(locale)}
              />
            </JlField>
          </div>
        </JlPopover>
        {/* Beside the menu, not in it: the menu closes as the dialog opens, and would take it away. */}
        <WbBackupDialog />
      </>
    );
  }

  templateCss(): string {
    return styles;
  }

  private createBackupSection(): WbBackupSection {
    // Closed before the question, not by it: in WebKit, a menu that a dialog closes does not know it, and the next tap
    // on the cog would do nothing. The cog then says that the restore goes on.
    const section: WbBackupSection = (
      <WbBackupSection
        onAsk={() => this._refs.menu.hide()}
        onRestoring={(isRestoring) => this._refs.trigger.loading.set(isRestoring)}
        onSave={() => this.openBackup()}
      />
    );
    section.shownElsewhere = () => this.shownElsewhere();
    return section;
  }

  private openBackup(): void {
    this._refs.menu.hide();
    this._refs.dialog.open();
  }

  /** The language for every text, now and at the next visit. */
  private chooseLocale(locale: AppLocale): void {
    settings.set('locale', locale);
    void i18n.setLocale(locale);
  }

  private writeTexts(): void {
    const { language, languageField, trigger } = this._refs;
    nameIconButton(trigger, i18n.t('settings.label'));
    languageField.label.set(i18n.t('language.label'));
    language.value.set(i18n.locale);
  }
}

WbSettingsMenu.register();
