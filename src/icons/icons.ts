import { registerIcons } from '@syware/jlib';
import {
  ArchiveRestore,
  ArrowLeftRight,
  Blinds,
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsDown,
  ChevronUp,
  Columns2,
  CopyPlus,
  Download,
  DraftingCompass,
  Eraser,
  FileDown,
  Files,
  FileText,
  FileUp,
  Folder,
  FolderOpen,
  HardDriveDownload,
  Highlighter,
  House,
  Image,
  Languages,
  LassoSelect,
  LayoutGrid,
  Maximize2,
  Minus,
  PanelLeft,
  PanelRight,
  Pause,
  Pen,
  Pencil,
  PencilRuler,
  Play,
  Plus,
  Redo2,
  RefreshCw,
  RotateCcw,
  Rows3,
  Ruler,
  ScreenShare,
  Snowflake,
  Square,
  SwitchCamera,
  Timer,
  Trash2,
  TriangleRight,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide';

import { CAMERA_ICON, CAMERA_SWITCH_ICON } from '../apps/camera/camera.constants';
import { LAUNCHER_BACKUP_ICON, LAUNCHER_ICON, LAUNCHER_LANGUAGE_ICON } from '../apps/launcher/launcher.constants';
import { PDF_CONTROL_ICON, PDF_ICON } from '../apps/pdf/pdf.constants';
import { SCREEN_BAR_ICON, SCREEN_ICON } from '../apps/screen/screen.constants';
import { TIMER_CONTROL_ICON, TIMER_ICON } from '../apps/timer/timer.constants';
import { BOARD_ICON, WHITEBOARD_ICON } from '../apps/whiteboard/whiteboard.constants';
import { INK_ICON } from '../ink/ink.constants';
import { PANE_COVER_ICON } from '../shell/pane-cover.constants';
import { DOCK_SIDE_ICON, SHELL_ICON } from '../shell/shell.constants';

// This folder alone knows where the icons come from: the rest of the app writes their names only. One group per
// owner, as two owners may give one name to the same picture.
const ICON_GROUPS: readonly Parameters<typeof registerIcons>[0][] = [
  {
    [LAUNCHER_ICON]: LayoutGrid,
    [LAUNCHER_LANGUAGE_ICON]: Languages,
    [PDF_ICON]: FileText,
    [SCREEN_ICON]: ScreenShare,
    [CAMERA_ICON]: Camera,
    [TIMER_ICON]: Timer,
    [WHITEBOARD_ICON]: Pen,
  },
  {
    [LAUNCHER_BACKUP_ICON.restore]: ArchiveRestore,
    [LAUNCHER_BACKUP_ICON.save]: HardDriveDownload,
  },
  {
    [SHELL_ICON.changeApp]: ChevronDown,
    [SHELL_ICON.close]: X,
    [SHELL_ICON.home]: House,
    [SHELL_ICON.share]: ScreenShare,
    [SHELL_ICON.split]: Columns2,
    [SHELL_ICON.swap]: ArrowLeftRight,
    [SHELL_ICON.unsplit]: Maximize2,
  },
  {
    [DOCK_SIDE_ICON.start]: PanelLeft,
    [DOCK_SIDE_ICON.end]: PanelRight,
  },
  {
    [PANE_COVER_ICON.cover]: Blinds,
    [PANE_COVER_ICON.reveal]: ChevronsDown,
  },
  {
    [SCREEN_BAR_ICON.changeSource]: RefreshCw,
    [SCREEN_BAR_ICON.draw]: Pencil,
    [SCREEN_BAR_ICON.stop]: Square,
  },
  {
    [CAMERA_SWITCH_ICON]: SwitchCamera,
  },
  {
    [BOARD_ICON.create]: Plus,
    [BOARD_ICON.empty]: FolderOpen,
    [BOARD_ICON.list]: Folder,
    [BOARD_ICON.remove]: Trash2,
  },
  {
    [PDF_CONTROL_ICON.list]: Files,
    [PDF_CONTROL_ICON.next]: ChevronRight,
    [PDF_CONTROL_ICON.open]: FileUp,
    [PDF_CONTROL_ICON.previous]: ChevronLeft,
    [PDF_CONTROL_ICON.remove]: Trash2,
    [PDF_CONTROL_ICON.saveDocument]: FileDown,
    [PDF_CONTROL_ICON.savePage]: Image,
  },
  {
    [TIMER_CONTROL_ICON.decrease]: Minus,
    [TIMER_CONTROL_ICON.increase]: Plus,
    [TIMER_CONTROL_ICON.pause]: Pause,
    [TIMER_CONTROL_ICON.restart]: RotateCcw,
    [TIMER_CONTROL_ICON.start]: Play,
  },
  {
    [INK_ICON.background]: Rows3,
    // "Tout effacer" and the selection's "Supprimer" share the bin: one name, registered once.
    [INK_ICON.clear]: Trash2,
    [INK_ICON.compass]: DraftingCompass,
    [INK_ICON.copy]: CopyPlus,
    [INK_ICON.eraser]: Eraser,
    [INK_ICON.freeze]: Snowflake,
    [INK_ICON.geometry]: PencilRuler,
    [INK_ICON.highlighter]: Highlighter,
    [INK_ICON.openPicker]: ChevronUp,
    [INK_ICON.pen]: Pen,
    [INK_ICON.redo]: Redo2,
    [INK_ICON.ruler]: Ruler,
    [INK_ICON.save]: Download,
    [INK_ICON.select]: LassoSelect,
    [INK_ICON.setSquare]: TriangleRight,
    [INK_ICON.undo]: Undo2,
    [INK_ICON.unfreeze]: Play,
    [INK_ICON.zoomIn]: ZoomIn,
    [INK_ICON.zoomOut]: ZoomOut,
  },
];

/** Registers every icon the app draws, by the name its controls write. Called once, before anything is drawn. */
export const registerAppIcons = (): void => {
  ICON_GROUPS.forEach((group) => {
    registerIcons(group);
  });
};
