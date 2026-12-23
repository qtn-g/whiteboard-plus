import { Jadis } from '@jadis/core';
import { JlIcon } from '@syware/jlib';

import { findApp } from '../apps/registry';
import { SCREEN_APP_ID } from '../apps/screen/screen.constants';
import { WbShareDialog } from '../apps/screen/share-dialog';
import { BOARD_PAPER } from '../apps/whiteboard/whiteboard.constants';
import { i18n } from '../i18n/i18n';
import {
  INK_COLOR_ORDER,
  INK_COLORS,
  INK_ERASER_ORDER,
  INK_HIGHLIGHT_ORDER,
  INK_HIGHLIGHTS,
  INK_ICON,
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
import { noticeBus } from '../services/notifier/notifier.service';
import { screenShare } from '../services/screen-share/screen-share.service';
import { BOARD_BACKGROUNDS, LAUNCHER_APP_ID } from '../shared.constants';
import styles from './dock.css?inline';
import { dockActionStates } from './dock-actions';
import { DOCK_ACTION_ICON, DOCK_ACTION_NAME, DOCK_BOARD_ACTIONS, DOCK_SCREEN_ACTIONS } from './dock-actions.constants';
import { DOCK_HIGHLIGHT_TEXT, DOCK_PEN_TEXT } from './dock-colors.constants';
import { inkContextOf } from './dock-context';
import { nextFocusIndex } from './dock-focus';
import { colorStripLeft, overlayLeft } from './dock-place';
import { followToolPresses, isFromKeyboard } from './dock-press';
import { swallowOutsidePresses } from './outside-press';
import {
  DOCK_BACKGROUND_THUMBNAIL,
  DOCK_ESCAPE_KEY,
  DOCK_ICON_SIZE,
  DOCK_INKED_TOOLS,
  DOCK_INSTRUMENT_ICON_SIZE,
  DOCK_LABEL_ICON_SIZE,
  DOCK_OVERLAY_GAP,
  DOCK_OVERLAY_KEYS,
  DOCK_SIDE_ICON,
  DOCK_STRIP_TOOLS,
  DOCK_TAB_ARROW_SIZE,
  DOCK_TAB_DOT,
  DOCK_WIDTH_LINE,
  SHELL_ICON,
} from './shell.constants';

import type { InstrumentName } from '../ink/instruments.constants';
import type { BoardBackground } from '../shared.constants';
import type {
  DockAction,
  DockButtonOptions,
  DockChoice,
  DockOverlay,
  DockOverlayOptions,
  DockSpan,
  DockStripTool,
} from '../types/dock.types';
import type { PressPoint, ToolPresses } from '../types/dock-gesture.types';
import type { InkSettings, InkTool } from '../types/ink.types';
import type { LayoutChange } from '../types/ink-guard.types';
import type { InkDockView, InkPageState, InkTargetState } from '../types/ink-target.types';
import type { LayoutState } from '../types/layout.types';

/**
 * The bar floating at the bottom of the board: seven large buttons, each with its name. The tools, "Stylo" and
 * "Surligneur" filled with their own colour while active; undo, redo; and "Plus", which opens the rare actions above
 * the bar. With no ink to draw with, on the apps, the bar holds the actions on the panes instead.
 *
 * Over the active tool, a tab shows its other colours: a tap on it, or on the tool again, opens them in a strip, and a
 * tap on one takes it. Holding the button, or swiping up from it, then sliding to a choice, saves a tap: a finger on
 * the board is one mouse pointer. One thing at a time shows above the bar; a press beside it only closes it.
 */
export class WbDock extends Jadis {
  static readonly selector = 'wb-dock';

  private readonly _layout = this.useChange<LayoutState>(layout.current(), () => this.drawPanes());

  private readonly _isSharing = this.useChange<boolean>(Boolean(screenShare.current()), () => this.drawActions());

  private readonly _ink = this.useChange<InkDockView>(inkTargets.current(), (view) => this.drawInk(view));

  /** What shows above the bar now: a tool's strip, what "Plus" opens, or nothing. */
  private readonly _open = this.useChange<DockOverlay | undefined>(undefined, () => this.drawOpen());

  private readonly _tools = new Map<InkTool, HTMLButtonElement>();

  private readonly _tabs = new Map<DockStripTool, HTMLSpanElement>();

  private readonly _overlays = new Map<DockOverlay, HTMLFieldSetElement>();

  /** Each action's buttons: in what "Plus" opens, and, for those on the panes, in the bar itself with no ink. */
  private readonly _actions = new Map<DockAction, readonly HTMLButtonElement[]>();

  /** The strips' choices, and the dots of the tabs. */
  private readonly _choices: DockChoice[] = [];

  private readonly _dots: { readonly dot: HTMLSpanElement; readonly change: Partial<InkSettings> }[] = [];

  private readonly _backgrounds = new Map<BoardBackground, HTMLButtonElement>();

  private readonly _instruments = new Map<InstrumentName, HTMLButtonElement>();

  private readonly _actionRuns: Readonly<Record<Exclude<DockAction, 'background' | 'geometry'>, () => void>> = {
    clear: () => inkTargets.run('clear'),
    cover: () => this.toggleCover(),
    home: () => void this.goHome(),
    save: () => inkTargets.run('save'),
    select: () => inkTargets.choose({ tool: 'select' }),
    share: () => void this.share(),
    split: () => layout.split(),
    swap: () => layout.swap(),
    unsplit: () => void this.unsplit(),
  };

  /** The presses on each tool with a strip: they tell the click that ends a hold from a tap. */
  private readonly _presses = new Map<DockStripTool, ToolPresses>();

  private readonly _refs = this.useRefs((ref) => ({
    bar: ref<HTMLDivElement>('.dock'),
    eraserText: ref<HTMLSpanElement>('#eraser-text'),
    freeze: ref<HTMLButtonElement>('.freeze'),
    freezeIcon: ref<JlIcon>('.freeze jl-icon'),
    highlighterText: ref<HTMLSpanElement>('#highlighter-text'),
    inkButtons: ref<HTMLDivElement>('.ink-buttons'),
    label: ref<HTMLSpanElement>('.context-label'),
    labelIcon: ref<JlIcon>('.context-label .app-icon'),
    labelName: ref<HTMLSpanElement>('.context-label .name'),
    labelSide: ref<HTMLSpanElement>('.context-label .side'),
    labelSideIcon: ref<JlIcon>('.context-label .side-icon'),
    more: ref<HTMLButtonElement>('.more'),
    moreIcon: ref<JlIcon>('.more jl-icon'),
    penText: ref<HTMLSpanElement>('#pen-text'),
    redo: ref<HTMLButtonElement>('.redo'),
    screenButtons: ref<HTMLDivElement>('.screen-buttons'),
    shareDialog: ref(WbShareDialog),
    tools: ref<HTMLFieldSetElement>('.tools'),
    undo: ref<HTMLButtonElement>('.undo'),
    zoom: ref<HTMLFieldSetElement>('.zoom'),
    zoomIn: ref<HTMLButtonElement>('.zoom-in'),
    zoomLevel: ref<HTMLButtonElement>('.zoom-level'),
    zoomOut: ref<HTMLButtonElement>('.zoom-out'),
  }));

  constructor() {
    super();
    this.useTranslation(i18n, () => this.writeTexts());
  }

  templateHtml(): Node {
    return (
      <div class="dock-frame">
        <div class="bar-box">
          {/* Split, which pane the tools draw in: it may not be the one last tapped. */}
          <span class="context-label" hidden={true}>
            <JlIcon class="side-icon" name={DOCK_SIDE_ICON.start} size={DOCK_LABEL_ICON_SIZE} />
            <JlIcon class="app-icon" name="" size={DOCK_LABEL_ICON_SIZE} />
            <span class="name" />
            <span class="side sr-only" />
          </span>
          <div class="dock" role="toolbar">
            <div class="row ink-buttons">
              <fieldset class="row tools">
                {this.createStripTool('pen')}
                {this.createStripTool('highlighter')}
                {this.createStripTool('eraser')}
                {this.createTool('move')}
                {/* Over a picture, which stays where it is: in the place of "Déplacer". */}
                {this.createButton({ className: 'freeze', icon: INK_ICON.freeze, onPress: () => this.toggleFreeze() })}
              </fieldset>
              <span class="separator" aria-hidden="true" />
              {this.createButton({ className: 'undo', icon: INK_ICON.undo, onPress: () => this.runAndClose('undo') })}
              {this.createButton({ className: 'redo', icon: INK_ICON.redo, onPress: () => this.runAndClose('redo') })}
              {this.createButton({
                className: 'more',
                icon: SHELL_ICON.more,
                onPress: (event) => this.toggleMore(event),
              })}
            </div>
            <div class="row screen-buttons">{DOCK_SCREEN_ACTIONS.map((action) => this.createAction(action))}</div>
          </div>
        </div>
        {this.createStrip('pen', [this.createPenColors(), this.createWidths('pen')])}
        {this.createStrip('highlighter', [this.createHighlights(), this.createWidths('highlighter')])}
        {this.createStrip('eraser', [this.createErasers()])}
        {this.createOverlay({
          className: 'panel',
          content: [this.createGroup('board', DOCK_BOARD_ACTIONS), this.createGroup('screen', DOCK_SCREEN_ACTIONS)],
          overlay: 'more',
        })}
        {this.createOverlay({
          className: 'panel background-choices',
          content: BOARD_BACKGROUNDS.map((background) => this.createBackground(background)),
          overlay: 'background',
        })}
        {this.createOverlay({
          className: 'panel instrument-choices',
          content: INSTRUMENT_NAMES.map((name) => this.createInstrument(name)),
          overlay: 'geometry',
        })}
        {/* While "Déplacer" is active: a tap on the page leaves it open. */}
        <fieldset class="zoom" hidden={true}>
          {this.createIconButton({
            className: 'zoom-out',
            icon: INK_ICON.zoomOut,
            onPress: () => inkTargets.run('zoomOut'),
          })}
          <button class="zoom-level" type="button" onclick={() => inkTargets.run('zoomReset')} />
          {this.createIconButton({
            className: 'zoom-in',
            icon: INK_ICON.zoomIn,
            onPress: () => inkTargets.run('zoomIn'),
          })}
        </fieldset>
        {/* What a screen reader says after a tool's name: the colour and the width it draws in. */}
        <span id="pen-text" hidden={true} />
        <span id="highlighter-text" hidden={true} />
        <span id="eraser-text" hidden={true} />
        {/* Beside the bar, not in it: its buttons are not the bar's. */}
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
    this.onBus(covers.bus, 'change', () => this.drawActions());
    this._isSharing.set(Boolean(screenShare.current()));
    this.onBus(noticeBus, 'shown', () => this.raiseShown());
    this.onBus(screenShare.bus, 'started', () => this._isSharing.set(true));
    this.onBus(screenShare.bus, 'ended', () => this._isSharing.set(false));
    this._ink.set(inkTargets.current());
    this.onBus(inkTargets.bus, 'change', (view) => this._ink.set(view));
    this.on(this._refs.bar, 'keydown', (event) => this.moveFocus(event, this._refs.bar));
    // On the bar's paper, between its buttons, and on a greyed one: nothing to do but close what is open.
    this.on(this._refs.bar, 'click', (event) => {
      const endsPress = [...this._presses.values()].some((presses) => presses.endsPress(event));
      if (endsPress || event.composedPath().some((element) => element instanceof HTMLButtonElement)) {
        return;
      }
      this.close();
    });
    DOCK_STRIP_TOOLS.forEach((tool) => {
      this.followPresses(tool);
    });
    swallowOutsidePresses({
      isInside: (path) => this.shown().some((element) => path.includes(element)),
      isOpen: () => this._open.get() !== undefined,
      onOutside: () => this.close(),
      signal: this.killSignal,
    });
    window.addEventListener('keydown', (event) => this.closeWithEscape(event), {
      capture: true,
      signal: this.killSignal,
    });
    this.watchRoom();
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

  // The bar's buttons are native: jl-button has no pressed nor expanded state, and sets its own shape. To go once jlib
  // has a large toolbar button (to be raised on jlib's issues).
  private createButton({ className, icon, onPress }: DockButtonOptions): HTMLButtonElement {
    const button: HTMLButtonElement = (
      <button class={`bar-button ${className}`} type="button">
        <JlIcon name={icon} size={DOCK_ICON_SIZE} />
        <span class="name" />
      </button>
    );
    button.addEventListener('click', onPress);
    return button;
  }

  private createTool(tool: InkTool): HTMLButtonElement {
    const button = this.createButton({
      className: `tool ${tool}`,
      icon: INK_ICON[tool],
      onPress: () => this.chooseTool(tool),
    });
    this.keepTool(tool, button);
    return button;
  }

  /** A tool shows no context menu: a finger that rests on one asks for none. */
  private keepTool(tool: InkTool, button: HTMLButtonElement): void {
    button.addEventListener('contextmenu', (event) => event.preventDefault());
    this._tools.set(tool, button);
  }

  /** A tool with choices: its tab rises from it, one target with it, and a hold or a swipe up opens its strip. */
  private createStripTool(tool: DockStripTool): HTMLButtonElement {
    const button = this.createButton({
      className: `tool ${tool}`,
      icon: INK_ICON[tool],
      onPress: (event) => this.tapStripTool(tool, event),
    });
    button.setAttribute('aria-describedby', `${tool}-text`);
    button.append(this.createTab(tool));
    this.keepTool(tool, button);
    return button;
  }

  private createTab(tool: DockStripTool): HTMLSpanElement {
    const marks: Readonly<Record<DockStripTool, () => readonly HTMLSpanElement[]>> = {
      eraser: () => [<span class="tab-line" />],
      highlighter: () =>
        INK_HIGHLIGHT_ORDER.map((highlight) => this.createDot({ highlight }, INK_HIGHLIGHTS[highlight])),
      pen: () => INK_COLOR_ORDER.map((color) => this.createDot({ color }, INK_COLORS[color])),
    };
    const tab: HTMLSpanElement = (
      <span class="tab" aria-hidden="true" hidden={true}>
        <JlIcon name={INK_ICON.openPicker} size={DOCK_TAB_ARROW_SIZE} />
        <span class="marks">{marks[tool]()}</span>
      </span>
    );
    this._tabs.set(tool, tab);
    return tab;
  }

  private createDot(change: Partial<InkSettings>, color: string): HTMLSpanElement {
    const dot: HTMLSpanElement = <span class="dot" />;
    dot.style.setProperty('--color', color);
    this._dots.push({ change, dot });
    return dot;
  }

  private createOverlay({ className, content, overlay }: DockOverlayOptions): HTMLFieldSetElement {
    const element: HTMLFieldSetElement = (
      <fieldset class={`overlay ${className}`} hidden={true}>
        {content}
      </fieldset>
    );
    element.addEventListener('keydown', (event) => this.moveFocus(event, element));
    this._overlays.set(overlay, element);
    return element;
  }

  private createStrip(tool: DockStripTool, content: readonly Node[]): HTMLFieldSetElement {
    const strip = this.createOverlay({ className: `strip ${tool}-strip`, content, overlay: tool });
    strip.addEventListener('contextmenu', (event) => event.preventDefault());
    return strip;
  }

  private createPenColors(): HTMLElement {
    return (
      <fieldset class="choices colors">
        {INK_COLOR_ORDER.map((color) =>
          this.createColor({ color }, { color: INK_COLORS[color], name: () => i18n.t(`ink.colors.${color}`) }),
        )}
      </fieldset>
    );
  }

  private createHighlights(): HTMLElement {
    return (
      <fieldset class="choices colors">
        {INK_HIGHLIGHT_ORDER.map((highlight) =>
          this.createColor(
            { highlight },
            { color: INK_HIGHLIGHTS[highlight], name: () => i18n.t(`ink.highlights.${highlight}`) },
          ),
        )}
      </fieldset>
    );
  }

  private createColor(
    change: Partial<InkSettings>,
    { color, name }: { readonly color: string; readonly name: () => string },
  ): HTMLButtonElement {
    const button = this.createChoice({ change, className: 'color', mark: <span class="swatch" />, name });
    button.style.setProperty('--color', color);
    return button;
  }

  /** The three widths, each a line as thick as it draws, in the colour of the tool. */
  private createWidths(tool: 'pen' | 'highlighter'): HTMLElement {
    return (
      <fieldset class={`choices widths ${tool}-widths`}>
        {INK_WIDTH_ORDER.map((width) => {
          const button = this.createChoice({
            change: { width },
            className: 'width',
            mark: (
              <span class="line-box">
                <span class="line" />
              </span>
            ),
            name: () => i18n.t(`ink.widths.${width}`),
          });
          button.style.setProperty('--line', `${DOCK_WIDTH_LINE[width]}px`);
          return button;
        })}
      </fieldset>
    );
  }

  /** The eraser's two ways, each its picture: a line broken in its middle, or dashed. */
  private createErasers(): HTMLElement {
    return (
      <div class="choices">
        {INK_ERASER_ORDER.map((eraser) =>
          this.createChoice({
            change: { eraser },
            className: 'eraser-way',
            mark: (
              <span class="line-box">
                <span class={`eraser-mark ${eraser}`} />
              </span>
            ),
            name: () => i18n.t(`ink.erasers.${eraser}`),
          }),
        )}
      </div>
    );
  }

  /** A choice of a strip: one tap takes it, and closes the strip. */
  private createChoice({
    change,
    className,
    mark,
    name,
  }: Omit<DockChoice, 'button'> & { readonly className: string; readonly mark: Node }): HTMLButtonElement {
    const button: HTMLButtonElement = (
      <button class={`choice ${className}`} type="button" onclick={() => this.choose(change)}>
        {mark}
        <span class="name" />
      </button>
    );
    this._choices.push({ button, change, name });
    return button;
  }

  private createGroup(group: 'board' | 'screen', actions: readonly DockAction[]): HTMLElement {
    return (
      <fieldset class={`group ${group}-group`}>
        <span class="heading" aria-hidden="true" />
        <div class="actions">{actions.map((action) => this.createAction(action))}</div>
      </fieldset>
    );
  }

  private createAction(action: DockAction): HTMLButtonElement {
    const button = this.createButton({
      className: `action ${action}`,
      icon: DOCK_ACTION_ICON[action],
      onPress: (event) => this.runAction(action, event),
    });
    this._actions.set(action, [...(this._actions.get(action) ?? []), button]);
    return button;
  }

  /** A background is its picture, as big as a finger, and its name under it. */
  private createBackground(background: BoardBackground): HTMLButtonElement {
    const button: HTMLButtonElement = (
      <button class="background-choice" type="button" onclick={() => this.chooseBackground(background)}>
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
      <button class="choice instrument" type="button" onclick={() => this.toggleInstrument(name)}>
        <JlIcon name={INK_ICON[name]} size={DOCK_INSTRUMENT_ICON_SIZE} />
        <span class="name" />
      </button>
    );
    this._instruments.set(name, button);
    return button;
  }

  private createIconButton({ className, icon, onPress }: DockButtonOptions): HTMLButtonElement {
    const button: HTMLButtonElement = (
      <button class={className} type="button">
        <JlIcon name={icon} size={DOCK_ICON_SIZE} />
      </button>
    );
    button.addEventListener('click', onPress);
    return button;
  }

  /** What opens an overlay, and takes the focus back once it closes. */
  private openerOf(overlay: DockOverlay): HTMLButtonElement {
    const openers: Readonly<Record<DockOverlay, HTMLButtonElement | undefined>> = {
      background: this._refs.more,
      eraser: this._tools.get('eraser'),
      geometry: this._refs.more,
      highlighter: this._tools.get('highlighter'),
      more: this._refs.more,
      pen: this._tools.get('pen'),
    };
    return openers[overlay] ?? this._refs.more;
  }

  /** What a press is not outside of: the bar, and what shows above it. */
  private shown(): readonly HTMLElement[] {
    const open = this._open.get();
    const overlay = open && this._overlays.get(open);
    return overlay ? [this._refs.bar, overlay] : [this._refs.bar];
  }

  /** Opens an overlay. From the keyboard, the focus goes to its current choice, or its first. */
  private open(overlay: DockOverlay, event: MouseEvent): void {
    this._open.set(overlay);
    if (!isFromKeyboard(event)) {
      return;
    }
    const controls = focusableIn(this._overlays.get(overlay));
    (controls.find((control) => control.getAttribute('aria-pressed') === 'true') ?? controls[0])?.focus();
  }

  /** Closes what is open. A focus that was in it goes back to its button, rather than being lost. */
  private close(): void {
    const open = this._open.get();
    if (!open) {
      return;
    }
    const hadFocus = this._overlays.get(open)?.contains(this.shadowRoot?.activeElement ?? null);
    this._open.set(undefined);
    if (!hadFocus) {
      return;
    }
    this.openerOf(open).focus();
  }

  private closeWithEscape(event: KeyboardEvent): void {
    const open = this._open.get();
    if (event.key !== DOCK_ESCAPE_KEY || !open) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    this._open.set(undefined);
    this.openerOf(open).focus();
  }

  /** "Déplacer" has nothing to open. */
  private chooseTool(tool: InkTool): void {
    this.close();
    inkTargets.choose({ tool });
  }

  /** A tap on a tool takes it; on the one taken already, opens its strip, or closes it. */
  private tapStripTool(tool: DockStripTool, event: MouseEvent): void {
    if (this._presses.get(tool)?.endsPress(event)) {
      return;
    }
    if (this._ink.get().settings.tool !== tool) {
      this.chooseTool(tool);
      return;
    }
    this.toggle(tool, event);
  }

  private toggle(overlay: DockOverlay, event: MouseEvent): void {
    if (this._open.get() === overlay) {
      this.close();
      return;
    }
    this.open(overlay, event);
  }

  /** "Plus" opens the actions, or closes them, the choices of "Fond" and "Géométrie" in their place too. */
  private toggleMore(event: MouseEvent): void {
    const open = this._open.get();
    if (open && this.openerOf(open) === this._refs.more) {
      this.close();
      return;
    }
    this.open('more', event);
  }

  private choose(change: Partial<InkSettings>): void {
    this.close();
    inkTargets.choose(change);
  }

  private runAndClose(command: 'undo' | 'redo'): void {
    this.close();
    inkTargets.run(command);
  }

  /** An action closes what "Plus" opened, but for the two that show their choices in its place. */
  private runAction(action: DockAction, event: MouseEvent): void {
    if (action === 'background' || action === 'geometry') {
      this.open(action, event);
      return;
    }
    this.close();
    this._actionRuns[action]();
  }

  private chooseBackground(background: BoardBackground): void {
    this.close();
    inkTargets.chooseBackground(background);
  }

  /** One tap lays an instrument on the board, or takes it off. */
  private toggleInstrument(name: InstrumentName): void {
    this.close();
    inkTargets.run(name);
  }

  private toggleFreeze(): void {
    this.close();
    inkTargets.run(this._ink.get().target?.frame === 'frozen' ? 'unfreeze' : 'freeze');
  }

  private followPresses(tool: DockStripTool): void {
    const button = this._tools.get(tool);
    if (!button) {
      return;
    }
    const presses = followToolPresses<DockChoice>({
      button,
      choiceAt: (at) => this.choiceAt(tool, at),
      onMark: (choice) => this.markChoice(choice),
      onOpen: () => this.openFromPress(tool),
      onTake: ({ change }) => this.choose(change),
      signal: this.killSignal,
    });
    this._presses.set(tool, presses);
  }

  /** A hold or a swipe up opens the tool's strip under the pointer, and takes the tool. */
  private openFromPress(tool: DockStripTool): void {
    this.takeTool(tool);
    this._open.set(tool);
  }

  private takeTool(tool: DockStripTool): void {
    if (this._ink.get().settings.tool === tool) {
      return;
    }
    inkTargets.choose({ tool });
  }

  private choiceAt(tool: DockStripTool, { x, y }: PressPoint): DockChoice | undefined {
    const under = this.shadowRoot?.elementFromPoint(x, y)?.closest('.choice');
    return this._choices.find(({ button }) => button === under && this._overlays.get(tool)?.contains(button));
  }

  /** The choice a release would take grows under the finger. */
  private markChoice(marked: DockChoice | undefined): void {
    this._choices.forEach((choice) => {
      choice.button.classList.toggle('aimed', choice === marked);
    });
  }

  /**
   * The arrows, Home and End move the focus along the bar, or along what it opens, as along any toolbar. Tab still
   * stops on each button.
   */
  private moveFocus(event: KeyboardEvent, within: HTMLElement): void {
    const controls = focusableIn(within);
    const index = event.target instanceof HTMLButtonElement ? controls.indexOf(event.target) : -1;
    const key = within === this._refs.bar ? event.key : (DOCK_OVERLAY_KEYS[event.key] ?? event.key);
    const next = index < 0 ? undefined : nextFocusIndex({ count: controls.length, index, key });
    if (next === undefined) {
      return;
    }
    event.preventDefault();
    controls[next]?.focus();
  }

  /**
   * Each background's picture, as the board shows it from its top left corner, made smaller: drawn as the choices open,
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

  private drawPanes(): void {
    this.drawActions();
    this.drawLabel();
  }

  /** The rare actions: which show, which can do something, which are on. A group with none goes. */
  private drawActions(): void {
    const states = dockActionStates({
      ink: this._ink.get(),
      isCovered: covers.isCovered(this._layout.get().focusedPaneId),
      isSharing: this._isSharing.get(),
      layout: this._layout.get(),
    });
    this._actions.forEach((buttons, action) => {
      const { isDisabled = false, isPressed, isShown } = states[action];
      buttons.forEach((button) => {
        button.hidden = !isShown;
        button.disabled = isDisabled;
        if (isPressed === undefined) {
          return;
        }
        button.setAttribute('aria-pressed', String(isPressed));
      });
    });
  }

  private drawInk({ settings, target }: InkDockView): void {
    const { inkButtons, screenButtons } = this._refs;
    // No ink at all, on the apps: nothing to draw with, and no "Plus", as the bar holds what it would open.
    inkButtons.hidden = !target;
    screenButtons.hidden = Boolean(target);
    this._tools.forEach((button, tool) => {
      button.setAttribute('aria-pressed', String(tool === settings.tool));
    });
    this.closeWhatWent();
    this.drawActions();
    this.drawLabel();
    this.drawSettings(settings);
    this.drawMore(settings);
    this.drawPage(target?.page);
    this.drawOpen();
    if (!target) {
      return;
    }
    this._refs.undo.disabled = !target.canUndo;
    this._refs.redo.disabled = !target.canRedo;
    this.drawFrame(target);
    this.drawZoom(target.zoom);
  }

  /** What is open goes with what it acts on: the ink, the page's background, or the tool, once another is active. */
  private closeWhatWent(): void {
    const { settings, target } = this._ink.get();
    const isOfTool = (tool: DockStripTool): boolean => target !== undefined && settings.tool === tool;
    const stays: Readonly<Record<DockOverlay, () => boolean>> = {
      background: () => target?.page !== undefined,
      eraser: () => isOfTool('eraser'),
      geometry: () => target?.page !== undefined,
      highlighter: () => isOfTool('highlighter'),
      more: () => target !== undefined,
      pen: () => isOfTool('pen'),
    };
    const open = this._open.get();
    if (!open || stays[open]()) {
      return;
    }
    this.close();
  }

  /** Each tool in its own colour, its choices marked, and what a screen reader says of them. */
  private drawSettings(settings: InkSettings): void {
    const { color, highlight } = settings;
    const paints = {
      highlighter: { fill: INK_HIGHLIGHTS[highlight], text: DOCK_HIGHLIGHT_TEXT[highlight] },
      pen: { fill: INK_COLORS[color], text: DOCK_PEN_TEXT[color] },
    } as const;
    DOCK_INKED_TOOLS.forEach((tool) => {
      const { fill, text } = paints[tool];
      const button = this._tools.get(tool);
      button?.style.setProperty('--fill', fill);
      button?.style.setProperty('--on-fill', text);
      this._overlays.get(tool)?.style.setProperty('--ink', fill);
    });
    this._choices.forEach(({ button, change }) => {
      button.setAttribute('aria-pressed', String(isChosen(change, settings)));
    });
    this._dots.forEach(({ change, dot }) => {
      const isCurrent = isChosen(change, settings);
      dot.classList.toggle('current', isCurrent);
      dot.style.setProperty('--size', `${isCurrent ? DOCK_TAB_DOT.current : DOCK_TAB_DOT.other}px`);
    });
    this.describeTools(settings);
  }

  private describeTools({ color, eraser, highlight, width }: InkSettings): void {
    const { eraserText, highlighterText, penText } = this._refs;
    const widthText = i18n.t('ink.widths.current', { name: i18n.t(`ink.widths.${width}`) });
    const inkText = (name: string): string => `${i18n.t('ink.colors.current', { name })}, ${widthText}`;
    penText.textContent = inkText(i18n.t(`ink.colors.${color}`));
    highlighterText.textContent = inkText(i18n.t(`ink.highlights.${highlight}`));
    eraserText.textContent = i18n.t('ink.erasers.current', { name: i18n.t(`ink.erasers.${eraser}`) });
  }

  /** "Plus", black with the lasso while "Sélection", which is in there, is the tool chosen. */
  private drawMore({ tool }: InkSettings): void {
    const { more, moreIcon } = this._refs;
    const isSelecting = tool === 'select';
    const selection = i18n.t('ink.tools.select');
    more.classList.toggle('active', isSelecting);
    moreIcon.name.set(isSelecting ? INK_ICON.select : SHELL_ICON.more);
    nameIn(more, isSelecting ? selection : i18n.t('dock.more'));
    more.setAttribute('aria-label', isSelecting ? i18n.t('dock.moreActive', { name: selection }) : i18n.t('dock.more'));
  }

  /** The whiteboard's page: its background, and the instruments that lie on it. */
  private drawPage(page: InkPageState | undefined): void {
    this._backgrounds.forEach((button, background) => {
      button.setAttribute('aria-pressed', String(background === page?.background));
    });
    this._instruments.forEach((button, name) => {
      button.setAttribute('aria-pressed', String(page?.instruments.includes(name) ?? false));
    });
  }

  /** Over a picture, "Figer" in the place of "Déplacer": black, and "Reprendre", once frozen. */
  private drawFrame({ frame, zoom }: InkTargetState): void {
    const { freeze, freezeIcon } = this._refs;
    const isFrozen = frame === 'frozen';
    const move = this._tools.get('move');
    move?.toggleAttribute('hidden', zoom === undefined);
    freeze.hidden = frame === 'none';
    freeze.disabled = frame === 'unavailable';
    freeze.classList.toggle('active', isFrozen);
    freezeIcon.name.set(isFrozen ? INK_ICON.unfreeze : INK_ICON.freeze);
    nameIn(freeze, i18n.t(isFrozen ? 'ink.unfreeze' : 'ink.freeze'));
  }

  /** The zoom, as a percentage that goes back to 100 % when tapped, between the buttons that zoom out and in. */
  private drawZoom(zoom: number | undefined): void {
    if (zoom === undefined) {
      return;
    }
    const { zoomIn, zoomLevel, zoomOut } = this._refs;
    zoomOut.disabled = zoom <= INK_ZOOM.min;
    zoomIn.disabled = zoom >= INK_ZOOM.max;
    zoomLevel.textContent = new Intl.NumberFormat(i18n.locale, {
      maximumFractionDigits: 0,
      style: 'percent',
    }).format(zoom);
  }

  /** What shows above the bar: the overlay open, or the active tool's tab, or the zoom of "Déplacer". */
  private drawOpen(): void {
    const open = this._open.get();
    const { settings, target } = this._ink.get();
    this._tabs.forEach((tab, tool) => {
      tab.hidden = open !== undefined || settings.tool !== tool;
    });
    DOCK_STRIP_TOOLS.forEach((tool) => {
      this._tools.get(tool)?.setAttribute('aria-expanded', String(open === tool));
    });
    const { label, more, zoom } = this._refs;
    more.setAttribute('aria-expanded', String(open !== undefined && this.openerOf(open) === more));
    label.classList.toggle('covered', open !== undefined);
    this._overlays.forEach((element, overlay) => {
      showAbove(element, overlay === open);
    });
    showAbove(zoom, open === undefined && settings.tool === 'move' && target?.zoom !== undefined);
    this.placeAbove();
    if (open !== 'background') {
      return;
    }
    this.paintBackgrounds();
  }

  /** What shows goes over its button, a strip of colours from the bar's left edge, whole on the screen. */
  private placeAbove(): void {
    this.placeOverlay();
    this.placeZoom();
  }

  private placeOverlay(): void {
    const open = this._open.get();
    const overlay = open && this._overlays.get(open);
    if (!(open && overlay)) {
      return;
    }
    this.place(overlay, this.leftOf(open, overlay));
  }

  private placeZoom(): void {
    const move = this._tools.get('move');
    if (!move || this._refs.zoom.hidden) {
      return;
    }
    const { zoom } = this._refs;
    this.place(zoom, overlayLeft({ anchor: spanOf(move), room: spanOf(this), width: zoom.offsetWidth }));
  }

  /** A message just came over what shows above the bar: it goes back on top, so that no tap on it is lost. */
  private raiseShown(): void {
    [this._refs.zoom, ...this._overlays.values()].forEach(raiseAbove);
  }

  private leftOf(open: DockOverlay, { offsetWidth: width }: HTMLElement): number {
    const room = spanOf(this);
    return DOCK_INKED_TOOLS.some((tool) => tool === open)
      ? colorStripLeft({ anchor: spanOf(this._refs.bar), room, width })
      : overlayLeft({ anchor: spanOf(this.openerOf(open)), room, width });
  }

  private place(element: HTMLElement, left: number): void {
    const bar = this._refs.bar.getBoundingClientRect();
    element.style.left = `${left}px`;
    element.style.bottom = `${window.innerHeight - bar.top + DOCK_OVERLAY_GAP}px`;
  }

  /** The window or the bar changed size: what is open follows its button. */
  private watchRoom(): void {
    if (typeof ResizeObserver === 'undefined') {
      return;
    }
    const observer = new ResizeObserver(() => this.placeAbove());
    [this, this._refs.bar, this._refs.zoom, ...this._overlays.values()].forEach((element) => {
      observer.observe(element);
    });
    window.addEventListener('resize', () => this.placeAbove(), { signal: this.killSignal });
    this.killSignal.addEventListener('abort', () => observer.disconnect());
  }

  /**
   * Split, the label over the end of the bar says which pane the tools draw in, by its side and its app, as the pane's
   * header shows it: a tap on a pane with no ink leaves the bar on the other's.
   */
  private drawLabel(): void {
    const { paneId, target } = this._ink.get();
    const { label, labelIcon, labelName, labelSide, labelSideIcon } = this._refs;
    const context = target && inkContextOf({ layout: this._layout.get(), paneId });
    const app = context && findApp(context.appId);
    label.hidden = !(context?.side && app?.ok);
    if (!(context?.side && app?.ok)) {
      return;
    }
    const name = i18n.t(app.value.titleKey);
    const side = i18n.t(`dock.side.${context.side}`);
    labelIcon.name.set(app.value.icon);
    labelSideIcon.name.set(DOCK_SIDE_ICON[context.side]);
    labelName.textContent = name;
    labelSide.textContent = side;
    label.title = i18n.t('dock.inkIn', { name, side });
  }

  private writeActionTexts(): void {
    this._actions.forEach((buttons, action) => {
      buttons.forEach((button) => {
        nameIn(button, i18n.t(DOCK_ACTION_NAME[action]));
      });
    });
    (['board', 'screen'] as const).forEach((group) => {
      const element = this._overlays.get('more')?.querySelector(`.${group}-group`);
      const name = i18n.t(`dock.groups.${group}`);
      element?.setAttribute('aria-label', name);
      element?.querySelector('.heading')?.replaceChildren(name);
    });
  }

  private writeOverlayTexts(): void {
    const names: Readonly<Record<DockOverlay, string>> = {
      background: i18n.t('dock.backgrounds.label'),
      eraser: i18n.t('ink.tools.eraser'),
      geometry: i18n.t('dock.geometry'),
      highlighter: i18n.t('ink.tools.highlighter'),
      more: i18n.t('dock.more'),
      pen: i18n.t('ink.tools.pen'),
    };
    this._overlays.forEach((element, overlay) => {
      element.setAttribute('aria-label', names[overlay]);
      element.querySelector('.colors')?.setAttribute('aria-label', i18n.t('ink.colors.label'));
      element.querySelector('.widths')?.setAttribute('aria-label', i18n.t('ink.widths.label'));
    });
    this._choices.forEach(({ button, name }) => {
      nameIn(button, name());
    });
    this._backgrounds.forEach((button, background) => {
      nameIn(button, i18n.t(`dock.backgrounds.${background}`));
    });
    this._instruments.forEach((button, name) => {
      nameIn(button, i18n.t(`dock.instruments.${name}`));
    });
  }

  private writeTexts(): void {
    const { bar, redo, tools, undo, zoom, zoomIn, zoomLevel, zoomOut } = this._refs;
    bar.setAttribute('aria-label', i18n.t('dock.label'));
    tools.setAttribute('aria-label', i18n.t('ink.tools.label'));
    this._tools.forEach((button, tool) => {
      nameIn(button, i18n.t(`ink.tools.${tool}`));
    });
    nameIn(undo, i18n.t('ink.undo'));
    nameIn(redo, i18n.t('ink.redo'));
    zoom.setAttribute('aria-label', i18n.t('ink.tools.move'));
    hint(zoomOut, i18n.t('ink.zoomOut'));
    hint(zoomIn, i18n.t('ink.zoomIn'));
    zoomLevel.title = i18n.t('ink.zoomReset');
    this.writeActionTexts();
    this.writeOverlayTexts();
    // The texts that follow the ink: the tools' descriptions, "Plus", "Figer", the zoom and the label.
    this.drawInk(this._ink.get());
  }
}

const spanOf = (element: HTMLElement): DockSpan => {
  const { left, width } = element.getBoundingClientRect();
  return { left, width };
};

/**
 * Shows or hides something above the bar, over the toasts too, which the browser lays on top of the page. jsdom has no
 * such layer: there, it only shows.
 */
const showAbove = (element: HTMLElement, isShown: boolean): void => {
  if (element.hidden === !isShown) {
    return;
  }
  element.hidden = !isShown;
  element.classList.remove('raised');
  if (typeof element.showPopover !== 'function') {
    return;
  }
  element.popover = 'manual';
  element.togglePopover(isShown);
};

/** Puts what shows above the bar back on top of what the browser laid over it since, where it is: it does not rise again. */
const raiseAbove = (element: HTMLElement): void => {
  if (element.hidden || typeof element.showPopover !== 'function') {
    return;
  }
  element.classList.add('raised');
  element.hidePopover();
  element.showPopover();
};

/** Whether a choice is the one the settings have: it would change nothing. */
const isChosen = (change: Partial<InkSettings>, settings: InkSettings): boolean => {
  const { color, eraser, highlight, width } = { ...settings, ...change };
  return (
    color === settings.color &&
    eraser === settings.eraser &&
    highlight === settings.highlight &&
    width === settings.width
  );
};

/** Whether the styles show a control: jsdom shows them all. */
const isShown = (control: HTMLElement): boolean =>
  typeof control.checkVisibility !== 'function' || control.checkVisibility();

/** The buttons that take the focus, in order: not those hidden, nor those that can do nothing now. */
const focusableIn = (within: HTMLElement | undefined): HTMLButtonElement[] =>
  [...(within?.querySelectorAll('button') ?? [])].filter(
    (control) => control.closest('[hidden]') === null && isShown(control) && !control.disabled,
  );

/** Writes a button's name, under its icon. */
const nameIn = (button: HTMLElement, name: string): void => {
  button.querySelector('.name')?.replaceChildren(name);
};

/** Names a button that shows its icon alone: read by screen readers, and its tooltip. */
const hint = (button: HTMLElement, name: string): void => {
  button.setAttribute('aria-label', name);
  button.title = name;
};

WbDock.register();
