import { attempt } from './attempt';
import {
  SETTING_GUARDS,
  withKnownEraser,
  withKnownHighlight,
  withKnownInkColor,
  withReadableTimers,
} from './settings.guards';

import type { SettingKey, Settings, SettingsRepository } from '../../types/storage.types';
import type { WbDatabase } from './database';

const validValue = <K extends SettingKey>(records: ReadonlyMap<string, unknown>, key: K): Settings[K] | undefined => {
  const value = records.get(key);
  return SETTING_GUARDS[key](value) ? value : undefined;
};

export const createSettingsRepository = (database: WbDatabase): SettingsRepository => ({
  readAll: () =>
    attempt(async () => {
      const records = new Map((await database.settings.toArray()).map((setting) => [setting.key, setting.value]));
      records.set('ink', withKnownHighlight(withKnownEraser(withKnownInkColor(records.get('ink')))));
      records.set('timerOfPane', withReadableTimers(records.get('timerOfPane')));
      return {
        boardOfPane: validValue(records, 'boardOfPane'),
        camera: validValue(records, 'camera'),
        ink: validValue(records, 'ink'),
        layout: validValue(records, 'layout'),
        locale: validValue(records, 'locale'),
        timerOfPane: validValue(records, 'timerOfPane'),
        timerSound: validValue(records, 'timerSound'),
        worksheetOfPane: validValue(records, 'worksheetOfPane'),
      };
    }),
  write: (setting) =>
    attempt(async () => {
      await database.settings.put(setting);
    }),
});
