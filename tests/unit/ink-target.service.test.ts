import { describe, expect, it } from 'vitest';

import { DEFAULT_INK_SETTINGS } from '../../src/ink/ink.constants';
import { createInkTargetService } from '../../src/services/ink-target/ink-target.service';

import type { InkSettings } from '../../src/types/ink.types';
import type { InkCommand, InkDockView, InkTarget, InkTargetState } from '../../src/types/ink-target.types';

const fakeInk = (state: Partial<InkTargetState> = {}) => {
  const commands: InkCommand[] = [];
  const chosen: InkSettings[] = [];
  /** The colours chosen as a choice, which recolour what the ink has selected; and each time it let go of it. */
  const released: number[] = [];
  const target: InkTarget = {
    inkState: () => ({
      canRedo: false,
      canUndo: commands.length > 0,
      frame: 'none',
      isEmpty: true,
      zoom: undefined,
      ...state,
    }),
    releaseInk: () => released.push(released.length),
    runInk: (command) => commands.push(command),
    useInkSettings: (each) => chosen.push(each),
  };
  return { chosen, commands, released, target };
};

const createService = (kept?: InkSettings) => {
  const written: InkSettings[] = [];
  const service = createInkTargetService({
    keep: (each) => written.push(each),
    kept: () => kept,
  });
  const heard: InkDockView[] = [];
  service.bus.register('change', (view) => heard.push(view), new AbortController().signal);
  return { heard, service, written };
};

describe('inkTargets', () => {
  it('starts on the settings of the last lesson, with no ink to drive', () => {
    const kept: InkSettings = {
      color: 'blue',
      eraser: 'stroke',
      highlight: 'pink',
      tool: 'highlighter',
      width: 'thick',
    };

    expect(createService(kept).service.current()).toEqual({
      settings: kept,
      target: undefined,
    });
    expect(createService().service.current().settings).toEqual(DEFAULT_INK_SETTINGS);
  });

  it('gives the focused ink the settings chosen, and drives it', () => {
    const { heard, service } = createService();
    const ink = fakeInk();

    service.attach(ink.target, { signal: new AbortController().signal });
    service.run('undo');

    expect(ink.chosen).toEqual([DEFAULT_INK_SETTINGS]);
    expect(ink.commands).toEqual(['undo']);
    expect(heard.at(-1)?.target?.canUndo).toBe(false);
    service.refresh(ink.target);
    expect(heard.at(-1)?.target?.canUndo).toBe(true);
  });

  it('says which pane the ink driven is in, and the one before it once that ink goes', () => {
    const { heard, service } = createService();
    const board = new AbortController();
    const screen = new AbortController();

    service.attach(fakeInk().target, { paneId: 'pane-1', signal: board.signal });
    expect(service.current().paneId).toBe('pane-1');
    service.attach(fakeInk().target, { paneId: 'pane-2', signal: screen.signal });
    expect(heard.at(-1)?.paneId).toBe('pane-2');

    screen.abort();
    expect(heard.at(-1)?.paneId).toBe('pane-1');
    board.abort();
    expect(service.current().paneId).toBeUndefined();
  });

  it('keeps a choice for the next lesson, and gives it to the ink attached now and later', () => {
    const { service, written } = createService();
    const first = fakeInk();
    service.attach(first.target, { signal: new AbortController().signal });

    service.choose({ color: 'red' });
    const second = fakeInk();
    service.attach(second.target, { signal: new AbortController().signal });

    const red = { ...DEFAULT_INK_SETTINGS, color: 'red' };
    expect(written).toEqual([red]);
    expect(first.chosen.at(-1)).toEqual(red);
    expect(second.chosen).toEqual([red]);
  });

  it("keeps the eraser's way with the tool, colour and width, and gives it to every ink driven", () => {
    const { service, written } = createService({ ...DEFAULT_INK_SETTINGS, color: 'red', width: 'thick' });
    const first = fakeInk();
    service.attach(first.target, { signal: new AbortController().signal });

    service.choose({ tool: 'eraser' });
    service.choose({ eraser: 'stroke' });
    const second = fakeInk();
    service.attach(second.target, { signal: new AbortController().signal });

    const chosen: InkSettings = {
      color: 'red',
      eraser: 'stroke',
      highlight: 'yellow',
      tool: 'eraser',
      width: 'thick',
    };
    expect(written.at(-1)).toEqual(chosen);
    expect(first.chosen.at(-1)).toEqual(chosen);
    expect(second.chosen).toEqual([chosen]);
    expect(createService(chosen).service.current().settings).toEqual(chosen);
  });

  it("keeps the pen's colour when the highlighter's is chosen, and the reverse, both for the next lesson", () => {
    const { service, written } = createService();

    service.choose({ color: 'red' });
    service.choose({ highlight: 'green' });
    expect(service.current().settings).toMatchObject({ color: 'red', highlight: 'green' });
    service.choose({ color: 'blue' });

    expect(written.at(-1)).toMatchObject({ color: 'blue', highlight: 'green' });
    expect(createService(written.at(-1)).service.current().settings).toMatchObject({
      color: 'blue',
      highlight: 'green',
    });
  });

  it('keeps "Déplacer" for this lesson only: the next one starts with the last other tool', () => {
    const { service, written } = createService();
    service.attach(fakeInk({ zoom: 1 }).target, { signal: new AbortController().signal });

    service.choose({ tool: 'highlighter' });
    service.choose({ tool: 'move' });
    service.choose({ color: 'red' });

    expect(service.current().settings.tool).toBe('move');
    expect(written.map(({ tool }) => tool)).toEqual(['highlighter', 'highlighter', 'highlighter']);
    expect(createService(written.at(-1)).service.current().settings).toMatchObject({
      color: 'red',
      tool: 'highlighter',
    });
  });

  it('goes back to the last other tool once it drives ink with no zoom, and keeps "Déplacer" on ink that has one', () => {
    const { service } = createService({ ...DEFAULT_INK_SETTINGS, tool: 'eraser' });
    const board = fakeInk({ zoom: 1 });
    const worksheet = fakeInk({ zoom: 2 });
    const screen = fakeInk({ frame: 'live' });
    service.attach(board.target, { signal: new AbortController().signal });
    service.choose({ tool: 'move' });
    service.attach(worksheet.target, { signal: new AbortController().signal });
    expect(worksheet.chosen.at(-1)?.tool).toBe('move');

    service.attach(screen.target, { signal: new AbortController().signal });

    expect(screen.chosen.map(({ tool }) => tool)).toEqual(['eraser']);
    expect(service.current().settings.tool).toBe('eraser');
  });

  it('lets go of the ink when its pane says so, not when an ink it replaced does', () => {
    const { heard, service } = createService();
    const left = new AbortController();
    const right = new AbortController();
    const rightInk = fakeInk();
    service.attach(fakeInk().target, { signal: left.signal });
    service.attach(rightInk.target, { signal: right.signal });

    left.abort();
    expect(service.current().target).toBeDefined();
    service.run('clear');
    expect(rightInk.commands).toEqual(['clear']);

    right.abort();
    expect(heard.at(-1)?.target).toBeUndefined();
  });

  it('ignores news of an ink it does not drive', () => {
    const { heard, service } = createService();
    service.attach(fakeInk().target, { signal: new AbortController().signal });
    const count = heard.length;

    service.refresh(fakeInk().target);

    expect(heard).toHaveLength(count);
  });
  it('gives the dock back to the ink attached before, once the one it drives goes', () => {
    const { heard, service } = createService();
    const board = fakeInk();
    const screen = new AbortController();
    service.attach(board.target, { signal: new AbortController().signal });
    service.attach(fakeInk({ frame: 'live' }).target, { signal: screen.signal });
    service.choose({ color: 'red' });

    screen.abort();
    service.run('undo');

    expect(heard.at(-1)?.target?.frame).toBe('none');
    expect(board.commands).toEqual(['undo']);
    expect(board.chosen.at(-1)).toEqual({ ...DEFAULT_INK_SETTINGS, color: 'red' });
  });

  it('drives an ink attached again, from where it was among the others', () => {
    const { service } = createService();
    const left = fakeInk();
    const right = fakeInk();
    service.attach(left.target, { signal: new AbortController().signal });
    service.attach(right.target, { signal: new AbortController().signal });

    service.attach(left.target, { signal: new AbortController().signal });
    service.run('clear');

    expect(left.commands).toEqual(['clear']);
    expect(right.commands).toEqual([]);
  });

  it('drives an ink offered only once no other is attached', () => {
    const { service } = createService();
    const focused = fakeInk();
    const offered = fakeInk();
    const focus = new AbortController();
    service.attach(focused.target, { signal: focus.signal });

    service.offer(offered.target, { signal: new AbortController().signal });
    service.run('undo');
    expect([focused.commands, offered.commands]).toEqual([['undo'], []]);

    focus.abort();
    service.run('redo');
    expect(offered.commands).toEqual(['redo']);
  });

  it('keeps an ink where it is when offered again, not behind the others', () => {
    const { service } = createService();
    const driven = fakeInk();
    service.offer(fakeInk().target, { signal: new AbortController().signal });
    service.attach(driven.target, { signal: new AbortController().signal });

    service.offer(driven.target, { signal: new AbortController().signal });
    service.run('clear');

    expect(driven.commands).toEqual(['clear']);
  });

  it('lets go of what the ink driven selected once the dock drives another, not when it drives it again', () => {
    const { service } = createService();
    const left = fakeInk();
    const right = fakeInk();
    service.attach(left.target, { paneId: 'pane-1', signal: new AbortController().signal });
    service.attach(left.target, { paneId: 'pane-1', signal: new AbortController().signal });
    expect(left.released).toEqual([]);

    service.attach(right.target, { paneId: 'pane-2', signal: new AbortController().signal });

    expect(left.released).toHaveLength(1);
    expect(right.released).toEqual([]);
  });
});
