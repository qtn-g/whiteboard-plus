import { describe, expect, it } from 'vitest';

import { inkContextOf } from '../../src/shell/dock-context';

import type { LayoutState } from '../../src/types/layout.types';

const single: LayoutState = {
  focusedPaneId: 'pane-1',
  mode: 'single',
  panes: [{ appId: 'whiteboard', id: 'pane-1' }],
  ratio: 0.5,
};

const split: LayoutState = {
  focusedPaneId: 'pane-2',
  mode: 'split',
  panes: [
    { appId: 'whiteboard', id: 'pane-1' },
    { appId: 'timer', id: 'pane-2' },
  ],
  ratio: 0.5,
};

describe('inkContextOf', () => {
  it('names the app of the pane whose ink is driven, with no side on one pane', () => {
    expect(inkContextOf({ layout: single, paneId: 'pane-1' })).toEqual({ appId: 'whiteboard', side: undefined });
  });

  it('says the side of that pane once split, even when another pane is focused', () => {
    expect(inkContextOf({ layout: split, paneId: 'pane-1' })).toEqual({ appId: 'whiteboard', side: 'start' });
    expect(inkContextOf({ layout: split, paneId: 'pane-2' })).toEqual({ appId: 'timer', side: 'end' });
  });

  it('names the focused pane for ink given with no pane, and nothing for a pane gone', () => {
    expect(inkContextOf({ layout: split, paneId: undefined })?.appId).toBe('timer');
    expect(inkContextOf({ layout: split, paneId: 'pane-9' })).toBeUndefined();
  });
});
