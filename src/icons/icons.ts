import { registerIcons } from '@syware/jlib';
import {
  ArrowLeftRight,
  Columns2,
  Download,
  Eraser,
  Folder,
  FolderOpen,
  Highlighter,
  LayoutGrid,
  Maximize2,
  Pen,
  Pencil,
  Play,
  Plus,
  Redo2,
  RefreshCw,
  ScreenShare,
  ScreenShareOff,
  Snowflake,
  Square,
  Trash2,
  Undo2,
  X,
} from 'lucide';

import { LAUNCHER_ICON } from '../apps/launcher/launcher.constants';
import { SCREEN_BAR_ICON, SCREEN_ICON } from '../apps/screen/screen.constants';
import { BOARD_ICON, WHITEBOARD_ICON } from '../apps/whiteboard/whiteboard.constants';
import { INK_ICON } from '../ink/ink.constants';
import { SHELL_ICON } from '../shell/shell.constants';

// The one module that knows where the icons come from: the rest of the app writes their names only. One group per
// owner, as two owners may give one name to the same picture.
const ICON_GROUPS: readonly Parameters<typeof registerIcons>[0][] = [
  { [LAUNCHER_ICON]: LayoutGrid, [SCREEN_ICON]: ScreenShare, [WHITEBOARD_ICON]: Pen },
  {
    // The dock's "Applications" and a pane's "Change" open the launcher: one picture, one name.
    [SHELL_ICON.apps]: LayoutGrid,
    [SHELL_ICON.close]: X,
    [SHELL_ICON.share]: ScreenShare,
    [SHELL_ICON.split]: Columns2,
    [SHELL_ICON.stopShare]: ScreenShareOff,
    [SHELL_ICON.swap]: ArrowLeftRight,
    [SHELL_ICON.unsplit]: Maximize2,
  },
  {
    [SCREEN_BAR_ICON.changeSource]: RefreshCw,
    [SCREEN_BAR_ICON.draw]: Pencil,
    [SCREEN_BAR_ICON.stop]: Square,
  },
  {
    [BOARD_ICON.create]: Plus,
    [BOARD_ICON.empty]: FolderOpen,
    [BOARD_ICON.list]: Folder,
    [BOARD_ICON.remove]: Trash2,
  },
  {
    [INK_ICON.clear]: Trash2,
    [INK_ICON.eraser]: Eraser,
    [INK_ICON.freeze]: Snowflake,
    [INK_ICON.highlighter]: Highlighter,
    [INK_ICON.pen]: Pen,
    [INK_ICON.redo]: Redo2,
    [INK_ICON.save]: Download,
    [INK_ICON.undo]: Undo2,
    [INK_ICON.unfreeze]: Play,
  },
];

/** Registers every icon the app draws, by the name its controls write. Called once, before anything is drawn. */
export const registerAppIcons = (): void => {
  ICON_GROUPS.forEach((group) => {
    registerIcons(group);
  });
};
