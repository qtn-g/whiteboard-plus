import { Jadis } from '@jadis/core';
import { JlButton } from '@syware/jlib';

import { i18n } from '../../i18n/i18n';
import { BACKUP_EXTENSION, BACKUP_NOTHING_SHOWN } from '../../services/backup/backup.constants';
import { backups, restoreBackup } from '../../services/backup/backup.service';
import { readBackupFile } from '../../services/backup/backup-file';
import { notifier } from '../../services/notifier/notifier.service';
import styles from './backup-section.css?inline';
import { hasWork, keptLine, refusedNotice, restoredNotice, restoreQuestion } from './backup-texts';
import { LAUNCHER_BACKUP_ICON } from './launcher.constants';

import type { Backup, ShownWork, WorkCounts } from '../../types/backup.types';
import type { Result } from '../../types/result.types';
import type { StorageError } from '../../types/storage.types';

/**
 * The backup, in the settings' menu: what this computer keeps, "save" to back it all up to one file, asked of the menu,
 * and a restore from one. The menu asks for the counts each time it opens; they are read again after a restore.
 */
export class WbBackupSection extends Jadis {
  static readonly selector = 'wb-backup-section';

  /** "ask": the question before a restore is about to show. "restoring": a restore is being written, or is over. */
  readonly events = this.useEvents<{ ask: undefined; restoring: boolean; save: undefined }>();

  /** The boards and worksheets another pane shows now: a restore leaves them alone. */
  shownElsewhere: () => ShownWork = () => BACKUP_NOTHING_SHOWN;

  /** Undefined while read. */
  private readonly _counts = this.useChange<Result<WorkCounts, StorageError> | undefined>(undefined, () =>
    this.drawCounts(),
  );

  private readonly _refs = this.useRefs((ref) => ({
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
      <section class="section">
        <h3 class="heading" />
        <p class="kept" />
        <JlButton
          block
          class="save"
          icon={LAUNCHER_BACKUP_ICON.save}
          disabled={true}
          onPress={() => this.events.emit('save')}
        />
        <JlButton block class="restore" icon={LAUNCHER_BACKUP_ICON.restore} onPress={() => this._refs.input.click()} />
        <input
          class="input"
          type="file"
          accept={BACKUP_EXTENSION}
          hidden={true}
          onchange={() => this.restorePickedFile()}
        />
      </section>
    );
  }

  templateCss(): string {
    return styles;
  }

  /** Reads again what this computer keeps. */
  async updateCounts(): Promise<void> {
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
    this.events.emit('ask');
    if (!(await notifier.confirm(restoreQuestion(read.value)))) {
      return;
    }
    await this.write(read.value);
  }

  private async write(backup: Backup): Promise<void> {
    const { restore } = this._refs;
    restore.loading.set(true);
    this.events.emit('restoring', true);
    const restored = await restoreBackup({ backup, repository: backups, shown: this.shownElsewhere() });
    restore.loading.set(false);
    this.events.emit('restoring', false);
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

WbBackupSection.register();
