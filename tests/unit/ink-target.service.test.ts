import { describe, expect, it } from 'vitest';

import { DEFAULT_INK_SETTINGS } from '../../src/ink/ink.constants';
import { createInkTargetService } from '../../src/services/ink-target/ink-target.service';

import type { InkSettings } from '../../src/types/ink.types';
import type { InkCommand, InkDockView, InkTarget } from '../../src/types/ink-target.types';

const fakeInk = () => {
  const commands: InkCommand[] = [];
  const chosen: InkSettings[] = [];
  const target: InkTarget = {
    inkState: () => ({ canRedo: false, canUndo: commands.length > 0, frame: 'none', isEmpty: true }),
    runInk: (command) => commands.push(command),
    useInkSettings: (each) => chosen.push(each),
  };
  return { chosen, commands, target };
};

const createService = (kept?: InkSettings) => {
  const written: InkSettings[] = [];
  const service = createInkTargetService({ keep: (each) => written.push(each), kept: () => kept });
  const heard: InkDockView[] = [];
  service.bus.register('change', (view) => heard.push(view), new AbortController().signal);
  return { heard, service, written };
};

describe('inkTargets', () => {
  it('starts on the settings of the last lesson, with no ink to drive', () => {
    const kept: InkSettings = { color: 'blue', tool: 'highlighter', width: 'thick' };

    expect(createService(kept).service.current()).toEqual({ settings: kept, target: undefined });
    expect(createService().service.current().settings).toEqual(DEFAULT_INK_SETTINGS);
  });

  it('gives the focused ink the settings chosen, and drives it', () => {
    const { heard, service } = createService();
    const ink = fakeInk();

    service.attach(ink.target, new AbortController().signal);
    service.run('undo');

    expect(ink.chosen).toEqual([DEFAULT_INK_SETTINGS]);
    expect(ink.commands).toEqual(['undo']);
    expect(heard.at(-1)?.target?.canUndo).toBe(false);
    service.refresh(ink.target);
    expect(heard.at(-1)?.target?.canUndo).toBe(true);
  });

  it('keeps a choice for the next lesson, and gives it to the ink attached now and later', () => {
    const { service, written } = createService();
    const first = fakeInk();
    service.attach(first.target, new AbortController().signal);

    service.choose({ color: 'red' });
    const second = fakeInk();
    service.attach(second.target, new AbortController().signal);

    const red = { ...DEFAULT_INK_SETTINGS, color: 'red' };
    expect(written).toEqual([red]);
    expect(first.chosen.at(-1)).toEqual(red);
    expect(second.chosen).toEqual([red]);
  });

  it('lets go of the ink when its pane says so, not when an ink it replaced does', () => {
    const { heard, service } = createService();
    const left = new AbortController();
    const right = new AbortController();
    const rightInk = fakeInk();
    service.attach(fakeInk().target, left.signal);
    service.attach(rightInk.target, right.signal);

    left.abort();
    expect(service.current().target).toBeDefined();
    service.run('clear');
    expect(rightInk.commands).toEqual(['clear']);

    right.abort();
    expect(heard.at(-1)?.target).toBeUndefined();
  });

  it('ignores news of an ink it does not drive', () => {
    const { heard, service } = createService();
    service.attach(fakeInk().target, new AbortController().signal);
    const count = heard.length;

    service.refresh(fakeInk().target);

    expect(heard).toHaveLength(count);
  });
});
