import { Translator } from '@jadis/core';

import fr from './fr';

// French is the source; German comes in phase 4, Italian later.
export const i18n = new Translator({ fr }, {});
