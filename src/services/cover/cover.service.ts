import { Bus } from '@jadis/core';

import type { CoverEvents, CoverService } from '../../types/cover.types';
import type { PaneId } from '../../types/layout.types';

/** Which panes the cover hides, in this window only: the share window shows the screen as it is. */
export const createCoverService = (): CoverService => {
  const bus = new Bus<CoverEvents>();
  let covered: ReadonlySet<PaneId> = new Set();

  const update = (next: ReadonlySet<PaneId>): void => {
    covered = next;
    bus.emit('change', covered);
  };

  return {
    bus,
    cover: (paneId) => {
      if (covered.has(paneId)) {
        return;
      }
      update(new Set([...covered, paneId]));
    },
    isCovered: (paneId) => covered.has(paneId),
    uncover: (paneId) => {
      if (!covered.has(paneId)) {
        return;
      }
      update(new Set([...covered].filter((each) => each !== paneId)));
    },
  };
};

export const covers: CoverService = createCoverService();
