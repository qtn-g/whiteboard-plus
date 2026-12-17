import { Jadis } from '@jadis/core';
import { JlButton, JlSegmented, registerIcons } from '@syware/jlib';
import { ArrowLeftRight, Columns2, Maximize2, ScreenShare, ScreenShareOff } from 'lucide';

import { SCREEN_APP_ID } from '../apps/screen/screen.constants';
import { WbShareDialog } from '../apps/screen/share-dialog';
import { i18n } from '../i18n/i18n';
import { inkGuard } from '../services/ink-guard/ink-guard.service';
import { LAYOUT_RATIO_PRESETS } from '../services/layout/layout.constants';
import { showApp, unsplit } from '../services/layout/layout.rules';
import { layout } from '../services/layout/layout.service';
import { screenShare } from '../services/screen-share/screen-share.service';
import { settings } from '../services/settings/settings.service';
import { PERCENT } from '../shared.constants';
import { LOCALE_LABEL, PRESET_TOLERANCE, SHELL_ICON } from './shell.constants';
import styles from './toolbar.css?inline';

import type { AppLocale } from '../types/i18n.types';
import type { LayoutMode, LayoutState } from '../types/layout.types';

registerIcons({
  [SHELL_ICON.share]: ScreenShare,
  [SHELL_ICON.split]: Columns2,
  [SHELL_ICON.stopShare]: ScreenShareOff,
  [SHELL_ICON.swap]: ArrowLeftRight,
  [SHELL_ICON.unsplit]: Maximize2,
});

const SPLIT_TOGGLE_ICON: Record<LayoutMode, string> = {
  single: SHELL_ICON.split,
  split: SHELL_ICON.unsplit,
};

const SPLIT_TOGGLE_TEXT: Record<LayoutMode, 'toolbar.split' | 'toolbar.unsplit'> = {
  single: 'toolbar.split',
  split: 'toolbar.unsplit',
};

/** A preset's share of each side, in whole percents: 0.3 gives 30 and 70. */
const sharesOf = (ratio: number): { readonly start: number; readonly end: number } => {
  const start = Math.round(ratio * PERCENT);
  return { end: PERCENT - start, start };
};

const isPresetChosen = (preset: number, ratio: number): boolean => Math.abs(preset - ratio) < PRESET_TOLERANCE;

/**
 * The app-wide actions, along the bottom of the board: share the screen and stop sharing, split or unsplit, the
 * split's presets, swap, and the language.
 */
export class WbToolbar extends Jadis {
  static readonly selector = 'wb-toolbar';

  private readonly _layout = this.useChange<LayoutState>(layout.current(), (state) => this.drawLayout(state), {
    immediate: true,
  });

  private readonly _isSharing = this.useChange(false, (isSharing) => this.drawSharing(isSharing), { immediate: true });

  private readonly _presets = new Map<number, JlButton>();

  private readonly _refs = this.useRefs((ref) => ({
    language: ref<JlSegmented<AppLocale>>('.language'),
    share: ref<JlButton>('.share'),
    shareDialog: ref(WbShareDialog),
    splitControls: ref<HTMLDivElement>('.split-controls'),
    splitToggle: ref<JlButton>('.split-toggle'),
    stopShare: ref<JlButton>('.stop-share'),
    swap: ref<JlButton>('.swap'),
    toolbar: ref<HTMLDivElement>('.toolbar'),
  }));

  constructor() {
    super();
    this.useTranslation(i18n, () => this.writeTexts());
  }

  templateHtml(): Node {
    const presets = LAYOUT_RATIO_PRESETS.map((preset) => this.createPreset(preset));
    return (
      // The dialog beside the toolbar, not in it: its buttons are not the toolbar's.
      <div>
        <div class="toolbar" role="toolbar">
          <div class="share-controls">
            <JlButton class="share" icon={SHELL_ICON.share} onPress={() => this.share()} />
            <JlButton
              class="stop-share"
              icon={SHELL_ICON.stopShare}
              onPress={() => screenShare.stop()}
              variant="danger"
            />
          </div>
          <JlButton class="split-toggle" onPress={() => this.toggleSplit()} />
          <div class="split-controls">
            <div class="presets">{presets}</div>
            <JlButton class="swap" icon={SHELL_ICON.swap} onPress={() => layout.swap()} />
          </div>
          <JlSegmented<AppLocale>
            class="language"
            options={i18n.locales.map((locale) => ({ label: LOCALE_LABEL[locale], value: locale }))}
            onChange={(locale) => this.chooseLocale(locale)}
          />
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
  }

  /**
   * Shares the screen if it is not, then shows it beside the app in use. A pane with ink it would replace asks first;
   * otherwise the browser is asked within the tap, as it requires.
   */
  private async share(): Promise<void> {
    if (inkGuard.losesInk((state) => showApp(state, SCREEN_APP_ID)) && !(await inkGuard.ask())) {
      return;
    }
    this._refs.shareDialog.capture({ onShared: () => layout.showApp(SCREEN_APP_ID), service: screenShare });
  }

  private drawSharing(isSharing: boolean): void {
    this._refs.stopShare.hidden = !isSharing;
  }

  private createPreset(preset: number): JlButton {
    const { start, end } = sharesOf(preset);
    const button: JlButton = <JlButton label={`${start} / ${end}`} onPress={() => layout.setRatio(preset)} />;
    this._presets.set(preset, button);
    return button;
  }

  private drawLayout(state: LayoutState): void {
    this._refs.splitToggle.icon.set(SPLIT_TOGGLE_ICON[state.mode]);
    this._refs.splitControls.hidden = state.mode === 'single';
    this._presets.forEach((button, preset) => {
      button.variant.set(isPresetChosen(preset, state.ratio) ? 'primary' : 'secondary');
    });
    this.writeTexts();
  }

  /** Back to one pane keeps the focused one: the other's ink goes with it, so it asks first. */
  private async toggleSplit(): Promise<void> {
    const state = layout.current();
    if (state.mode === 'single') {
      layout.split();
      return;
    }
    const keep = state.focusedPaneId;
    if (inkGuard.losesInk((current) => unsplit(current, keep)) && !(await inkGuard.ask())) {
      return;
    }
    layout.unsplit(keep);
  }

  /** The language for every text, now and at the next visit. */
  private chooseLocale(locale: AppLocale): void {
    settings.set('locale', locale);
    void i18n.setLocale(locale);
  }

  private writeTexts(): void {
    this._refs.toolbar.setAttribute('aria-label', i18n.t('toolbar.label'));
    this._refs.language.label.set(i18n.t('toolbar.language'));
    this._refs.language.value.set(i18n.locale);
    this._refs.splitToggle.label.set(i18n.t(SPLIT_TOGGLE_TEXT[this._layout.get().mode]));
    this._refs.swap.label.set(i18n.t('toolbar.swap'));
    this._refs.share.label.set(i18n.t('toolbar.share'));
    this._refs.stopShare.label.set(i18n.t('toolbar.stopShare'));
    this._presets.forEach((button, preset) => {
      button.hint.set(i18n.t('toolbar.presetHint', sharesOf(preset)));
    });
  }
}

WbToolbar.register();
