import { i18n } from '../../i18n/i18n';
import { platformWords } from '../../i18n/platform-words';
import { notifier } from '../notifier/notifier.service';
import { database } from '../storage/database';
import { createSettingsRepository } from '../storage/settings.repository';

import type { Settings, SettingsDependencies, SettingsService } from '../../types/storage.types';

export const createSettingsService = ({ onError, repository }: SettingsDependencies): SettingsService => {
  let values: Partial<Settings> = {};

  const load: SettingsService['load'] = async () => {
    const read = await repository.readAll();
    if (!read.ok) {
      return read;
    }
    values = read.value;
    return { ok: true, value: undefined };
  };

  const set: SettingsService['set'] = (key, value) => {
    values = { ...values, [key]: value };
    void repository.write({ key, value }).then((written) => {
      if (written.ok) {
        return;
      }
      onError(written.error);
    });
  };

  return { get: (key) => values[key], load, set };
};

let hasWarned = false;

/** Says once that the Mac keeps nothing: more toasts would only hide the lesson. */
export const warnStorageFailed = (): void => {
  if (hasWarned) {
    return;
  }
  hasWarned = true;
  notifier.notify({
    heading: i18n.t('storage.failedHeading'),
    text: i18n.t('storage.failedText', platformWords()),
    tone: 'warn',
  });
};

export const settings: SettingsService = createSettingsService({
  onError: warnStorageFailed,
  repository: createSettingsRepository(database),
});
