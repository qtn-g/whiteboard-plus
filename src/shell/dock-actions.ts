import { LAUNCHER_APP_ID } from '../shared.constants';

import type { DockAction, DockActionState, DockActionsQuery } from '../types/dock.types';

/** Which of the rare actions show, which can do something now, and which are on. */
export const dockActionStates = ({
  ink: { settings, target },
  isCovered,
  isSharing,
  layout: { focusedPaneId, mode, panes },
}: DockActionsQuery): Readonly<Record<DockAction, DockActionState>> => {
  const hasInk = target !== undefined;
  const isSplit = mode === 'split';
  const focusedApp = panes.find((pane) => pane.id === focusedPaneId)?.appId;
  const isOnApps = focusedApp === LAUNCHER_APP_ID;
  // Saving: the picture of the shared screen or the camera, or ink that saves with no frame, a worksheet's or a board's.
  const hasFrame = target !== undefined && target.frame !== 'none';
  return {
    background: { isShown: Boolean(target?.page) },
    clear: { isDisabled: target?.isEmpty ?? true, isShown: hasInk },
    cover: { isPressed: isCovered, isShown: focusedApp !== undefined && !isOnApps },
    geometry: { isPressed: (target?.page?.instruments.length ?? 0) > 0, isShown: Boolean(target?.page) },
    home: { isDisabled: isOnApps, isShown: true },
    save: {
      isDisabled: target?.frame === 'unavailable' || target?.save === 'empty',
      isShown: hasFrame || Boolean(target?.save),
    },
    select: { isPressed: settings.tool === 'select', isShown: hasInk },
    share: { isShown: !isSharing },
    split: { isShown: !isSplit },
    swap: { isShown: isSplit },
    unsplit: { isShown: isSplit },
  };
};
