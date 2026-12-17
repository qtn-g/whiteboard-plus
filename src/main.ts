// Inter from the app's own files: the PWA starts with no network, so no font comes from the web.
import '@fontsource-variable/inter';
import './styles/document.css';
import './styles/theme.css';
import './styles/board-mode.css';

import { jlTexts } from '@syware/jlib';

import { launcherApp } from './apps/launcher/launcher.manifest';
import { pdfApp } from './apps/pdf/pdf.manifest';
import { registerApps } from './apps/registry';
import { screenApp } from './apps/screen/screen.manifest';
import { timerApp } from './apps/timer/timer.manifest';
import { whiteboardApp } from './apps/whiteboard/whiteboard.manifest';
import { i18n } from './i18n/i18n';
import { registerAppIcons } from './icons/icons';
import { watchForUpdates } from './pwa/pwa-updates';
import { layout } from './services/layout/layout.service';
import { settings, warnStorageFailed } from './services/settings/settings.service';
import { askToKeepStorage, keepLayout } from './services/storage/session';
import { WbShell } from './shell/shell';

/** The language of the last visit, else the browser's. */
const startLocale = () => i18n.locales.find((locale) => locale === settings.get('locale')) ?? i18n.match();

/**
 * Reads what the Mac kept, chooses the language, registers the icons and the apps, puts the panes back, then draws the
 * shell.
 */
const startApp = async (): Promise<void> => {
  const loaded = await settings.load();
  await i18n.setLocale(startLocale());
  await jlTexts.follow(i18n);
  registerAppIcons();
  registerApps([launcherApp, whiteboardApp, pdfApp, screenApp, timerApp]);
  keepLayout({ layout, settings, signal: new AbortController().signal });
  document.body.append(new WbShell());
  void askToKeepStorage();
  watchForUpdates();
  if (loaded.ok) {
    return;
  }
  warnStorageFailed();
};

await startApp();
