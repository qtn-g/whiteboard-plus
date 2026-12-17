import { Translator } from '@jadis/core';

import fr from './fr';

// French is the source; German is loaded the first time it is chosen, from the app's own files. Italian comes later.
export const i18n = new Translator({ fr }, { de: () => import('./de') });
