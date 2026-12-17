// jsdom has no IndexedDB: an in-memory one, fresh for each test file, stands in for the browser's.
import 'fake-indexeddb/auto';

import { registerAppIcons } from '../../../src/icons/icons';

// The app registers its icons at start; the components under test draw them as it does.
registerAppIcons();
