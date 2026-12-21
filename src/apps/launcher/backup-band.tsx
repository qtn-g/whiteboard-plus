import { Jadis } from '@jadis/core';
import { JlButton } from '@syware/jlib';

import { i18n } from '../../i18n/i18n';
import { BACKUP_EXTENSION, BACKUP_NOTHING_SHOWN } from '../../services/backup/backup.constants';
import { backups, restoreBackup } from '../../services/backup/backup.service';
import { readBackupFile } from '../../services/backup/backup-file';
import { notifier } from '../../services/notifier/notifier.service';
import styles from './backup-band.css?inline';
import { WbBackupDialog } from './backup-dialog';
import { hasWork, keptLine, refusedNotice, restoredNotice, restoreQuestion } from './backup-texts';
import { LAUNCHER_BACKUP_ICON } from './launcher.constants';

import type { Backup, ShownWork, WorkCounts } from '../../types/backup.types';
import type { Result } from '../../types/result.types';
import type { StorageError } from '../../types/storage.types';

/**
 * The apps' band under the tiles: what this computer keeps, a backup of it all to one file, and a restore from one.
 * The counts are read each time it shows, and again after a restore.
 */
export class WbBackupBand extends Jadis {
  static readonly selector = 'wb-backup-band';

  /** The boards and worksheets another pane shows now: a restore leaves them alone. */
  shownElsewhere: () => ShownWork = () => BACKUP_NOTHING_SHOWN;

  /** Undefined while read. */
  private readonly _counts = this.useChange<Result<WorkCounts, StorageError> | undefined>(undefined, () =>
    this.drawCounts(),
  );

  private readonly _refs = this.useRefs((ref) => ({
    dialog: ref(WbBackupDialog),
    heading: ref('.heading'),
    input: ref<HTMLInputElement>('.input'),
    kept: ref('.kept'),
    restore: ref<JlButton>('.restore'),
    save: ref<JlButton>('.save'),
  }));

  constructor() {
    super();
    this.useTranslation(i18n, () => this.writeTexts());
  }

  templateHtml(): Node {
    return (
      <section class="band">
        <div class="text">
          <h3 class="heading" />
          <p class="kept" />
        </div>
        <div class="actions">
          <JlButton
            class="save"
            icon={LAUNCHER_BACKUP_ICON.save}
            disabled={true}
            onPress={() => this._refs.dialog.open()}
          />
          <JlButton class="restore" icon={LAUNCHER_BACKUP_ICON.restore} onPress={() => this._refs.input.click()} />
        </div>
        <input
          class="input"
          type="file"
          accept={BACKUP_EXTENSION}
          hidden={true}
          onchange={() => this.restorePickedFile()}
        />
        <WbBackupDialog />
      </section>
    );
  }

  templateCss(): string {
    return styles;
  }

  onConnect(): void {
    void this.updateCounts();
  }

  private async updateCounts(): Promise<void> {
    const counts = await backups.count();
    if (!this.isConnected) {
      return;
    }
    this._counts.set(counts);
  }

  private restorePickedFile(): void {
    const { input } = this._refs;
    const [file] = input.files ?? [];
    // The same file picked again must fire again: restoring it twice is how a teacher checks it doubles nothing.
    input.value = '';
    if (!file) {
      return;
    }
    void this.restore(file);
  }

  /** Reads the file whole and checks it, asks, then writes it in one go: a file refused adds nothing. */
  private async restore(file: File): Promise<void> {
    const { restore } = this._refs;
    restore.loading.set(true);
    const read = await readBackupFile(file);
    restore.loading.set(false);
    if (!read.ok) {
      notifier.notify(refusedNotice(read.error));
      return;
    }
    if (!(await notifier.confirm(restoreQuestion(read.value)))) {
      return;
    }
    await this.write(read.value);
  }

  private async write(backup: Backup): Promise<void> {
    const { restore } = this._refs;
    restore.loading.set(true);
    const restored = await restoreBackup({ backup, repository: backups, shown: this.shownElsewhere() });
    restore.loading.set(false);
    if (!restored.ok) {
      notifier.notify(refusedNotice(restored.error));
      return;
    }
    notifier.notify(restoredNotice(restored.value));
    await this.updateCounts();
  }

  private writeTexts(): void {
    const { heading, restore, save } = this._refs;
    heading.textContent = i18n.t('apps.launcher.backup.heading');
    save.label.set(i18n.t('apps.launcher.backup.save'));
    save.hint.set(i18n.t('apps.launcher.backup.saveHint'));
    restore.label.set(i18n.t('apps.launcher.backup.restore'));
    restore.hint.set(i18n.t('apps.launcher.backup.restoreHint'));
    this.drawCounts();
  }

  private drawCounts(): void {
    const counts = this._counts.get();
    this._refs.kept.textContent = keptLine(counts);
    this._refs.save.disabled.set(!hasWork(counts));
  }
}

WbBackupBand.register();
