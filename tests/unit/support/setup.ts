// jsdom has no IndexedDB: an in-memory one, fresh for each test file, stands in for the browser's.
import 'fake-indexeddb/auto';

import { beforeEach } from 'vitest';

import { registerAppIcons } from '../../../src/icons/icons';
import { browseOn } from './platform';

// The app registers its icons at start; the components under test draw them as it does.
registerAppIcons();

// The app is made for a school's Macs: the tests read its texts as a Mac shows them, unless one says otherwise.
beforeEach(() => browseOn('mac'));
