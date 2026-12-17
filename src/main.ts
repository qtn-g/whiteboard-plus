import './styles/document.css';
import './styles/board-mode.css';

import { jlTexts } from '@syware/jlib';

import { launcherApp } from './apps/launcher/launcher.manifest';
import { registerApps } from './apps/registry';
import { screenApp } from './apps/screen/screen.manifest';
import { whiteboardApp } from './apps/whiteboard/whiteboard.manifest';
import { i18n } from './i18n/i18n';
import { WbShell } from './shell/shell';

/** Chooses the language, registers the apps, then draws the shell. */
const startApp = async (): Promise<void> => {
  await i18n.setLocale(i18n.match());
  await jlTexts.follow(i18n);
  registerApps([launcherApp, whiteboardApp, screenApp]);
  document.body.append(new WbShell());
};

await startApp();
