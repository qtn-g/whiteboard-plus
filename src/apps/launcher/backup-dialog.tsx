import { Jadis } from '@jadis/core';
import { JlAlert, JlButton, JlDialog } from '@syware/jlib';

import { i18n } from '../../i18n/i18n';
import { platformWords } from '../../i18n/platform-words';
import { backups, prepareBackup } from '../../services/backup/backup.service';
import { backupFileName } from '../../services/backup/backup-file';
import { saveBackupFile } from '../../services/backup/backup-save';
import { notifier } from '../../services/notifier/notifier.service';
import styles from './backup-dialog.css?inline';
import { readyLine, savedNotice } from './backup-texts';

import type { BackupDialogLines, BackupDialogView } from '../../types/backup.types';

/** The dialog's line under its heading: the file being made, what the file holds, or nothing beside a failure. */
const DIALOG_LINE: BackupDialogLines = {
  preparing: () => i18n.t('apps.launcher.backup.preparing'),
  readFailed: () => '',
  ready: (view) => readyLine(view.prepared),
};

const dialogLine = <Kind extends BackupDialogView['kind']>(view: BackupDialogView & { kind: Kind }): string =>
  DIALOG_LINE[view.kind](view);

/**
 * Backs up every board and worksheet: it makes the file as it opens, then saves it from one tap. Made first, so that
 * Safari, which downloads only within the tap that asked, gets it at once.
 */
export class WbBackupDialog extends Jadis {
  static readonly selector = 'wb-backup-dialog';

  private readonly _view = this.useChange<BackupDialogView>({ kind: 'preparing' }, () => this.drawView());

  private readonly _refs = this.useRefs((ref) => ({
    close: ref<JlButton>('.close'),
    dialog: ref(JlDialog),
    failure: ref(JlAlert),
    save: ref<JlButton>('.save'),
  }));

  constructor() {
    super();
    this.useTranslation(i18n, () => this.drawView());
  }

  templateHtml(): Node {
    return (
      <JlDialog>
        <JlAlert class="failure" tone="warn" hidden={true} />
        <JlButton slot="actions" class="close" onPress={() => this._refs.dialog.close()} />
        <JlButton slot="actions" class="save" variant="primary" onPress={() => void this.save()} />
      </JlDialog>
    );
  }

  templateCss(): string {
    return styles;
  }

  /** Opens on "preparing", and reads every board and worksheet into the file. */
  open(): void {
    this._view.set({ kind: 'preparing' });
    this._refs.dialog.show();
    void this.prepare();
  }

  private async prepare(): Promise<void> {
    const prepared = await prepareBackup({ now: Date.now(), repository: backups });
    // Closed meanwhile: the file is not offered to a dialog no longer there.
    if (!this._refs.dialog.open.get()) {
      return;
    }
    this._view.set(prepared.ok ? { kind: 'ready', prepared: prepared.value } : { kind: 'readFailed' });
  }

  /** Called from the tap: in Safari, the download starts before anything waits. */
  private async save(): Promise<void> {
    const view = this._view.get();
    if (view.kind !== 'ready') {
      return;
    }
    const { save } = this._refs;
    save.loading.set(true);
    const outcome = await saveBackupFile({
      blob: view.prepared.blob,
      name: backupFileName(new Date(view.prepared.savedAt)),
    });
    save.loading.set(false);
    if (outcome.kind === 'cancelled') {
      return;
    }
    this._refs.dialog.close();
    notifier.notify(savedNotice(outcome));
  }

  private drawView(): void {
    const view = this._view.get();
    const { close, dialog, failure, save } = this._refs;
    dialog.heading.set(i18n.t('apps.launcher.backup.dialogHeading'));
    dialog.description.set(dialogLine(view));
    close.label.set(i18n.t('apps.launcher.backup.close'));
    save.label.set(i18n.t('apps.launcher.backup.saveFile'));
    save.hidden = view.kind !== 'ready';
    failure.hidden = view.kind !== 'readFailed';
    failure.heading.set(i18n.t('apps.launcher.backup.readFailedHeading'));
    failure.description.set(i18n.t('apps.launcher.backup.readFailedText', platformWords()));
  }
}

WbBackupDialog.register();
