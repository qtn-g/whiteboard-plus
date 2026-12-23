import { Bus } from '@jadis/core';

import { DEFAULT_INK_SETTINGS } from '../../ink/ink.constants';
import { settings } from '../settings/settings.service';

import type { InkKeptTool, InkSettings } from '../../types/ink.types';
import type {
  AttachedInk,
  InkDockView,
  InkTarget,
  InkTargetDependencies,
  InkTargetEvents,
  InkTargetService,
} from '../../types/ink-target.types';

/** The tool of a first lesson, that a tool never chosen before "Déplacer" goes back to. */
const DEFAULT_KEPT_TOOL: InkKeptTool = 'pen';

/**
 * One dock drives the ink of one pane at a time: the one focused last that has ink. Each pane attaches its ink when
 * it gains focus, or offers it behind the others while not focused; an ink that goes gives the dock back to the one
 * before it. The dock's tool, colour and width go to the ink driven, and to each ink as it is driven; a colour tapped
 * recolours what the ink driven has selected, and the ink the dock no longer drives lets go of its selection.
 */
export const createInkTargetService = ({ keep, kept }: InkTargetDependencies): InkTargetService => {
  const bus = new Bus<InkTargetEvents>();
  /** The inks attached, the one the dock drives last. */
  let attachments: readonly AttachedInk[] = [];
  let chosen: InkSettings | undefined;
  /** The tool before "Déplacer", which the ink with no zoom, and the next lesson, go back to. */
  let lastTool: InkKeptTool | undefined;

  // Read when first needed: the settings are loaded at start, after this module.
  const settingsNow = (): InkSettings => chosen ?? kept() ?? DEFAULT_INK_SETTINGS;

  /** The settings with a tool that works anywhere: "Déplacer" gives way to the last other one. */
  const withoutMove = (from: InkSettings): InkSettings & { readonly tool: InkKeptTool } => {
    const { tool } = from;
    return { ...from, tool: tool === 'move' ? (lastTool ?? DEFAULT_KEPT_TOOL) : tool };
  };

  const driven = (): InkTarget | undefined => attachments.at(-1)?.target;

  const current = (): InkDockView => ({
    paneId: attachments.at(-1)?.paneId,
    settings: settingsNow(),
    target: driven()?.inkState(),
  });

  const announce = (): void => {
    bus.emit('change', current());
  };

  /** The ink the dock drove before lets go of its selection once another takes its place; the same ink keeps it. */
  const releaseReplaced = (before: AttachedInk | undefined, after: AttachedInk | undefined): void => {
    if (after?.target === before?.target) {
      return;
    }
    before?.target.releaseInk();
  };

  /** Ink that stays on its picture has nothing to move: the last other tool is active on it. */
  const leaveMoveWithoutZoom = (target: InkTarget | undefined): void => {
    if (!target || target.inkState().zoom !== undefined || settingsNow().tool !== 'move') {
      return;
    }
    chosen = withoutMove(settingsNow());
  };

  /**
   * Replaces the inks attached, and tells the one driven now, if it changed, the settings it draws with. The same ink
   * given from another pane is said again: the dock names its pane.
   */
  const updateAttachments = (next: readonly AttachedInk[]): void => {
    const before = attachments.at(-1);
    attachments = next;
    const after = attachments.at(-1);
    if (after?.target === before?.target && after?.paneId === before?.paneId) {
      return;
    }
    releaseReplaced(before, after);
    leaveMoveWithoutZoom(after?.target);
    after?.target.useInkSettings(settingsNow());
    announce();
  };

  const release = (attachment: AttachedInk): void => {
    updateAttachments(attachments.filter((each) => each !== attachment));
  };

  /** Puts the ink among those attached, once, where `place` says, and lets it go when its signal aborts. */
  const add = (
    { paneId, signal, target }: AttachedInk,
    place: (others: readonly AttachedInk[], attachment: AttachedInk) => readonly AttachedInk[],
  ): void => {
    if (signal.aborted) {
      return;
    }
    const attachment: AttachedInk = { paneId, signal, target };
    signal.addEventListener('abort', () => release(attachment), { once: true });
    updateAttachments(
      place(
        attachments.filter((each) => each.target !== target),
        attachment,
      ),
    );
  };

  const attach: InkTargetService['attach'] = (target, { paneId, signal }) => {
    if (driven() === target && attachments.at(-1)?.paneId === paneId) {
      return;
    }
    add({ paneId, signal, target }, (others, attachment) => [...others, attachment]);
  };

  const offer: InkTargetService['offer'] = (target, { paneId, signal }) => {
    if (attachments.some((each) => each.target === target)) {
      return;
    }
    add({ paneId, signal, target }, (others, attachment) => [attachment, ...others]);
  };

  const choose: InkTargetService['choose'] = (change) => {
    const before = settingsNow();
    const next = { ...before, ...change };
    lastTool = withoutMove(before).tool;
    chosen = next;
    keep(withoutMove(next));
    driven()?.useInkSettings(next);
    announce();
  };

  const refresh: InkTargetService['refresh'] = (target) => {
    if (driven() !== target) {
      return;
    }
    announce();
  };

  return {
    attach,
    bus,
    choose,
    chooseBackground: (background) => driven()?.useBackground?.(background),
    current,
    offer,
    refresh,
    run: (command) => driven()?.runInk(command),
  };
};

export const inkTargets: InkTargetService = createInkTargetService({
  keep: (chosen) => settings.set('ink', chosen),
  kept: () => settings.get('ink'),
});
