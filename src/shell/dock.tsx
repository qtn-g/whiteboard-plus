import { Jadis } from '@jadis/core';
import { JlButton, JlIcon, JlMenu } from '@syware/jlib';

import { SCREEN_APP_ID, SCREEN_ICON } from '../apps/screen/screen.constants';
import { WbShareDialog } from '../apps/screen/share-dialog';
import { i18n } from '../i18n/i18n';
import { INK_COLOR_ORDER, INK_COLORS, INK_ICON, INK_TOOL_ORDER, INK_WIDTH_ORDER, INK_ZOOM } from '../ink/ink.constants';
import { inkGuard } from '../services/ink-guard/ink-guard.service';
import { inkTargets } from '../services/ink-target/ink-target.service';
import { showApp, unsplit } from '../services/layout/layout.rules';
import { layout } from '../services/layout/layout.service';
import { screenShare } from '../services/screen-share/screen-share.service';
import { settings } from '../services/settings/settings.service';
import { nameButton, nameIconButton } from './button-name';
import styles from './dock.css?inline';
import { nextFocusIndex } from './dock-focus';
import {
  DOCK_ICON_SIZE,
  DOCK_LABELLED_ICON_SIZE,
  DOCK_WIDTH_DOT,
  LOCALE_LABEL,
  LOCALE_NAME,
  SHELL_ICON,
} from './shell.constants';

import type { MenuItem } from '@syware/jlib';
import type { DockButtonOptions } from '../types/dock.types';
import type { AppLocale } from '../types/i18n.types';
import type { InkColor, InkFrameMode, InkSettings, InkTool, InkWidth } from '../types/ink.types';
import type { LayoutChange } from '../types/ink-guard.types';
import type { InkDockView } from '../types/ink-target.types';
import type { LayoutState } from '../types/layout.types';

/**
 * The one floating bar at the bottom of the board, with every action within a child's reach: the ink it drives
 * (tool, colour, width, undo, redo, clear, and the whiteboard's zoom), then sharing the screen, the split, and the language; each pane's chip opens the apps. It shows
 * only what applies now: no colours for the eraser, no ink controls without ink, swap and full screen once split,
 * "share" while nothing is shared; the share's own actions are in its window. Drawing on the shared screen, it says
 * so with "Écran" at its start, offers freeze and save, and its layout buttons show their icon alone.
 *
 * The tool, colour and width are native toggle buttons: jl-button says nothing of being pressed, and these must
 * (`aria-pressed`). The other buttons are jl-buttons whose icon is slotted, so that it takes the dock's size.
 */
export class WbDock extends Jadis {
  static readonly selector = 'wb-dock';

  private readonly _layout = this.useChange<LayoutState>(layout.current(), (state) => this.drawLayout(state), {
    immediate: true,
  });

  private readonly _isSharing = this.useChange(false, (isSharing) => this.drawSharing(isSharing), { immediate: true });

  private readonly _ink = this.useChange<InkDockView>(inkTargets.current(), (view) => this.drawInk(view), {
    immediate: true,
  });

  private readonly _tools = new Map<InkTool, HTMLButtonElement>();

  private readonly _swatches = new Map<InkColor, HTMLButtonElement>();

  private readonly _widths = new Map<InkWidth, HTMLButtonElement>();

  private readonly _refs = this.useRefs((ref) => ({
    clear: ref<JlButton>('.clear'),
    colors: ref<HTMLFieldSetElement>('.colors'),
    dock: ref<HTMLDivElement>('.dock'),
    frame: ref<HTMLDivElement>('.frame'),
    freeze: ref<JlButton>('.freeze'),
    freezeIcon: ref<JlIcon>('.freeze jl-icon'),
    inkControls: ref<HTMLDivElement>('.ink-controls'),
    language: ref<JlMenu<AppLocale>>('.language'),
    languageButton: ref<JlButton>('.language-button'),
    languageCode: ref<HTMLSpanElement>('.language-code'),
    redo: ref<JlButton>('.redo'),
    save: ref<JlButton>('.save'),
    screenChip: ref<HTMLSpanElement>('.screen-chip'),
    screenChipName: ref<HTMLSpanElement>('.screen-chip .name'),
    share: ref<JlButton>('.share'),
    shareDialog: ref(WbShareDialog),
    split: ref<JlButton>('.split'),
    swap: ref<JlButton>('.swap'),
    tools: ref<HTMLFieldSetElement>('.tools'),
    undo: ref<JlButton>('.undo'),
    unsplit: ref<JlButton>('.unsplit'),
    widths: ref<HTMLFieldSetElement>('.widths'),
    zoom: ref<HTMLDivElement>('.zoom'),
    zoomIn: ref<JlButton>('.zoom-in'),
    zoomLevel: ref<JlButton>('.zoom-level'),
    zoomLevelText: ref<HTMLSpanElement>('.zoom-level .level'),
    zoomOut: ref<JlButton>('.zoom-out'),
  }));

  constructor() {
    super();
    this.useTranslation(i18n, () => this.writeTexts());
  }

  templateHtml(): Node {
    const tools = INK_TOOL_ORDER.map((tool) => this.createTool(tool));
    const swatches = INK_COLOR_ORDER.map((color) => this.createSwatch(color));
    const widths = INK_WIDTH_ORDER.map((width) => this.createWidth(width));
    return (
      // The dialog beside the dock, not in it: its buttons are not the dock's.
      <div class="frame-of-dock">
        <div class="dock" role="toolbar">
          <span class="screen-chip">
            <JlIcon name={SCREEN_ICON} size={DOCK_LABELLED_ICON_SIZE} />
            <span class="name" />
          </span>
          <div class="group ink-controls">
            <fieldset class="rail tools">{tools}</fieldset>
            <fieldset class="group colors">{swatches}</fieldset>
            <fieldset class="group widths">{widths}</fieldset>
            <span class="separator" aria-hidden="true" />
            {this.createIconButton({ className: 'undo', icon: INK_ICON.undo, onPress: () => inkTargets.run('undo') })}
            {this.createIconButton({ className: 'redo', icon: INK_ICON.redo, onPress: () => inkTargets.run('redo') })}
            {this.createIconButton({
              className: 'clear',
              icon: INK_ICON.clear,
              onPress: () => inkTargets.run('clear'),
            })}
            <span class="separator" aria-hidden="true" />
            {/* The whiteboard's only: the ink over the shared screen stays on its picture. */}
            <div class="group zoom">
              {this.createIconButton({
                className: 'zoom-out',
                icon: INK_ICON.zoomOut,
                onPress: () => inkTargets.run('zoomOut'),
              })}
              <JlButton class="zoom-level" variant="ghost" onPress={() => inkTargets.run('zoomReset')}>
                <span class="level" />
              </JlButton>
              {this.createIconButton({
                className: 'zoom-in',
                icon: INK_ICON.zoomIn,
                onPress: () => inkTargets.run('zoomIn'),
              })}
              <span class="separator" aria-hidden="true" />
            </div>
          </div>
          {/* Over a picture only: the shared screen's. */}
          <div class="group frame">
            {this.createLabelledButton({
              className: 'freeze',
              icon: INK_ICON.freeze,
              onPress: () => this.toggleFreeze(),
            })}
            {this.createLabelledButton({
              className: 'save',
              icon: INK_ICON.save,
              onPress: () => inkTargets.run('save'),
            })}
            <span class="separator" aria-hidden="true" />
          </div>
          <div class="group layout">
            {this.createLabelledButton({
              className: 'share',
              icon: SHELL_ICON.share,
              onPress: () => void this.share(),
            })}
            {this.createLabelledButton({ className: 'split', icon: SHELL_ICON.split, onPress: () => layout.split() })}
            {this.createIconButton({ className: 'swap', icon: SHELL_ICON.swap, onPress: () => layout.swap() })}
            {this.createLabelledButton({
              className: 'unsplit',
              icon: SHELL_ICON.unsplit,
              onPress: () => void this.unsplit(),
            })}
          </div>
          <span class="separator" aria-hidden="true" />
          <JlMenu<AppLocale>
            class="language"
            placement="top-end"
            items={i18n.locales.map((locale): MenuItem<AppLocale> => ({ label: LOCALE_NAME[locale], value: locale }))}
            onSelect={(locale) => this.chooseLocale(locale)}
          >
            <JlButton slot="trigger" class="language-button">
              <span class="language-code" aria-hidden="true" />
              <span class="name sr-only" />
            </JlButton>
          </JlMenu>
        </div>
        <WbShareDialog />
      </div>
    );
  }

  templateCss(): string {
    return styles;
  }

  onConnect(): void {
    this._layout.set(layout.current());
    this.onBus(layout.bus, 'change', (state) => this._layout.set(state));
    this._isSharing.set(Boolean(screenShare.current()));
    this.onBus(screenShare.bus, 'started', () => this._isSharing.set(true));
    this.onBus(screenShare.bus, 'ended', () => this._isSharing.set(false));
    this._ink.set(inkTargets.current());
    this.onBus(inkTargets.bus, 'change', (view) => this._ink.set(view));
    this.on(this._refs.dock, 'keydown', (event) => this.moveFocus(event));
  }

  /**
   * The arrows, Home and End move the focus along the dock, as along any toolbar. Tab still stops on each button:
   * jl-button takes no tabindex, so the dock cannot be one stop (to be raised on jlib's issues).
   */
  private moveFocus(event: KeyboardEvent): void {
    const controls = this.focusableControls();
    // A key pressed elsewhere, such as in the language menu's list, is not the dock's.
    const index = event.target instanceof HTMLElement ? controls.indexOf(event.target) : -1;
    const next = index < 0 ? undefined : nextFocusIndex({ count: controls.length, index, key: event.key });
    if (next === undefined) {
      return;
    }
    event.preventDefault();
    controls[next]?.focus();
  }

  /** The dock's buttons that take the focus, in order: not those hidden or left out, nor those that can do nothing. */
  private focusableControls(): HTMLElement[] {
    return [...this._refs.dock.querySelectorAll<HTMLElement>('button, jl-button')].filter(
      (control) => control.closest('[hidden]') === null && isShown(control) && !isDisabled(control),
    );
  }

  // The tools, colours and widths are native toggles: jl-button has no pressed state to say which one is chosen,
  // and draws its icon at one size only. To go once jlib has both (to be raised on jlib's issues).
  private createTool(tool: InkTool): HTMLButtonElement {
    const button: HTMLButtonElement = (
      <button class="toggle tool" type="button" onclick={() => this.choose({ tool })}>
        <JlIcon name={INK_ICON[tool]} size={DOCK_ICON_SIZE} />
      </button>
    );
    this._tools.set(tool, button);
    return button;
  }

  /** A colour is a round chip in the ink's own colour, the one colour the interface shows. */
  private createSwatch(color: InkColor): HTMLButtonElement {
    const button: HTMLButtonElement = (
      <button class="swatch" type="button" onclick={() => this.choose({ color })}>
        <span class="chip" />
      </button>
    );
    button.style.setProperty('--swatch', INK_COLORS[color]);
    this._swatches.set(color, button);
    return button;
  }

  /** A width is a dot as wide as it draws, in the colour chosen. */
  private createWidth(width: InkWidth): HTMLButtonElement {
    const button: HTMLButtonElement = (
      <button class="toggle width" type="button" onclick={() => this.choose({ width })}>
        <span class="dot" />
      </button>
    );
    button.style.setProperty('--dot', `${DOCK_WIDTH_DOT[width]}px`);
    this._widths.set(width, button);
    return button;
  }

  /** A button with an icon alone: its name is read, not shown, and shows as a tooltip. */
  private createIconButton({ className, icon, onPress }: DockButtonOptions): JlButton {
    return (
      <JlButton class={`icon-button ${className}`} variant="ghost" onPress={onPress}>
        <JlIcon name={icon} size={DOCK_ICON_SIZE} />
        <span class="name sr-only" />
      </JlButton>
    );
  }

  /** A button with an icon and its name; on a narrow board, its icon alone (see the dock's styles). */
  private createLabelledButton({ className, icon, onPress }: DockButtonOptions): JlButton {
    return (
      <JlButton class={`labelled ${className}`} variant="ghost" onPress={onPress}>
        <JlIcon name={icon} size={DOCK_LABELLED_ICON_SIZE} />
        <span class="name" />
      </JlButton>
    );
  }

  private choose(change: Partial<InkSettings>): void {
    inkTargets.choose(change);
  }

  private toggleFreeze(): void {
    inkTargets.run(this._ink.get().target?.frame === 'frozen' ? 'unfreeze' : 'freeze');
  }

  /**
   * Shares the screen if it is not, then shows it beside the app in use. A pane with ink it would replace asks first;
   * otherwise the browser is asked within the tap, as it requires: call it from one.
   */
  async share(): Promise<void> {
    const change: LayoutChange = (state) => showApp(state, SCREEN_APP_ID);
    if (inkGuard.losesInk(change) && !(await inkGuard.askBefore(change))) {
      return;
    }
    this._refs.shareDialog.capture({ onShared: () => layout.showApp(SCREEN_APP_ID), service: screenShare });
  }

  /** Back to one pane keeps the focused one: the other's ink goes with it, so it asks first. */
  private async unsplit(): Promise<void> {
    const keep = layout.current().focusedPaneId;
    const change: LayoutChange = (state) => unsplit(state, keep);
    if (inkGuard.losesInk(change) && !(await inkGuard.askBefore(change))) {
      return;
    }
    layout.unsplit(keep);
  }

  /** The language for every text, now and at the next visit. */
  private chooseLocale(locale: AppLocale): void {
    settings.set('locale', locale);
    void i18n.setLocale(locale);
  }

  private drawLayout(state: LayoutState): void {
    const isSplit = state.mode === 'split';
    const { split, swap, unsplit: toSingle } = this._refs;
    split.hidden = isSplit;
    swap.hidden = !isSplit;
    toSingle.hidden = !isSplit;
  }

  private drawSharing(isSharing: boolean): void {
    this._refs.share.hidden = isSharing;
  }

  private drawInk({ settings: chosen, target }: InkDockView): void {
    const { colors, dock, inkControls, screenChip, widths } = this._refs;
    const isOnScreen = target !== undefined && target.frame !== 'none';
    dock.classList.toggle('on-screen', isOnScreen);
    screenChip.hidden = !isOnScreen;
    markPressed(this._tools, chosen.tool);
    markPressed(this._swatches, chosen.color);
    markPressed(this._widths, chosen.width);
    widths.style.setProperty('--ink', INK_COLORS[chosen.color]);
    // The eraser takes no colour and no width.
    colors.hidden = chosen.tool === 'eraser';
    widths.hidden = chosen.tool === 'eraser';
    // No ink at all, the launcher alone: nothing to draw with.
    inkControls.hidden = !target;
    this._refs.frame.hidden = !isOnScreen;
    if (!target) {
      return;
    }
    this._refs.undo.disabled.set(!target.canUndo);
    this._refs.redo.disabled.set(!target.canRedo);
    this._refs.clear.disabled.set(target.isEmpty);
    this.drawFrame(target.frame);
    this.drawZoom(target.zoom);
  }

  /** The zoom, as a percentage that goes back to 100 % when tapped, between the buttons that zoom out and in. */
  private drawZoom(zoom: number | undefined): void {
    const { zoomIn, zoomLevelText, zoomOut } = this._refs;
    this._refs.zoom.hidden = zoom === undefined;
    if (zoom === undefined) {
      return;
    }
    zoomOut.disabled.set(zoom <= INK_ZOOM.min);
    zoomIn.disabled.set(zoom >= INK_ZOOM.max);
    zoomLevelText.textContent = new Intl.NumberFormat(i18n.locale, {
      maximumFractionDigits: 0,
      style: 'percent',
    }).format(zoom);
  }

  /** Freeze and save, over a picture only: the shared screen's. */
  private drawFrame(mode: InkFrameMode): void {
    const { freeze, freezeIcon, save } = this._refs;
    freezeIcon.name.set(mode === 'frozen' ? INK_ICON.unfreeze : INK_ICON.freeze);
    freeze.variant.set(mode === 'frozen' ? 'primary' : 'ghost');
    freeze.disabled.set(mode === 'unavailable');
    save.disabled.set(mode === 'unavailable');
    this.nameFreeze();
  }

  /** "Freeze", or "Resume" once frozen: the one name that follows the ink. */
  private nameFreeze(): void {
    const frozen = this._ink.get().target?.frame === 'frozen';
    nameIconButton(this._refs.freeze, i18n.t(frozen ? 'ink.unfreeze' : 'ink.freeze'));
  }

  private writeTexts(): void {
    const { dock, colors, language, languageCode, tools, widths } = this._refs;
    dock.setAttribute('aria-label', i18n.t('dock.label'));
    tools.setAttribute('aria-label', i18n.t('ink.tools.label'));
    colors.setAttribute('aria-label', i18n.t('ink.colors.label'));
    widths.setAttribute('aria-label', i18n.t('ink.widths.label'));
    this._tools.forEach((button, tool) => {
      button.setAttribute('aria-label', i18n.t(`ink.tools.${tool}`));
    });
    this._swatches.forEach((button, color) => {
      button.setAttribute('aria-label', i18n.t(`ink.colors.${color}`));
    });
    this._widths.forEach((button, width) => {
      button.setAttribute('aria-label', i18n.t(`ink.widths.${width}`));
    });
    nameIconButton(this._refs.undo, i18n.t('ink.undo'));
    nameIconButton(this._refs.redo, i18n.t('ink.redo'));
    nameIconButton(this._refs.clear, i18n.t('ink.clear'));
    nameIconButton(this._refs.zoomOut, i18n.t('ink.zoomOut'));
    nameIconButton(this._refs.zoomIn, i18n.t('ink.zoomIn'));
    this._refs.zoomLevel.hint.set(i18n.t('ink.zoomReset'));
    this.drawZoom(this._ink.get().target?.zoom);
    nameIconButton(this._refs.swap, i18n.t('dock.swap'));
    this.nameFreeze();
    nameIconButton(this._refs.save, i18n.t('ink.save'));
    nameIconButton(this._refs.share, i18n.t('dock.share'));
    nameIconButton(this._refs.split, i18n.t('dock.split'));
    nameIconButton(this._refs.unsplit, i18n.t('dock.unsplit'));
    this._refs.screenChipName.textContent = i18n.t('dock.screen');
    languageCode.textContent = LOCALE_LABEL[i18n.locale];
    nameButton(this._refs.languageButton, i18n.t('dock.languageCurrent', { name: LOCALE_NAME[i18n.locale] }));
    language.label.set(i18n.t('dock.language'));
  }
}

/** Whether the dock's styles show a control: on a narrow board, some are left out. jsdom shows them all. */
const isShown = (control: HTMLElement): boolean =>
  typeof control.checkVisibility !== 'function' || control.checkVisibility();

const isDisabled = (control: HTMLElement): boolean =>
  (control instanceof HTMLButtonElement && control.disabled) || (control instanceof JlButton && control.disabled.get());

/** Says which of a group's toggles is the one chosen. */
const markPressed = <Value,>(buttons: ReadonlyMap<Value, HTMLButtonElement>, chosen: Value): void => {
  buttons.forEach((button, value) => {
    button.setAttribute('aria-pressed', String(value === chosen));
  });
};

WbDock.register();
