import { Jadis } from '@jadis/core';
import { JlButton, JlIcon, JlPopover } from '@syware/jlib';

import { findApp } from '../apps/registry';
import { SCREEN_APP_ID } from '../apps/screen/screen.constants';
import { WbShareDialog } from '../apps/screen/share-dialog';
import { BOARD_PAPER } from '../apps/whiteboard/whiteboard.constants';
import { i18n } from '../i18n/i18n';
import {
  INK_COLOR_ORDER,
  INK_COLORS,
  INK_ERASER_ORDER,
  INK_ICON,
  INK_KEPT_TOOLS,
  INK_WIDTH_ORDER,
  INK_ZOOM,
} from '../ink/ink.constants';
import { paintPaper } from '../ink/ink-render';
import { INSTRUMENT_NAMES } from '../ink/instruments.constants';
import { covers } from '../services/cover/cover.service';
import { inkGuard } from '../services/ink-guard/ink-guard.service';
import { inkTargets } from '../services/ink-target/ink-target.service';
import { openApp, showApp, unsplit } from '../services/layout/layout.rules';
import { layout } from '../services/layout/layout.service';
import { screenShare } from '../services/screen-share/screen-share.service';
import { BOARD_BACKGROUNDS, LAUNCHER_APP_ID } from '../shared.constants';
import { nameIconButton } from './button-name';
import styles from './dock.css?inline';
import { inkContextOf } from './dock-context';
import { nextFocusIndex } from './dock-focus';
import { PANE_COVER_ICON } from './pane-cover.constants';
import {
  DOCK_BACKGROUND_THUMBNAIL,
  DOCK_CHEVRON_SIZE,
  DOCK_CONTEXT_ICON_SIZE,
  DOCK_ICON_SIZE,
  DOCK_INSTRUMENT_ICON_SIZE,
  DOCK_LABELLED_ICON_SIZE,
  DOCK_SIDE_ICON,
  DOCK_WIDTH_LINE,
  SHELL_ICON,
} from './shell.constants';

import type { InstrumentName } from '../ink/instruments.constants';
import type { BoardBackground } from '../shared.constants';
import type { DockButtonOptions, DockContextText, DockPicker } from '../types/dock.types';
import type { InkColor, InkEraser, InkKeptTool, InkSettings, InkTool, InkWidth } from '../types/ink.types';
import type { LayoutChange } from '../types/ink-guard.types';
import type { InkDockView, InkPageState, InkTargetState } from '../types/ink-target.types';
import type { LayoutState } from '../types/layout.types';

/**
 * The one floating bar at the bottom of the board, with every action within a child's reach, in two zones. On grey,
 * the ink it drives, named at its start by its app, as the pane's header shows it, and by its side once split: tool,
 * colour, width, undo, redo, clear, the whiteboard's zoom, background and instruments, and freeze and save over a
 * picture. The tools are the pen, the highlighter, the eraser and "Sélection", whose colour recolours what it
 * selected. Then, on white, what acts on the focused pane and the board: the cover over a pane, sharing the screen,
 * the split, and the way home to the apps. The colour and the width are menus that show the one chosen. It shows only
 * what applies now: the colour greyed for the eraser, and the eraser's way in the width's place, the width greyed for
 * "Sélection", no ink zone without ink, swap and full screen once split, "share" while nothing is shared; the share's
 * own actions are in its window. Drawing on the shared screen, its layout buttons show their icon alone.
 *
 * The tool, colour, width, eraser's way, background, instruments and cover are native toggle buttons: jl-button says
 * nothing of being pressed, and these must (`aria-pressed`). The other buttons are jl-buttons whose icon is slotted, so that it takes the dock's size.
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

  /** The eraser's ways in its menu, each with its picture and its name. */
  private readonly _erasers = new Map<InkEraser, HTMLButtonElement>();

  /** The backgrounds in their menu, each with its picture. */
  private readonly _backgrounds = new Map<BoardBackground, HTMLButtonElement>();

  /** The instruments in their menu, each with its picture and its name. */
  private readonly _instruments = new Map<InstrumentName, HTMLButtonElement>();

  private readonly _refs = this.useRefs((ref) => ({
    backgroundChoices: ref<HTMLFieldSetElement>('.background-choices'),
    backgroundName: ref<HTMLSpanElement>('.background-trigger .name'),
    backgroundPicker: ref<JlPopover>('.background-picker'),
    backgroundTrigger: ref<HTMLButtonElement>('.background-trigger'),
    clear: ref<JlButton>('.clear'),
    colorPicker: ref<JlPopover>('.color-picker'),
    colorTrigger: ref<HTMLButtonElement>('.color-trigger'),
    contextChip: ref<HTMLSpanElement>('.context-chip'),
    contextIcon: ref<JlIcon>('.context-chip .app-icon'),
    contextName: ref<HTMLSpanElement>('.context-chip .name'),
    contextSide: ref<HTMLSpanElement>('.context-chip .side'),
    contextSideIcon: ref<JlIcon>('.context-chip .side-icon'),
    cover: ref<HTMLButtonElement>('.cover'),
    coverGroup: ref<HTMLDivElement>('.cover-group'),
    coverName: ref<HTMLSpanElement>('.cover .name'),
    dock: ref<HTMLDivElement>('.dock'),
    eraserChoices: ref<HTMLFieldSetElement>('.eraser-choices'),
    eraserMark: ref<HTMLSpanElement>('.eraser-trigger .eraser-mark'),
    eraserPicker: ref<JlPopover>('.eraser-picker'),
    eraserTrigger: ref<HTMLButtonElement>('.eraser-trigger'),
    frame: ref<HTMLDivElement>('.frame'),
    freeze: ref<JlButton>('.freeze'),
    freezeIcon: ref<JlIcon>('.freeze jl-icon'),
    geometry: ref<HTMLButtonElement>('.geometry'),
    geometryName: ref<HTMLSpanElement>('.geometry .name'),
    geometryPicker: ref<JlPopover>('.geometry-picker'),
    home: ref<JlButton>('.home'),
    inkControls: ref<HTMLDivElement>('.ink-controls'),
    inkZone: ref<HTMLDivElement>('.ink-zone'),
    instrumentChoices: ref<HTMLFieldSetElement>('.instrument-choices'),
    page: ref<HTMLDivElement>('.page'),
    palette: ref<HTMLFieldSetElement>('.palette'),
    redo: ref<JlButton>('.redo'),
    save: ref<JlButton>('.save'),
    share: ref<JlButton>('.share'),
    shareDialog: ref(WbShareDialog),
    split: ref<JlButton>('.split'),
    swap: ref<JlButton>('.swap'),
    tools: ref<HTMLFieldSetElement>('.tools'),
    undo: ref<JlButton>('.undo'),
    unsplit: ref<JlButton>('.unsplit'),
    widthChoices: ref<HTMLFieldSetElement>('.width-choices'),
    widthPicker: ref<JlPopover>('.width-picker'),
    widthTrigger: ref<HTMLButtonElement>('.width-trigger'),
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
    const tools = INK_KEPT_TOOLS.map((tool) => this.createTool(tool));
    const swatches = INK_COLOR_ORDER.map((color) => this.createSwatch(color));
    const widths = INK_WIDTH_ORDER.map((width) => this.createWidth(width));
    const erasers = INK_ERASER_ORDER.map((eraser) => this.createEraser(eraser));
    const backgrounds = BOARD_BACKGROUNDS.map((background) => this.createBackground(background));
    const instruments = INSTRUMENT_NAMES.map((name) => this.createInstrument(name));
    return (
      // The dialog beside the dock, not in it: its buttons are not the dock's.
      <div class="frame-of-dock">
        <div class="dock" role="toolbar">
          {/* The ink's zone: what draws, and where, named at its start. */}
          <div class="zone ink-zone">
            <span class="context-chip">
              <JlIcon class="side-icon" name={DOCK_SIDE_ICON.start} size={DOCK_LABELLED_ICON_SIZE} />
              <JlIcon class="app-icon" name="" size={DOCK_CONTEXT_ICON_SIZE} />
              <span class="name" />
              <span class="side sr-only" />
            </span>
            <div class="group ink-controls">
              <fieldset class="rail tools">{tools}</fieldset>
              <div class="group colors">
                <JlPopover class="picker color-picker" placement="top-start">
                  <button slot="trigger" class="toggle picker-trigger color-trigger" type="button">
                    <span class="chip" />
                    <JlIcon name={INK_ICON.openPicker} size={DOCK_CHEVRON_SIZE} />
                  </button>
                  <fieldset class="palette">{swatches}</fieldset>
                </JlPopover>
              </div>
              <div class="group widths">
                <JlPopover class="picker width-picker" placement="top-start">
                  <button slot="trigger" class="toggle picker-trigger width-trigger" type="button">
                    <span class="line-box">
                      <span class="line" />
                    </span>
                    <JlIcon name={INK_ICON.openPicker} size={DOCK_CHEVRON_SIZE} />
                  </button>
                  <fieldset class="width-choices">{widths}</fieldset>
                </JlPopover>
                {/* The eraser's menu, in the width's place while the eraser is chosen: it takes no width. */}
                <JlPopover class="picker eraser-picker" placement="top-start">
                  <button slot="trigger" class="toggle picker-trigger eraser-trigger" type="button">
                    <span class="line-box">
                      <span class="eraser-mark" />
                    </span>
                    <JlIcon name={INK_ICON.openPicker} size={DOCK_CHEVRON_SIZE} />
                  </button>
                  <fieldset class="eraser-choices">{erasers}</fieldset>
                </JlPopover>
              </div>
              <span class="separator" aria-hidden="true" />
              {this.createIconButton({ className: 'undo', icon: INK_ICON.undo, onPress: () => inkTargets.run('undo') })}
              {this.createIconButton({ className: 'redo', icon: INK_ICON.redo, onPress: () => inkTargets.run('redo') })}
              {this.createIconButton({
                className: 'clear',
                icon: INK_ICON.clear,
                onPress: () => inkTargets.run('clear'),
              })}
              {/* The whiteboard's only: the ink over the shared screen stays on its picture. */}
              <div class="group zoom">
                <span class="separator" aria-hidden="true" />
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
              </div>
              {/* The whiteboard's only: its page's background, and the instruments laid on it. */}
              <div class="group page">
                <span class="separator" aria-hidden="true" />
                <JlPopover class="picker background-picker" placement="top" onOpen={() => this.paintBackgrounds()}>
                  <button slot="trigger" class="toggle labelled-toggle background-trigger" type="button">
                    <JlIcon name={INK_ICON.background} size={DOCK_LABELLED_ICON_SIZE} />
                    <span class="name" />
                  </button>
                  <fieldset class="background-choices">{backgrounds}</fieldset>
                </JlPopover>
                <JlPopover class="picker geometry-picker" placement="top">
                  <button slot="trigger" class="toggle labelled-toggle geometry" type="button">
                    <JlIcon name={INK_ICON.geometry} size={DOCK_LABELLED_ICON_SIZE} />
                    <span class="name" />
                  </button>
                  <fieldset class="instrument-choices">{instruments}</fieldset>
                </JlPopover>
              </div>
            </div>
            {/* Over a picture, the shared screen's; "save" also for a worksheet's page. */}
            <div class="group frame">
              <span class="separator" aria-hidden="true" />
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
            </div>
          </div>
          {/* Any app's pane but the launcher's: a cover over its content. */}
          <div class="group cover-group">
            <button class="toggle labelled-toggle cover" type="button" onclick={() => this.toggleCover()}>
              <JlIcon name={PANE_COVER_ICON.cover} size={DOCK_LABELLED_ICON_SIZE} />
              <span class="name" />
            </button>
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
          {this.createIconButton({ className: 'home', icon: SHELL_ICON.home, onPress: () => void this.goHome() })}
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
    this.onBus(covers.bus, 'change', () => this.drawCover(this._layout.get()));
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
    // A key pressed elsewhere, such as in the colour's menu, is not the dock's.
    const index = event.target instanceof HTMLElement ? controls.indexOf(event.target) : -1;
    const next = index < 0 ? undefined : nextFocusIndex({ count: controls.length, index, key: event.key });
    if (next === undefined) {
      return;
    }
    event.preventDefault();
    controls[next]?.focus();
  }

  /**
   * The dock's buttons that take the focus, in order: not those hidden or left out, nor those that can do nothing,
   * nor those in the colour's, the width's, the eraser's and the instruments' menus, which take the focus when they
   * open.
   */
  private focusableControls(): HTMLElement[] {
    return [...this._refs.dock.querySelectorAll<HTMLElement>('button, jl-button')].filter(
      (control) =>
        control.closest('[hidden], .palette, .width-choices, .eraser-choices, .instrument-choices') === null &&
        isShown(control) &&
        !isDisabled(control),
    );
  }

  // The tools, colours and widths are native toggles: jl-button has no pressed state to say which one is chosen,
  // and draws its icon at one size only. To go once jlib has both (to be raised on jlib's issues).
  private createTool(tool: InkKeptTool): HTMLButtonElement {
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
      <button class="swatch" type="button" onclick={() => this.chooseFrom({ change: { color }, picker: 'color' })}>
        <span class="chip" />
      </button>
    );
    button.style.setProperty('--swatch', INK_COLORS[color]);
    this._swatches.set(color, button);
    return button;
  }

  /** A width is a line as thick as it draws, in the colour chosen. */
  private createWidth(width: InkWidth): HTMLButtonElement {
    const button: HTMLButtonElement = (
      <button
        class="toggle width"
        type="button"
        onclick={() => this.chooseFrom({ change: { width }, picker: 'width' })}
      >
        <span class="line" />
      </button>
    );
    button.style.setProperty('--line', `${DOCK_WIDTH_LINE[width]}px`);
    this._widths.set(width, button);
    return button;
  }

  /** An eraser's way is its picture, a line broken in its middle or dashed, as big as a finger, and its name under it. */
  private createEraser(eraser: InkEraser): HTMLButtonElement {
    const button: HTMLButtonElement = (
      <button
        class="toggle eraser"
        type="button"
        onclick={() => this.chooseFrom({ change: { eraser }, picker: 'eraser' })}
      >
        <span class={`eraser-mark ${eraser}`} />
        <span class="name" />
      </button>
    );
    this._erasers.set(eraser, button);
    return button;
  }

  /** A background is its picture, as big as a finger, and its name under it. */
  private createBackground(background: BoardBackground): HTMLButtonElement {
    const button: HTMLButtonElement = (
      <button class="background" type="button" onclick={() => this.chooseBackground(background)}>
        <canvas class="thumbnail" />
        <span class="name" />
      </button>
    );
    this._backgrounds.set(background, button);
    return button;
  }

  /** An instrument is its picture and its name under it, as big as a finger. */
  private createInstrument(name: InstrumentName): HTMLButtonElement {
    const button: HTMLButtonElement = (
      <button class="toggle instrument" type="button" onclick={() => this.toggleInstrument(name)}>
        <JlIcon name={INK_ICON[name]} size={DOCK_INSTRUMENT_ICON_SIZE} />
        <span class="name" />
      </button>
    );
    this._instruments.set(name, button);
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

  /** A colour, a width or an eraser's way chosen in its menu: the menu closes, its button shows the choice. */
  private chooseFrom({ change, picker }: { readonly change: Partial<InkSettings>; readonly picker: DockPicker }): void {
    this.choose(change);
    this.pickers()[picker].hide();
  }

  private pickers(): Readonly<Record<DockPicker, JlPopover>> {
    const { colorPicker, eraserPicker, widthPicker } = this._refs;
    return { color: colorPicker, eraser: eraserPicker, width: widthPicker };
  }

  /** One tap chooses a background, and closes its menu. */
  private chooseBackground(background: BoardBackground): void {
    inkTargets.chooseBackground(background);
    this._refs.backgroundPicker.hide();
  }

  /** One tap lays an instrument on the board, or takes it off, and closes the menu. */
  private toggleInstrument(name: InstrumentName): void {
    inkTargets.run(name);
    this._refs.geometryPicker.hide();
  }

  /**
   * Each background's picture, as the board shows it from its top left corner, made smaller: drawn as the menu opens,
   * at the pixel density of the screen the window is on then.
   */
  private paintBackgrounds(): void {
    const pixelRatio = window.devicePixelRatio || 1;
    const { height, scale, width } = DOCK_BACKGROUND_THUMBNAIL;
    this._backgrounds.forEach((button, background) => {
      const canvas = button.querySelector('canvas');
      const context = canvas?.getContext('2d');
      if (!(canvas && context)) {
        return;
      }
      canvas.width = Math.round(width * pixelRatio);
      canvas.height = Math.round(height * pixelRatio);
      paintPaper(context, {
        paper: BOARD_PAPER[background],
        pixelRatio,
        size: { height, width },
        viewport: { left: 0, scale, top: 0 },
      });
    });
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

  /** Home: the apps, in the focused pane. The app's ink goes with it, so a pane with ink asks first. */
  private async goHome(): Promise<void> {
    const request = { appId: LAUNCHER_APP_ID, paneId: layout.current().focusedPaneId };
    const change: LayoutChange = (state) => openApp(state, request);
    if (inkGuard.losesInk(change) && !(await inkGuard.askBefore(change))) {
      return;
    }
    layout.openApp(request.appId, request.paneId);
  }

  /** "Rideau" lays the cover over the focused pane, or takes it off. */
  private toggleCover(): void {
    const paneId = layout.current().focusedPaneId;
    if (covers.isCovered(paneId)) {
      covers.uncover(paneId);
      return;
    }
    covers.cover(paneId);
  }

  /** "Rideau", for any app's pane but the launcher's, pressed while its cover is laid. */
  private drawCover(state: LayoutState): void {
    const focused = state.panes.find((pane) => pane.id === state.focusedPaneId);
    const { cover, coverGroup } = this._refs;
    coverGroup.hidden = !focused || focused.appId === LAUNCHER_APP_ID;
    cover.setAttribute('aria-pressed', String(covers.isCovered(state.focusedPaneId)));
  }

  private drawLayout(state: LayoutState): void {
    this.drawCover(state);
    this.drawContext();
    const isSplit = state.mode === 'split';
    const { dock, home, split, swap, unsplit: toSingle } = this._refs;
    // Split, the dock needs more room: its styles bring its separators and its names closer where it has less.
    dock.classList.toggle('two-panes', isSplit);
    split.hidden = isSplit;
    swap.hidden = !isSplit;
    toSingle.hidden = !isSplit;
    const focused = state.panes.find((pane) => pane.id === state.focusedPaneId);
    home.disabled.set(focused?.appId === LAUNCHER_APP_ID);
  }

  private drawSharing(isSharing: boolean): void {
    this._refs.share.hidden = isSharing;
  }

  private drawInk({ settings: chosen, target }: InkDockView): void {
    const { colorTrigger, dock, eraserPicker, inkControls, inkZone, widthPicker, widthTrigger } = this._refs;
    const isOnScreen = target !== undefined && target.frame !== 'none';
    dock.classList.toggle('on-screen', isOnScreen);
    // A whiteboard's page: its background and instruments take the room the shared screen's freeze takes.
    dock.classList.toggle('on-page', Boolean(target?.page));
    this.drawContext();
    markPressed(this._tools, chosen.tool);
    this._refs.tools.style.setProperty(
      '--tool-index',
      String(['pen', 'highlighter', 'eraser', 'select'].indexOf(chosen.tool)),
    );
    markPressed(this._swatches, chosen.color);
    markPressed(this._widths, chosen.width);
    markPressed(this._erasers, chosen.eraser);
    dock.style.setProperty('--ink', INK_COLORS[chosen.color]);
    this.drawPickers(chosen);
    // The eraser takes no colour: its menu stays in its place, greyed, so that the buttons after it do not move under
    // the finger that goes back to the pen. It takes no width either: its own menu takes the width's place.
    // "Sélection" takes a colour, which recolours what is selected, but no width: the width's menu is greyed in place.
    const isEraser = chosen.tool === 'eraser';
    colorTrigger.disabled = isEraser;
    widthPicker.hidden = isEraser;
    widthTrigger.disabled = chosen.tool === 'select';
    eraserPicker.hidden = !isEraser;
    // No ink at all, the launcher alone: nothing to draw with.
    inkZone.hidden = !target;
    inkControls.hidden = !target;
    // Saving: over a picture, the shared screen's, or for ink that saves with no frame, a worksheet's or a board's.
    this._refs.frame.hidden = !(isOnScreen || target?.save);
    this._refs.freeze.hidden = !isOnScreen;
    if (!target) {
      return;
    }
    this.drawPage(target.page);
    this._refs.undo.disabled.set(!target.canUndo);
    this._refs.redo.disabled.set(!target.canRedo);
    this._refs.clear.disabled.set(target.isEmpty);
    this.drawFrame(target);
    this.drawZoom(target.zoom);
  }

  /**
   * The ink's zone named at its start by the app it draws in, with its icon as the pane's header shows it; split, by
   * the side of its pane too, which may not be the focused one.
   */
  private drawContext(): void {
    const context = inkContextOf({ layout: this._layout.get(), paneId: this._ink.get().paneId });
    const app = context && findApp(context.appId);
    const { contextChip, contextIcon, contextSideIcon } = this._refs;
    contextChip.hidden = !app?.ok;
    if (!(context && app?.ok)) {
      return;
    }
    contextIcon.name.set(app.value.icon);
    contextSideIcon.hidden = !context.side;
    contextSideIcon.name.set(DOCK_SIDE_ICON[context.side ?? 'start']);
    this.writeContext({ app: app.value, side: context.side });
  }

  private writeContext({ app, side }: DockContextText): void {
    const { contextChip, contextName, contextSide } = this._refs;
    const name = i18n.t(app.titleKey);
    contextName.textContent = name;
    contextSide.textContent = side ? i18n.t(`dock.side.${side}`) : '';
    contextChip.title = side ? i18n.t('dock.inkIn', { name, side: i18n.t(`dock.side.${side}`) }) : name;
  }

  /** The colour's, the width's and the eraser's menus show the one chosen. */
  private drawPickers(chosen: InkSettings): void {
    const { colorTrigger, eraserMark, eraserTrigger, widthTrigger } = this._refs;
    colorTrigger.style.setProperty('--swatch', INK_COLORS[chosen.color]);
    colorTrigger.setAttribute(
      'aria-label',
      i18n.t('ink.colors.current', { name: i18n.t(`ink.colors.${chosen.color}`) }),
    );
    widthTrigger.style.setProperty('--line', `${DOCK_WIDTH_LINE[chosen.width]}px`);
    widthTrigger.setAttribute(
      'aria-label',
      i18n.t('ink.widths.current', { name: i18n.t(`ink.widths.${chosen.width}`) }),
    );
    INK_ERASER_ORDER.forEach((eraser) => {
      eraserMark.classList.toggle(eraser, eraser === chosen.eraser);
    });
    const eraserName = i18n.t('ink.erasers.current', { name: i18n.t(`ink.erasers.${chosen.eraser}`) });
    eraserTrigger.setAttribute('aria-label', eraserName);
    eraserTrigger.title = eraserName;
  }

  /**
   * The page's two menus, for ink that says it has a page, the whiteboard's: the background chosen is ringed, each
   * instrument that lies on the board is pressed, and "Géométrie" with them.
   */
  private drawPage(page: InkPageState | undefined): void {
    this._refs.page.hidden = !page;
    if (!page) {
      return;
    }
    markPressed(this._backgrounds, page.background);
    this._refs.geometry.setAttribute('aria-pressed', String(page.instruments.length > 0));
    this._instruments.forEach((button, name) => {
      button.setAttribute('aria-pressed', String(page.instruments.includes(name)));
    });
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

  /**
   * Freeze and save, over a picture: the shared screen's. A worksheet's page and a whiteboard have save alone, their
   * mode `none`; a board with no stroke has nothing to save yet.
   */
  private drawFrame({ frame: mode, save: saveState }: InkTargetState): void {
    const { freeze, freezeIcon, save } = this._refs;
    freezeIcon.name.set(mode === 'frozen' ? INK_ICON.unfreeze : INK_ICON.freeze);
    freeze.variant.set(mode === 'frozen' ? 'primary' : 'ghost');
    freeze.disabled.set(mode === 'unavailable');
    save.disabled.set(mode === 'unavailable' || saveState === 'empty');
    this.nameFreeze();
  }

  /** "Freeze", or "Resume" once frozen: the one name that follows the ink. */
  private nameFreeze(): void {
    const frozen = this._ink.get().target?.frame === 'frozen';
    nameIconButton(this._refs.freeze, i18n.t(frozen ? 'ink.unfreeze' : 'ink.freeze'));
  }

  /** The eraser's menu, headed by the eraser's own name, each way named under its picture. */
  private writeEraserTexts(): void {
    const name = i18n.t('ink.tools.eraser');
    this._refs.eraserPicker.heading.set(name);
    this._refs.eraserChoices.setAttribute('aria-label', name);
    nameChoices(this._erasers, (eraser) => i18n.t(`ink.erasers.${eraser}`));
  }

  private writeBackgroundTexts(): void {
    const { backgroundChoices, backgroundName, backgroundPicker, backgroundTrigger } = this._refs;
    const name = i18n.t('dock.background');
    backgroundName.textContent = name;
    backgroundTrigger.title = name;
    backgroundPicker.heading.set(i18n.t('dock.backgrounds.label'));
    const cover = i18n.t('dock.cover');
    this._refs.coverName.textContent = cover;
    this._refs.cover.title = cover;
    backgroundChoices.setAttribute('aria-label', i18n.t('dock.backgrounds.label'));
    nameChoices(this._backgrounds, (background) => i18n.t(`dock.backgrounds.${background}`));
  }

  /** The instruments' menu, headed as its button is named, each instrument named under its picture. */
  private writeGeometryTexts(): void {
    const { geometry, geometryName, geometryPicker, instrumentChoices } = this._refs;
    const heading = i18n.t('dock.geometry');
    geometryName.textContent = heading;
    geometry.title = heading;
    geometryPicker.heading.set(heading);
    instrumentChoices.setAttribute('aria-label', heading);
    nameChoices(this._instruments, (name) => i18n.t(`dock.instruments.${name}`));
  }

  private writeTexts(): void {
    const { colorPicker, dock, palette, tools, widthChoices, widthPicker } = this._refs;
    dock.setAttribute('aria-label', i18n.t('dock.label'));
    tools.setAttribute('aria-label', i18n.t('ink.tools.label'));
    colorPicker.heading.set(i18n.t('ink.colors.label'));
    palette.setAttribute('aria-label', i18n.t('ink.colors.label'));
    widthPicker.heading.set(i18n.t('ink.widths.label'));
    widthChoices.setAttribute('aria-label', i18n.t('ink.widths.label'));
    this.writeEraserTexts();
    this.writeBackgroundTexts();
    this.writeGeometryTexts();
    this.drawPickers(this._ink.get().settings);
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
    nameIconButton(this._refs.home, i18n.t('dock.home'));
    this.drawContext();
  }
}

/** Whether the dock's styles show a control: on a narrow board, some are left out. jsdom shows them all. */
const isShown = (control: HTMLElement): boolean =>
  typeof control.checkVisibility !== 'function' || control.checkVisibility();

const isDisabled = (control: HTMLElement): boolean =>
  (control instanceof HTMLButtonElement && control.disabled) || (control instanceof JlButton && control.disabled.get());

/** Writes each choice of a menu's name under its picture. */
const nameChoices = <Value,>(
  buttons: ReadonlyMap<Value, HTMLButtonElement>,
  nameOf: (choice: Value) => string,
): void => {
  buttons.forEach((button, choice) => {
    button.querySelector('.name')?.replaceChildren(nameOf(choice));
  });
};

/** Says which of a group's toggles is the one chosen. */
const markPressed = <Value,>(buttons: ReadonlyMap<Value, HTMLButtonElement>, chosen: Value): void => {
  buttons.forEach((button, value) => {
    button.setAttribute('aria-pressed', String(value === chosen));
  });
};

WbDock.register();
