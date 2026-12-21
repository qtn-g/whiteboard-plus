import { cameraApp } from './camera/camera.manifest';
import { launcherApp } from './launcher/launcher.manifest';
import { pdfApp } from './pdf/pdf.manifest';
import { screenApp } from './screen/screen.manifest';
import { timerApp } from './timer/timer.manifest';
import { whiteboardApp } from './whiteboard/whiteboard.manifest';

import type { AppManifest } from '../types/app.types';

/** Every app of Whiteboard+, in the order the launcher lists them. */
export const APPS: readonly AppManifest[] = [launcherApp, whiteboardApp, pdfApp, screenApp, cameraApp, timerApp];
