import { hasIcon } from '@syware/jlib';
import { describe, expect, it } from 'vitest';

import { CAMERA_ICON, CAMERA_SWITCH_ICON } from '../../src/apps/camera/camera.constants';
import { LAUNCHER_BACKUP_ICON, LAUNCHER_ICON } from '../../src/apps/launcher/launcher.constants';
import { PDF_CONTROL_ICON, PDF_ICON } from '../../src/apps/pdf/pdf.constants';
import { SCREEN_BAR_ICON, SCREEN_ICON } from '../../src/apps/screen/screen.constants';
import { TIMER_CONTROL_ICON, TIMER_ICON } from '../../src/apps/timer/timer.constants';
import { BOARD_ICON, WHITEBOARD_ICON } from '../../src/apps/whiteboard/whiteboard.constants';
import { COMPASS_GRIP_ICON } from '../../src/icons/canvas-icons';
import { registerAppIcons } from '../../src/icons/icons';
import { INK_ICON } from '../../src/ink/ink.constants';
import { SHELL_ICON } from '../../src/shell/shell.constants';

const ICON_NAMES: readonly string[] = [
  LAUNCHER_ICON,
  ...Object.values(LAUNCHER_BACKUP_ICON),
  SCREEN_ICON,
  CAMERA_ICON,
  CAMERA_SWITCH_ICON,
  TIMER_ICON,
  WHITEBOARD_ICON,
  PDF_ICON,
  ...Object.values(PDF_CONTROL_ICON),
  ...Object.values(SHELL_ICON),
  ...Object.values(SCREEN_BAR_ICON),
  ...Object.values(BOARD_ICON),
  ...Object.values(INK_ICON),
  ...Object.values(TIMER_CONTROL_ICON),
];

describe('COMPASS_GRIP_ICON', () => {
  it.each(Object.entries(COMPASS_GRIP_ICON))('draws the "%s" grip with paths alone, as a canvas needs', (_, paths) => {
    expect(paths.length).toBeGreaterThan(0);
    expect(paths.filter((path) => !/^m/iu.test(path))).toEqual([]);
  });
});

describe('registerAppIcons', () => {
  it('registers every icon name the app writes', () => {
    registerAppIcons();

    expect(ICON_NAMES.filter((name) => !hasIcon(name))).toEqual([]);
  });
});
