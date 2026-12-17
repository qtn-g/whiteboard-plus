import { Jadis } from '@jadis/core';
import { JlButton, JlSegmented, registerIcons } from '@syware/jlib';
import { Download, Eraser, Highlighter, Pen, Play, Redo2, Snowflake, Trash2, Undo2 } from 'lucide';

import { i18n } from '../i18n/i18n';
import {
  DEFAULT_INK_SETTINGS,
  INK_COLOR_ORDER,
  INK_COLORS,
  INK_ICON,
  INK_TOOL_ORDER,
  INK_WIDTH_ORDER,
} from './ink.constants';
import styles from './ink-toolbox.css?inline';

import type { InkColor, InkFrameMode, InkSettings, InkTool, InkWidth } from '../types/ink.types';

registerIcons({
  [INK_ICON.clear]: Trash2,
  [INK_ICON.eraser]: Eraser,
  [INK_ICON.freeze]: Snowflake,
  [INK_ICON.highlighter]: Highlighter,
  [INK_ICON.pen]: Pen,
  [INK_ICON.redo]: Redo2,
  [INK_ICON.save]: Download,
  [INK_ICON.undo]: Undo2,
  [INK_ICON.unfreeze]: Play,
});

/**
 * The ink's controls, along the bottom of what they draw on: tool, colour, width, undo, redo, clear, and on the
 * shared screen, freeze and save. It shows the settings it is given and says what is chosen; the surface draws.
 */
export class WbInkToolbox extends Jadis {
  static readonly selector = 'wb-ink-toolbox';

  readonly events = this.useEvents<{
    settings: InkSettings;
    undo: undefined;
    redo: undefined;
    clear: undefined;
    freeze: undefined;
    unfreeze: undefined;
    save: undefined;
  }>();

  readonly settings = this.useChange<InkSettings>(DEFAULT_INK_SETTINGS, (settings) => this.drawSettings(settings), {
    immediate: true,
  });

  readonly canUndo = this.useChange(false, (can) => this._refs.undo.disabled.set(!can), { immediate: true });

  readonly canRedo = this.useChange(false, (can) => this._refs.redo.disabled.set(!can), { immediate: true });

  readonly isEmpty = this.useChange(true, (isEmpty) => this._refs.clear.disabled.set(isEmpty), { immediate: true });

  readonly frame = this.useChange<InkFrameMode>('none', (mode) => this.drawFrame(mode), { immediate: true });

  private readonly _swatches = new Map<InkColor, HTMLButtonElement>();

  private readonly _refs = this.useRefs((ref) => ({
    clear: ref<JlButton>('.clear'),
    colors: ref<HTMLFieldSetElement>('.colors'),
    frame: ref<HTMLDivElement>('.frame'),
    freeze: ref<JlButton>('.freeze'),
    redo: ref<JlButton>('.redo'),
    save: ref<JlButton>('.save'),
    toolbox: ref<HTMLDivElement>('.toolbox'),
    tools: ref<JlSegmented<InkTool>>('.tools'),
    undo: ref<JlButton>('.undo'),
    widths: ref<JlSegmented<InkWidth>>('.widths'),
  }));

  constructor() {
    super();
    this.useTranslation(i18n, () => this.writeTexts());
  }

  templateHtml(): Node {
    const swatches = INK_COLOR_ORDER.map((color) => this.createSwatch(color));
    return (
      <div class="toolbox" role="toolbar">
        <JlSegmented<InkTool> class="tools" onChange={(tool) => this.choose({ tool })} />
        <fieldset class="group colors">{swatches}</fieldset>
        <JlSegmented<InkWidth> class="widths" onChange={(width) => this.choose({ width })} />
        <div class="group">
          <JlButton class="undo" icon={INK_ICON.undo} onPress={() => this.events.emit('undo')} />
          <JlButton class="redo" icon={INK_ICON.redo} onPress={() => this.events.emit('redo')} />
          <JlButton class="clear" icon={INK_ICON.clear} onPress={() => this.events.emit('clear')} />
        </div>
        <div class="group frame">
          <JlButton class="freeze" onPress={() => this.toggleFreeze()} />
          <JlButton class="save" icon={INK_ICON.save} onPress={() => this.events.emit('save')} />
        </div>
        {/* The app's own controls, such as the whiteboard's list of boards. */}
        <slot />
      </div>
    );
  }

  templateCss(): string {
    return styles;
  }

  private createSwatch(color: InkColor): HTMLButtonElement {
    const swatch: HTMLButtonElement = <button class="swatch" onclick={() => this.choose({ color })} type="button" />;
    swatch.style.setProperty('--swatch', INK_COLORS[color]);
    this._swatches.set(color, swatch);
    return swatch;
  }

  private choose(change: Partial<InkSettings>): void {
    const next = { ...this.settings.get(), ...change };
    this.settings.set(next);
    this.events.emit('settings', next);
  }

  private toggleFreeze(): void {
    this.events.emit(this.frame.get() === 'frozen' ? 'unfreeze' : 'freeze');
  }

  private drawSettings(settings: InkSettings): void {
    const { colors, tools, widths } = this._refs;
    tools.value.set(settings.tool);
    widths.value.set(settings.width);
    this._swatches.forEach((swatch, color) => {
      swatch.setAttribute('aria-pressed', String(color === settings.color));
    });
    // The eraser takes no colour and no width.
    colors.hidden = settings.tool === 'eraser';
    widths.hidden = settings.tool === 'eraser';
  }

  private drawFrame(mode: InkFrameMode): void {
    const { freeze, save } = this._refs;
    this._refs.frame.hidden = mode === 'none';
    freeze.icon.set(mode === 'frozen' ? INK_ICON.unfreeze : INK_ICON.freeze);
    freeze.variant.set(mode === 'frozen' ? 'primary' : 'secondary');
    freeze.disabled.set(mode === 'unavailable');
    save.disabled.set(mode === 'unavailable');
    this.writeTexts();
  }

  private writeTexts(): void {
    const { clear, colors, freeze, redo, save, toolbox, tools, undo, widths } = this._refs;
    toolbox.setAttribute('aria-label', i18n.t('ink.label'));
    tools.label.set(i18n.t('ink.tools.label'));
    tools.options.set(
      INK_TOOL_ORDER.map((tool) => ({ icon: INK_ICON[tool], label: i18n.t(`ink.tools.${tool}`), value: tool })),
    );
    tools.value.set(this.settings.get().tool);
    widths.label.set(i18n.t('ink.widths.label'));
    widths.options.set(INK_WIDTH_ORDER.map((width) => ({ label: i18n.t(`ink.widths.${width}`), value: width })));
    widths.value.set(this.settings.get().width);
    colors.setAttribute('aria-label', i18n.t('ink.colors.label'));
    this._swatches.forEach((swatch, color) => {
      swatch.setAttribute('aria-label', i18n.t(`ink.colors.${color}`));
    });
    undo.hint.set(i18n.t('ink.undo'));
    redo.hint.set(i18n.t('ink.redo'));
    clear.hint.set(i18n.t('ink.clear'));
    freeze.label.set(i18n.t(this.frame.get() === 'frozen' ? 'ink.unfreeze' : 'ink.freeze'));
    save.label.set(i18n.t('ink.save'));
  }
}

WbInkToolbox.register();
