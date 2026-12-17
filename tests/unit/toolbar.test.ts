import { Jadis } from '@jadis/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { layout } from '../../src/services/layout/layout.service';
import { WbToolbar } from '../../src/shell/toolbar';

import type { JlButton } from '@syware/jlib';

const buttonOf = (toolbar: WbToolbar, selector: string): JlButton | null | undefined =>
  toolbar.shadowRoot?.querySelector<JlButton>(selector);

const presetsOf = (toolbar: WbToolbar): JlButton[] => [
  ...(toolbar.shadowRoot?.querySelectorAll<JlButton>('.presets jl-button') ?? []),
];

const splitControlsOf = (toolbar: WbToolbar): HTMLElement | null | undefined =>
  toolbar.shadowRoot?.querySelector<HTMLElement>('.split-controls');

const press = (button: JlButton | null | undefined): void => {
  button?.events.emit('press');
};

const renderToolbar = async (): Promise<WbToolbar> => {
  const toolbar = document.body.appendChild(new WbToolbar());
  await Jadis.settled();
  return toolbar;
};

// The toolbar follows the app's one layout service: each test starts from one pane.
describe('wb-toolbar', () => {
  beforeEach(() => {
    layout.unsplit(layout.current().focusedPaneId);
  });

  afterEach(() => {
    document.body.replaceChildren();
  });

  it('splits from one pane, and shows the split controls', async () => {
    const toolbar = await renderToolbar();
    expect(splitControlsOf(toolbar)?.hidden).toBe(true);
    expect(buttonOf(toolbar, '.split-toggle')?.label.get()).toBe('Diviser');

    press(buttonOf(toolbar, '.split-toggle'));

    expect(layout.current().mode).toBe('split');
    expect(splitControlsOf(toolbar)?.hidden).toBe(false);
    expect(buttonOf(toolbar, '.split-toggle')?.label.get()).toBe('Plein écran');
  });

  it('keeps the focused pane when it unsplits', async () => {
    layout.split();
    const [left] = layout.current().panes;
    layout.focus(left?.id ?? '');
    const toolbar = await renderToolbar();

    press(buttonOf(toolbar, '.split-toggle'));

    expect(layout.current().mode).toBe('single');
    expect(layout.current().panes.map((pane) => pane.id)).toEqual([left?.id]);
  });

  it('applies a preset and marks it as chosen, the others not', async () => {
    layout.split();
    const toolbar = await renderToolbar();
    const [thirty, fifty, seventy] = presetsOf(toolbar);

    press(seventy);

    expect(layout.current().ratio).toBe(0.7);
    expect([thirty, fifty, seventy].map((button) => button?.variant.get())).toEqual([
      'secondary',
      'secondary',
      'primary',
    ]);
  });

  it('marks no preset after a ratio of its own', async () => {
    layout.split();
    const toolbar = await renderToolbar();

    layout.setRatio(0.42);

    expect(presetsOf(toolbar).map((button) => button.variant.get())).toEqual(['secondary', 'secondary', 'secondary']);
  });

  it('swaps the panes', async () => {
    layout.split();
    const ids = layout.current().panes.map((pane) => pane.id);
    const toolbar = await renderToolbar();

    press(buttonOf(toolbar, '.swap'));

    expect(layout.current().panes.map((pane) => pane.id)).toEqual(ids.toReversed());
  });
});
