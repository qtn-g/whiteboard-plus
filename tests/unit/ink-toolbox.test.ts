import { Jadis } from '@jadis/core';
import { afterEach, describe, expect, it } from 'vitest';

import { WbInkToolbox } from '../../src/ink/ink-toolbox';

import type { JlButton, JlSegmented } from '@syware/jlib';
import type { InkSettings, InkTool } from '../../src/types/ink.types';

const renderToolbox = async (): Promise<{ toolbox: WbInkToolbox; chosen: InkSettings[] }> => {
  const toolbox = document.body.appendChild(new WbInkToolbox());
  await Jadis.settled();
  const chosen: InkSettings[] = [];
  toolbox.events.register('settings', (settings) => chosen.push(settings));
  return { chosen, toolbox };
};

const find = <T extends Element>(toolbox: WbInkToolbox, selector: string): T | null | undefined =>
  toolbox.shadowRoot?.querySelector<T>(selector);

describe('wb-ink-toolbox', () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it('offers the pen first, black and medium, with nothing to undo, redo or clear', async () => {
    const { toolbox } = await renderToolbox();

    expect(find<JlSegmented<InkTool>>(toolbox, '.tools')?.value.get()).toBe('pen');
    expect(find(toolbox, '.swatch[aria-pressed="true"]')?.getAttribute('aria-label')).toBe('Noir');
    expect(['.undo', '.redo', '.clear'].map((selector) => find<JlButton>(toolbox, selector)?.disabled.get())).toEqual([
      true,
      true,
      true,
    ]);
  });

  it('chooses a colour with one tap, and says which', async () => {
    const { chosen, toolbox } = await renderToolbox();
    const red = [...(toolbox.shadowRoot?.querySelectorAll<HTMLButtonElement>('.swatch') ?? [])].find(
      (swatch) => swatch.getAttribute('aria-label') === 'Rouge',
    );

    red?.click();

    expect(chosen).toEqual([{ color: 'red', tool: 'pen', width: 'medium' }]);
    expect(red?.getAttribute('aria-pressed')).toBe('true');
  });

  it('hides colours and widths for the eraser', async () => {
    const { chosen, toolbox } = await renderToolbox();

    find<JlSegmented<InkTool>>(toolbox, '.tools')?.events.emit('change', 'eraser');

    expect(chosen.at(-1)?.tool).toBe('eraser');
    expect(find<HTMLElement>(toolbox, '.colors')?.hidden).toBe(true);
    expect(find<HTMLElement>(toolbox, '.widths')?.hidden).toBe(true);
  });

  it('shows freeze and save only with a frame, and "resume" once frozen', async () => {
    const { toolbox } = await renderToolbox();
    expect(find<HTMLElement>(toolbox, '.frame')?.hidden).toBe(true);

    toolbox.frame.set('unavailable');
    expect(find<HTMLElement>(toolbox, '.frame')?.hidden).toBe(false);
    expect(find<JlButton>(toolbox, '.freeze')?.disabled.get()).toBe(true);
    expect(find<JlButton>(toolbox, '.save')?.disabled.get()).toBe(true);

    toolbox.frame.set('frozen');
    expect(find<JlButton>(toolbox, '.freeze')?.label.get()).toBe('Reprendre');
    expect(find<JlButton>(toolbox, '.save')?.disabled.get()).toBe(false);
  });

  it('asks to freeze, or to resume once frozen', async () => {
    const { toolbox } = await renderToolbox();
    const asked: string[] = [];
    toolbox.events.register('freeze', () => asked.push('freeze'));
    toolbox.events.register('unfreeze', () => asked.push('unfreeze'));
    const freeze = find<JlButton>(toolbox, '.freeze');

    toolbox.frame.set('live');
    freeze?.events.emit('press');
    toolbox.frame.set('frozen');
    freeze?.events.emit('press');

    expect(asked).toEqual(['freeze', 'unfreeze']);
  });
});
