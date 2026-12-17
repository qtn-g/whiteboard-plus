import { Jadis } from '@jadis/core';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LauncherApp } from '../../src/apps/launcher/launcher-app';
import { i18n } from '../../src/i18n/i18n';
import { settings } from '../../src/services/settings/settings.service';

import type { JlButton, JlMenu } from '@syware/jlib';
import type { AppLocale } from '../../src/types/i18n.types';

const renderLauncher = async (): Promise<LauncherApp> => {
  const launcher = document.body.appendChild(new LauncherApp());
  await Jadis.settled();
  return launcher;
};

describe('wb-launcher-app', () => {
  afterEach(async () => {
    vi.restoreAllMocks();
    document.body.replaceChildren();
    await i18n.setLocale('fr');
  });

  it('speaks German once chosen from its menu, and remembers it for the next visit', async () => {
    // Watched, not written: the setting would stay German for the tests after this one.
    const keep = vi.spyOn(settings, 'set').mockImplementation(() => undefined);
    const launcher = await renderLauncher();
    const language = launcher.shadowRoot?.querySelector<JlMenu<AppLocale>>('.language');
    const button = launcher.shadowRoot?.querySelector<JlButton>('.language-button');
    expect([button?.label.get(), button?.hint.get(), language?.label.get()]).toEqual([
      'Français',
      'Langue : Français',
      'Langue',
    ]);
    expect(language?.items.get().map((item) => ('label' in item ? item.label : ''))).toEqual(['Français', 'Deutsch']);

    language?.events.emit('select', 'de');
    await vi.waitFor(() => expect(button?.label.get()).toBe('Deutsch'));

    expect(keep).toHaveBeenCalledWith('locale', 'de');
    expect(document.documentElement.lang).toBe('de');
    expect(launcher.shadowRoot?.querySelector('h2')?.textContent).not.toBe('Choisissez une application');
  });
});
