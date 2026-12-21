import { afterEach, describe, expect, it } from 'vitest';

import { i18n } from '../../src/i18n/i18n';
import { platformWords } from '../../src/i18n/platform-words';
import { currentPlatform, platformOf } from '../../src/platform/platform';
import { browseOn, USER_AGENT } from './support/platform';

describe('platformOf', () => {
  it('knows the Mac and Windows from their user agents', () => {
    expect(platformOf(USER_AGENT.mac)).toBe('mac');
    expect(platformOf(USER_AGENT.windows)).toBe('windows');
  });

  it('gives plain words to Linux and any system it does not know', () => {
    expect(platformOf(USER_AGENT.other)).toBe('other');
    expect(platformOf('')).toBe('other');
  });

  it('reads the browser it runs in', () => {
    browseOn('windows');

    expect(currentPlatform()).toBe('windows');
  });
});

describe('platformWords', () => {
  afterEach(async () => {
    await i18n.setLocale('fr');
  });

  it('names the computer as its system does', () => {
    browseOn('windows');

    expect(i18n.t('apps.whiteboard.saved', platformWords())).toBe('Enregistré sur ce PC');
    expect(i18n.t('apps.whiteboard.saved', platformWords('mac'))).toBe('Enregistré sur ce Mac');
    expect(i18n.t('apps.whiteboard.saved', platformWords('other'))).toBe('Enregistré sur cet ordinateur');
  });

  it('gives each system its own keys, file manager and apps', () => {
    expect(i18n.t('apps.pdf.openHint', platformWords('windows'))).toBe(
      'ou glissez un PDF de l’Explorateur de fichiers sur ce panneau',
    );
    expect(i18n.t('apps.pdf.refused.notLoaded', platformWords('mac'))).toContain('(Cmd-R)');
    expect(i18n.t('apps.pdf.refused.notLoaded', platformWords('windows'))).toContain('(Ctrl-R)');
    expect(i18n.t('apps.screen.idleText', platformWords('other'))).toBe(
      'Partagez une fenêtre de cet ordinateur : LibreOffice Impress, PowerPoint, un PDF…',
    );
  });

  it('speaks German on every system', async () => {
    await i18n.setLocale('de');

    expect(i18n.t('apps.whiteboard.saved', platformWords('windows'))).toBe('Auf diesem PC gespeichert');
    expect(i18n.t('apps.pdf.refused.notLoaded', platformWords('windows'))).toContain('(Strg-R)');
    expect(i18n.t('apps.pdf.openHint', platformWords('mac'))).toBe(
      'oder ein PDF aus dem Finder auf diesen Bereich ziehen',
    );
  });
});
