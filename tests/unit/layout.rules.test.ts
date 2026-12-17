import { describe, expect, it } from 'vitest';

import { LAYOUT_RATIO } from '../../src/services/layout/layout.constants';
import {
  closePane,
  createInitialLayout,
  discardedPanes,
  findOtherPane,
  focus,
  openApp,
  setRatio,
  showApp,
  showsApp,
  split,
  swap,
  unsplit,
  withKnownApps,
} from '../../src/services/layout/layout.rules';
import { LAUNCHER_APP_ID } from '../../src/shared.constants';

import type { LayoutState } from '../../src/types/layout.types';

const WHITEBOARD = 'whiteboard';
const SCREEN = 'screen';

const SINGLE: LayoutState = {
  focusedPaneId: 'pane-1',
  mode: 'single',
  panes: [{ appId: WHITEBOARD, id: 'pane-1' }],
  ratio: LAYOUT_RATIO.default,
};

const SPLIT: LayoutState = {
  focusedPaneId: 'pane-2',
  mode: 'split',
  panes: [
    { appId: WHITEBOARD, id: 'pane-1' },
    { appId: SCREEN, id: 'pane-2' },
  ],
  ratio: 0.3,
};

describe('createInitialLayout', () => {
  it('starts on one pane showing the launcher, focused', () => {
    const state = createInitialLayout();

    expect(state.mode).toBe('single');
    expect(state.panes).toEqual([{ appId: LAUNCHER_APP_ID, id: state.focusedPaneId }]);
    expect(state.ratio).toBe(LAYOUT_RATIO.default);
  });
});

describe('openApp', () => {
  it('shows the app in the pane and focuses it', () => {
    const state = openApp(SPLIT, { appId: LAUNCHER_APP_ID, paneId: 'pane-1' });

    expect(state.panes).toEqual([
      { appId: LAUNCHER_APP_ID, id: 'pane-1' },
      { appId: SCREEN, id: 'pane-2' },
    ]);
    expect(state.focusedPaneId).toBe('pane-1');
  });

  it('changes nothing for a pane that does not exist', () => {
    expect(openApp(SPLIT, { appId: LAUNCHER_APP_ID, paneId: 'pane-9' })).toBe(SPLIT);
  });

  it('changes nothing when the focused pane already shows the app', () => {
    expect(openApp(SPLIT, { appId: SCREEN, paneId: 'pane-2' })).toBe(SPLIT);
  });

  it('focuses a pane that already shows the app', () => {
    const state = openApp(SPLIT, { appId: WHITEBOARD, paneId: 'pane-1' });

    expect(state.panes).toBe(SPLIT.panes);
    expect(state.focusedPaneId).toBe('pane-1');
  });
});

describe('split', () => {
  it('adds a pane on the right with the app, and focuses it', () => {
    const state = split(SINGLE, LAUNCHER_APP_ID);

    expect(state.mode).toBe('split');
    expect(state.panes).toEqual([
      { appId: WHITEBOARD, id: 'pane-1' },
      { appId: LAUNCHER_APP_ID, id: 'pane-2' },
    ]);
    expect(state.focusedPaneId).toBe('pane-2');
  });

  it('keeps the ratio of the last split', () => {
    expect(split({ ...SINGLE, ratio: 0.7 }, LAUNCHER_APP_ID).ratio).toBe(0.7);
  });

  it('gives the new pane an id no pane uses', () => {
    const kept: LayoutState = { ...SINGLE, focusedPaneId: 'pane-2', panes: [{ appId: SCREEN, id: 'pane-2' }] };

    expect(split(kept, LAUNCHER_APP_ID).panes.map((pane) => pane.id)).toEqual(['pane-2', 'pane-1']);
  });

  it('changes nothing when already split', () => {
    expect(split(SPLIT, LAUNCHER_APP_ID)).toBe(SPLIT);
  });
});

describe('showApp', () => {
  const NOTES = 'notes';

  it('in single mode, splits with the app on the left, keeps the pane in use on the right, and focuses the app', () => {
    const next = showApp(SINGLE, SCREEN);

    expect(next.mode).toBe('split');
    expect(next.panes).toEqual([{ appId: SCREEN, id: 'pane-2' }, SINGLE.panes[0]]);
    expect(next.focusedPaneId).toBe('pane-2');
    expect(next.ratio).toBe(SINGLE.ratio);
  });

  it('in split mode, shows the app in the pane not focused, and focuses it', () => {
    const state: LayoutState = {
      ...SPLIT,
      focusedPaneId: 'pane-1',
      panes: [
        { appId: WHITEBOARD, id: 'pane-1' },
        { appId: NOTES, id: 'pane-2' },
      ],
    };

    const next = showApp(state, SCREEN);

    expect(next.panes).toEqual([state.panes[0], { appId: SCREEN, id: 'pane-2' }]);
    expect(next.focusedPaneId).toBe('pane-2');
  });

  it('focuses the pane that already shows the app, and changes nothing else', () => {
    const state: LayoutState = { ...SPLIT, focusedPaneId: 'pane-1' };

    expect(showApp(state, SCREEN)).toEqual({ ...state, focusedPaneId: 'pane-2' });
  });

  it('shows the app in a pane that shows the launcher, rather than over the app in use', () => {
    const state: LayoutState = {
      ...SPLIT,
      focusedPaneId: 'pane-2',
      panes: [
        { appId: WHITEBOARD, id: 'pane-1' },
        { appId: LAUNCHER_APP_ID, id: 'pane-2' },
      ],
    };

    const next = showApp(state, SCREEN);

    expect(next.panes).toEqual([state.panes[0], { appId: SCREEN, id: 'pane-2' }]);
    expect(next.focusedPaneId).toBe('pane-2');
  });

  it('in single mode on the launcher, shows the app in that pane without splitting', () => {
    const state: LayoutState = { ...SINGLE, panes: [{ appId: LAUNCHER_APP_ID, id: 'pane-1' }] };

    expect(showApp(state, SCREEN)).toEqual({ ...state, panes: [{ appId: SCREEN, id: 'pane-1' }] });
  });

  it('gives the same layout when the focused pane already shows the app', () => {
    expect(showApp(SPLIT, SCREEN)).toBe(SPLIT);
    const single: LayoutState = { ...SINGLE, panes: [{ appId: SCREEN, id: 'pane-1' }] };
    expect(showApp(single, SCREEN)).toBe(single);
  });
});

describe('unsplit', () => {
  it('keeps the pane asked for, focused', () => {
    const state = unsplit(SPLIT, 'pane-1');

    expect(state.mode).toBe('single');
    expect(state.panes).toEqual([{ appId: WHITEBOARD, id: 'pane-1' }]);
    expect(state.focusedPaneId).toBe('pane-1');
  });

  it('keeps the ratio for the next split', () => {
    expect(unsplit(SPLIT, 'pane-2').ratio).toBe(SPLIT.ratio);
  });

  it('changes nothing in single mode, or for a pane that does not exist', () => {
    expect(unsplit(SINGLE, 'pane-1')).toBe(SINGLE);
    expect(unsplit(SPLIT, 'pane-9')).toBe(SPLIT);
  });
});

describe('closePane', () => {
  it('gives the board to the other pane of a split', () => {
    expect(closePane(SPLIT, 'pane-2')).toEqual(unsplit(SPLIT, 'pane-1'));
  });

  it('shows the launcher in a pane alone', () => {
    expect(closePane(SINGLE, 'pane-1').panes).toEqual([{ appId: LAUNCHER_APP_ID, id: 'pane-1' }]);
  });

  it('changes nothing for a pane that is not there', () => {
    expect(closePane(SPLIT, 'pane-9')).toBe(SPLIT);
  });
});

describe('showsApp', () => {
  it('says whether a pane shows the app', () => {
    expect([showsApp(SPLIT, SCREEN), showsApp(SINGLE, SCREEN)]).toEqual([true, false]);
  });
});

describe('swap', () => {
  it('swaps the panes, the focus staying on the same pane', () => {
    const state = swap(SPLIT);

    expect(state.panes.map((pane) => pane.id)).toEqual(['pane-2', 'pane-1']);
    expect(state.focusedPaneId).toBe(SPLIT.focusedPaneId);
  });

  it('gives the panes back when done twice', () => {
    expect(swap(swap(SPLIT)).panes).toEqual(SPLIT.panes);
  });

  it('changes nothing in single mode', () => {
    expect(swap(SINGLE)).toBe(SINGLE);
  });
});

describe('setRatio', () => {
  it('sets the ratio', () => {
    expect(setRatio(SPLIT, 0.7).ratio).toBe(0.7);
  });

  it('keeps it within bounds', () => {
    expect(setRatio(SPLIT, 0).ratio).toBe(LAYOUT_RATIO.min);
    expect(setRatio(SPLIT, 1).ratio).toBe(LAYOUT_RATIO.max);
  });

  it('changes nothing for the same ratio or one that is not a number', () => {
    expect(setRatio(SPLIT, SPLIT.ratio)).toBe(SPLIT);
    expect(setRatio(SPLIT, Number.NaN)).toBe(SPLIT);
  });
});

describe('focus', () => {
  it('focuses a pane', () => {
    expect(focus(SPLIT, 'pane-1').focusedPaneId).toBe('pane-1');
  });

  it('changes nothing for the focused pane, or one that does not exist', () => {
    expect(focus(SPLIT, 'pane-2')).toBe(SPLIT);
    expect(focus(SPLIT, 'pane-9')).toBe(SPLIT);
  });
});

describe('findOtherPane', () => {
  it('finds the pane a close keeps', () => {
    expect(findOtherPane(SPLIT, 'pane-1')?.id).toBe('pane-2');
    expect(findOtherPane(SINGLE, 'pane-1')).toBeUndefined();
  });
});

describe('discardedPanes', () => {
  it('names the panes closed, or showing another app', () => {
    expect(discardedPanes(SPLIT, unsplit(SPLIT, 'pane-2'))).toEqual(['pane-1']);
    expect(discardedPanes(SPLIT, openApp(SPLIT, { appId: LAUNCHER_APP_ID, paneId: 'pane-2' }))).toEqual(['pane-2']);
  });

  it('names none when the panes keep their apps, wherever they are', () => {
    expect(discardedPanes(SPLIT, swap(SPLIT))).toEqual([]);
    expect(discardedPanes(SPLIT, focus(SPLIT, 'pane-1'))).toEqual([]);
    expect(discardedPanes(SINGLE, split(SINGLE, SCREEN))).toEqual([]);
  });
});

describe('withKnownApps', () => {
  it('keeps a layout whose apps all exist as it is', () => {
    expect(withKnownApps(SPLIT, () => true)).toBe(SPLIT);
  });

  it('shows the launcher where an app no longer exists', () => {
    expect(withKnownApps(SPLIT, (appId) => appId !== SCREEN).panes).toEqual([
      { appId: WHITEBOARD, id: 'pane-1' },
      { appId: LAUNCHER_APP_ID, id: 'pane-2' },
    ]);
  });
});
